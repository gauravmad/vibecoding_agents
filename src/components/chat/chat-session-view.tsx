"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { cn } from "@/lib/utils";
import type { BuildPlan, ChatMessage, ChatSessionDetail } from "@/lib/chat/api";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
  useMessageScrollerScrollable,
} from "@/components/ui/message-scroller";
import { Markdown } from "@/components/chat/markdown";
import { PlanCard, PlanOffer, PlanReadyBanner } from "@/components/chat/plan-card";
import { InstallFab } from "@/components/chat/install-fab";
import { ChatComposer } from "@/components/chat/chat-composer";
import { ChatEmptyState } from "@/components/chat/chat-empty-state";
import { ChatMark } from "@/components/chat/chat-mark";
import { ThinkingIndicator } from "@/components/chat/thinking-indicator";
import { crossesIstDay, istDay, istFull, istTime } from "@/lib/time";
import { readSseStream, type ChatEvent } from "@/lib/chat/sse";
import { createSmoothStream, type SmoothStream } from "@/lib/chat/smooth";
import { routes } from "@/lib/routes";

/**
 * The live conversation.
 *
 * The server renders the transcript so a reload is instant and complete; this component owns
 * everything from the moment the founder types. It talks to `/api/chat/[sessionId]/messages`,
 * never to the Express API directly — the access token lives server-side and must stay there.
 */

type Turn = {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  /** ISO instant, rendered as IST. Optimistic turns stamp themselves and keep that stamp. */
  createdAt: string;
  /** True while deltas are still arriving, so the caret renders on this bubble only. */
  streaming?: boolean;
};

export function ChatSessionView({ session }: { session: ChatSessionDetail }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [turns, setTurns] = React.useState<Turn[]>(() =>
    session.messages
      .filter((m): m is ChatMessage & { role: "USER" | "ASSISTANT" } => m.role !== "SYSTEM")
      .map((m) => ({ id: m.id, role: m.role, content: m.content, createdAt: m.createdAt })),
  );
  const [plan, setPlan] = React.useState<BuildPlan | null>(session.plan);
  /** Set only when the plan arrives mid-conversation, so the banner marks the moment. */
  const [planJustLanded, setPlanJustLanded] = React.useState(false);
  /*
   * The offer, and everything the founder does with it.
   *
   * `offered` is not derived from the plan being absent: the transcript being rich enough is a
   * judgement the backend makes, and it arrives as an event. Dismissing clears it for this
   * session view — the next turn will offer again if it is still warranted, which is the right
   * behaviour for "not yet" rather than "no".
   */
  const [offered, setOffered] = React.useState(false);
  const [planBusy, setPlanBusy] = React.useState(false);
  const [planError, setPlanError] = React.useState<string | null>(null);
  const [planMissing, setPlanMissing] = React.useState<string[]>([]);
  const [input, setInput] = React.useState("");
  const [sending, setSending] = React.useState(false);
  /**
   * True only for the gap between the send and the first sign of a reply.
   *
   * Deliberately its own flag rather than a condition derived from `sending` and the turns.
   * The derived version — "sending, and nothing is streaming" — went true a SECOND time the
   * moment `message-complete` cleared the streaming flag, because the request stays open after
   * that for the trailing `plan` and `session` events. The founder watched the finished reply
   * appear, then watched THINKING… come back underneath it for a few seconds and vanish again.
   */
  const [awaitingReply, setAwaitingReply] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const abortRef = React.useRef<AbortController | null>(null);
  const smoothRef = React.useRef<SmoothStream | null>(null);
  /** Guards the opening question against React's double-effect in development. */
  const openedRef = React.useRef(false);

  // Leaving the page must not leave a model stream running and billing, nor an animation frame
  // scheduled against a component that no longer exists.
  React.useEffect(
    () => () => {
      abortRef.current?.abort();
      smoothRef.current?.cancel();
    },
    [],
  );

  /**
   * The opening question, carried from the workspace home as `?q=`.
   *
   * Sent from here rather than at creation time so it goes through the ordinary send path — the
   * one that persists the message, streams the reply and titles the session from it.
   *
   * `openedRef` is load-bearing: React runs effects twice in development, and without the guard
   * the founder's first question is asked, answered, and billed twice.
   *
   * The `?q=` is stripped with `history.replaceState`, NOT `router.replace`. A router navigation
   * re-renders this route, React remounts this component, and the unmount cleanup aborts the
   * fetch that was just started — the reply dies mid-flight, and because the catch ignores
   * AbortError it dies SILENTLY: the founder's question sits there with no answer and no error.
   * A history swap changes the address bar without telling the router anything.
   */
  React.useEffect(() => {
    const opening = searchParams.get("q");
    if (!opening || openedRef.current || turns.length > 0) return;

    /*
     * Deferred by a tick, and the cleanup cancels the SCHEDULE rather than the request.
     *
     * React runs effects twice in development — mount, unmount, mount. Starting the fetch
     * synchronously means the intermediate unmount runs this component's cleanup, which aborts
     * the in-flight stream; the second effect run then finds `openedRef` already set and skips.
     * The founder's question is left sitting there with no answer and, because the catch
     * ignores AbortError, no error either.
     *
     * A timeout inverts that: the fake unmount clears a pending timer instead of killing a
     * live request, and the real mount schedules it again.
     */
    const timer = window.setTimeout(() => {
      openedRef.current = true;
      // `history.replaceState`, not `router.replace`: a router navigation re-renders this
      // route and remounts this component, which aborts the request for the same reason.
      window.history.replaceState(null, "", routes.planSession(session.id));
      void send(opening);
    }, 0);

    return () => window.clearTimeout(timer);
    // Deliberately runs once, on mount: this is an arrival action, not a reaction to state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const busy = sending;
  const empty = turns.length === 0;

  /**
   * Write the plan, because the founder asked for one.
   *
   * The backend re-reads the transcript and can still refuse — that is not a failure path to
   * swallow. A PLAN_NOT_READY comes back with what is outstanding, and showing it turns the
   * refusal into the next thing to talk about.
   */
  async function writePlan() {
    if (planBusy) return;
    setPlanBusy(true);
    setPlanError(null);
    setPlanMissing([]);

    try {
      const response = await fetch(`/api/chat/${session.id}/plan`, { method: "POST" });
      const body = (await response.json().catch(() => null)) as
        | { plan?: BuildPlan; error?: { message?: string; details?: { missing?: string[] } } }
        | null;

      if (!response.ok || !body?.plan) {
        setPlanError(
          body?.error?.message ?? "Could not write the plan. Please try again.",
        );
        setPlanMissing(body?.error?.details?.missing ?? []);
        return;
      }

      setPlan(body.plan);
      setPlanJustLanded(true);
      setOffered(false);
    } catch {
      setPlanError("Could not reach the server. Please try again.");
    } finally {
      setPlanBusy(false);
    }
  }

  async function send(content: string) {
    const text = content.trim();
    if (text.length === 0 || busy) return;

    setError(null);
    setInput("");
    setSending(true);
    setAwaitingReply(true);

    // Optimistic: the founder's own words appear immediately. The id is replaced by the real
    // one when the server echoes it back, so a later re-render cannot duplicate the bubble.
    const optimisticId = `pending-${Date.now()}`;
    // Stamped here rather than left blank and filled in from the server echo: the bubble is on
    // screen for the whole round trip, and a timestamp that appears a second late draws the eye
    // to itself. Client and server clocks are close enough that nobody can tell the difference
    // at minute resolution, which is all this renders.
    const sentAt = new Date().toISOString();
    setTurns((prev) => [
      ...prev,
      { id: optimisticId, role: "USER", content: text, createdAt: sentAt },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;

    // One stable id for the whole reply, so React reconciles a growing bubble rather than
    // remounting it on every chunk.
    const assistantId = `assistant-${Date.now()}`;

    /**
     * The model arrives in two or three coarse chunks after a long think, so deltas are fed
     * through a smoother rather than rendered raw. `visible` is the full prefix that should be
     * on screen, so the updater assigns it instead of accumulating — which also keeps the
     * updater pure.
     */
    const smooth = createSmoothStream((visible) => {
      // The first painted character is the end of the wait, whatever else the stream is still
      // carrying. Clearing it here rather than on the raw `delta` event means the indicator
      // hands over to actual text rather than to an empty bubble the smoother has not filled.
      setAwaitingReply(false);
      setTurns((prev) =>
        prev.some((t) => t.id === assistantId)
          ? prev.map((t) => (t.id === assistantId ? { ...t, content: visible } : t))
          : [
              ...prev,
              {
                id: assistantId,
                role: "ASSISTANT",
                content: visible,
                // Stamped when the reply STARTS arriving, not when it finishes: a long stream
                // would otherwise land a timestamp minutes after the founder watched it begin.
                // `message-complete` carries no createdAt of its own, so this is the value that
                // survives — which is the one worth keeping anyway.
                createdAt: new Date().toISOString(),
                streaming: true,
              },
            ],
      );
    });
    smoothRef.current = smooth;

    try {
      const response = await fetch(`/api/chat/${session.id}/messages`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: text }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => null)) as
          | { error?: { message?: string } }
          | null;
        setTurns((prev) => prev.filter((t) => t.id !== optimisticId));
        setInput(text); // hand the message back rather than losing what they typed
        setError(body?.error?.message ?? "Could not send that message. Please try again.");
        return;
      }

      for await (const event of readSseStream(response.body)) {
        applyEvent(event);
      }
    } catch (err) {
      smooth.cancel();
      if ((err as Error).name !== "AbortError") {
        setError("The connection dropped. Your message was saved — try sending again.");
      }
    } finally {
      setSending(false);
      // Belt and braces for the paths the smoother never reached: a non-OK response, a dropped
      // connection, an abort. Leaving this set would strand THINKING… on screen forever.
      setAwaitingReply(false);
      abortRef.current = null;
      smoothRef.current = null;
      // The sidebar shows titles and progress; both may have changed during this turn.
      router.refresh();
    }

    function applyEvent(event: ChatEvent) {
      switch (event.type) {
        case "user-message":
          // Swap the optimistic id and stamp for the persisted ones. The server's clock is the
          // one the transcript will show on every future reload, so adopting it now means the
          // bubble does not quietly shift by a minute the next time the page is opened.
          setTurns((prev) =>
            prev.map((t) =>
              t.id === optimisticId
                ? { ...t, id: event.message.id, createdAt: event.message.createdAt }
                : t,
            ),
          );
          break;

        case "delta":
          smooth.push(event.text);
          break;

        case "message-complete":
          // Reveal whatever is still held back, then settle on the authoritative text and swap
          // in the persisted id. The fallback branch also covers a reply that produced no
          // deltas at all, which would otherwise have no bubble to settle into.
          smooth.finish(event.content);
          setTurns((prev) =>
            prev.some((t) => t.id === assistantId)
              ? prev.map((t) =>
                  t.id === assistantId
                    ? { ...t, id: event.id, content: event.content, streaming: false }
                    : t,
                )
              : [
                  ...prev,
                  {
                    id: event.id,
                    role: "ASSISTANT",
                    content: event.content,
                    createdAt: new Date().toISOString(),
                  },
                ],
          );
          break;

        case "plan":
          setPlan(event.plan);
          setPlanJustLanded(true);
          break;

        case "plan-offer":
          setOffered(true);
          break;

        case "session":
          if (event.session.plan) setPlan(event.session.plan);
          break;

        case "error":
          setError(event.message);
          break;
      }
    }
  }

  const composer = (
    <ChatComposer
      value={input}
      onChange={setInput}
      onSend={() => void send(input)}
      onStop={() => abortRef.current?.abort()}
      busy={busy}
      variant={empty ? "hero" : "docked"}
      autoFocus={empty}
    />
  );

  return (
    // `isolate` so the atmosphere's negative z-index stays inside this column instead of
    // sinking behind the shell and disappearing under the sidebar's own background.
    <div className="relative isolate flex h-full min-h-0 flex-col">
      {/* Decorative only — the conversation reads identically without it. */}
      <div aria-hidden className="chat-glow -z-10" />

      {empty ? (
        <ChatEmptyState composer={composer} onPick={(prompt) => void send(prompt)} disabled={busy} />
      ) : (
        <MessageScrollerProvider>
          <SettleWhenIdle busy={busy} />
          <MessageScroller className="min-h-0 flex-1">
            <MessageScrollerViewport>
              <MessageScrollerContent
                /*
                 * `justify-end` matters only while the conversation is short.
                 *
                 * The content column carries `min-h-full`, so with few messages it is taller
                 * than its content and the turns sat pinned to the TOP — leaving several
                 * hundred pixels of dead space between the last reply and the composer, which
                 * read as the page having failed to load the rest.
                 *
                 * Anchoring to the bottom puts a short exchange just above the input, where the
                 * eye already is. Once the transcript outgrows the viewport the rule stops
                 * applying on its own, because the content is no longer shorter than the box.
                 */
                className="mx-auto w-full max-w-3xl justify-end px-4 py-8 md:px-6"
              >
                {/*
                  The anchor is live ONLY while a reply is in flight.

                  Anchoring an item makes the scroller size a spacer beneath it — several
                  hundred pixels of it — so that item can be scrolled up to the top of the
                  viewport while the answer grows underneath. That is the right behaviour
                  during a turn and wrong the moment it ends: the scroller never shrinks the
                  spacer back, so a finished four-message conversation sat at the top of the
                  stage above a screenful of dead black.
                */}
                {turns.map((turn, i) => (
                  <MessageScrollerItem key={turn.id} scrollAnchor={busy && i === turns.length - 1}>
                    {/* A per-message clock only says "4:31 pm"; without this a founder
                        scrolling back has no way to tell Tuesday's 4:31 from today's. */}
                    {(i === 0 || crossesIstDay(turns[i - 1].createdAt, turn.createdAt)) && (
                      <DayDivider iso={turn.createdAt} />
                    )}
                    <TurnBubble turn={turn} />
                  </MessageScrollerItem>
                ))}

                {/*
                  The plan, once it exists.

                  Rendered at the end of the transcript rather than pinned above it: it is the
                  outcome of the conversation, so it belongs where the conversation arrived, and
                  a founder scrolling back through their answers should pass the plan last.
                */}
                {plan && (
                  <MessageScrollerItem scrollAnchor={busy}>
                    <div className="flex flex-col gap-3 pt-2">
                      {planJustLanded && <PlanReadyBanner />}
                      <PlanCard plan={plan} sessionId={session.id} />

                      {/*
                        A plan used to be permanent — extracted once and never re-derived, so a
                        founder who kept negotiating afterwards was arguing with a document that
                        could not change. Now that writing one is an explicit act, rewriting is
                        the same act performed again, and the guard against a passing remark
                        rewriting the plan is that nothing rewrites it without this click.
                      */}
                      <div className="flex flex-wrap items-center gap-2 px-1">
                        <span className="text-[12px] text-muted-foreground">
                          Changed the scope since this was written?
                        </span>
                        <button
                          type="button"
                          onClick={() => void writePlan()}
                          disabled={planBusy || busy}
                          className="text-[12px] font-medium text-primary transition-opacity hover:opacity-80 disabled:opacity-50"
                        >
                          {planBusy ? "Rewriting…" : "Rewrite it from the conversation"}
                        </button>
                      </div>
                      {planError && (
                        <p role="alert" className="px-1 text-[12px] text-destructive">
                          {planError}
                        </p>
                      )}
                    </div>
                  </MessageScrollerItem>
                )}

                {/*
                  The offer sits where the plan would, and only while there is no plan and
                  nothing is streaming — putting it under a half-written reply would ask the
                  founder to commit to a scope they have not finished reading.
                */}
                {!plan && offered && !busy && (
                  <MessageScrollerItem scrollAnchor={false}>
                    <div className="pt-2">
                      <PlanOffer
                        busy={planBusy}
                        error={planError}
                        missing={planMissing}
                        onGenerate={() => void writePlan()}
                        onDismiss={() => {
                          setOffered(false);
                          setPlanError(null);
                          setPlanMissing([]);
                        }}
                      />
                    </div>
                  </MessageScrollerItem>
                )}

                {/* Shown only between sending and the first delta — once text is flowing, the
                    growing bubble is its own progress indicator. */}
                {awaitingReply && (
                  <MessageScrollerItem scrollAnchor={busy}>
                    <ThinkingIndicator />
                  </MessageScrollerItem>
                )}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>
      )}

      {/*
        Floats above the transcript once a plan exists, so the command stays reachable however
        far back the founder has scrolled. Positioned against this column rather than the
        viewport, so it never overlaps the sidebar.
      */}
      {plan && <InstallFab plan={plan} sessionId={session.id} className="bottom-24 md:bottom-28" />}

      {!empty && (
        <div className="shrink-0 border-t border-border/70 bg-background/70 px-4 py-3 backdrop-blur md:px-6">
          <div className="mx-auto w-full max-w-3xl">
            {error && (
              <p
                role="alert"
                className="mb-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12.5px] text-destructive"
              >
                {error}
              </p>
            )}

            {composer}
          </div>
        </div>
      )}

      {empty && error && (
        <div className="shrink-0 px-4 pb-4 md:px-6">
          <p
            role="alert"
            className="mx-auto max-w-2xl rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-center text-[12.5px] text-destructive"
          >
            {error}
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Collapses the scroller's anchor spacer once a turn is over.
 *
 * The scroller sizes a spacer under the anchored turn so that turn can be pushed to the top of
 * the viewport while the reply grows below it. It never shrinks that spacer again on its own —
 * dropping the `scrollAnchor` prop does not do it either — so a finished conversation is left
 * sitting above a few hundred pixels of nothing. `scrollToEnd()` is the only public call that
 * zeroes it, which it does before scrolling.
 *
 * Guarded on the founder actually being at the bottom. If they have scrolled up to re-read an
 * earlier answer while the reply lands, yanking them back down to tidy up some whitespace they
 * cannot even see is strictly worse than the whitespace. Their next scroll to the bottom is
 * followed by the next turn, which collapses it then.
 *
 * Rendered as a child rather than folded into the parent because `useMessageScroller` needs the
 * provider above it, and the provider is created by the parent.
 */
function SettleWhenIdle({ busy }: { busy: boolean }) {
  const { scrollToEnd } = useMessageScroller();
  const scrollable = useMessageScrollerScrollable();

  // `scrollable.end` means "there is still room to scroll down". Read through a ref so the
  // collapse effect can depend on `busy` alone — it must fire on the busy edge, not every time
  // the founder nudges the wheel.
  const canScrollDown = React.useRef(scrollable.end);
  React.useEffect(() => {
    canScrollDown.current = scrollable.end;
  }, [scrollable.end]);

  const wasBusy = React.useRef(busy);
  React.useEffect(() => {
    const turnJustEnded = wasBusy.current && !busy;
    wasBusy.current = busy;
    if (turnJustEnded && !canScrollDown.current) scrollToEnd();
  }, [busy, scrollToEnd]);

  return null;
}

/**
 * One turn.
 *
 * The two roles are deliberately asymmetric. The founder gets a solid, saturated bubble — their
 * words, bounded and finished, an object handed over. The advisor gets no bubble at all, just
 * the mark and the text running at full measure, because an advisor speaking should read as the
 * page talking to you rather than as a card being handed back.
 */
function TurnBubble({ turn }: { turn: Turn }) {
  if (turn.role === "USER") {
    return (
      <div className="group/turn flex flex-col items-end gap-1">
        <div className="nexus-bubble-user max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 text-[14.5px] leading-relaxed whitespace-pre-wrap">
          {turn.content}
        </div>
        <Stamp iso={turn.createdAt} className="pr-1" />
      </div>
    );
  }

  return (
    <div className="group/turn flex gap-3">
      <ChatMark className="mt-0.5" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {/*
          Markdown, not a pre-wrapped string.

          whitespace-pre-wrap has to go: it was what made a reply legible as plain text, and it
          is exactly what breaks markdown - every newline the model puts between a list item and
          its parent would survive as literal blank space on top of the list's own margins.
          Block spacing is the renderer's job now.

          It renders progressively, mid-stream, rather than waiting for the turn to finish.
          Snapping from raw pipes to a laid-out table at the end reads as a glitch, and the
          content is re-parsed per chunk anyway.
        */}
        <div
          className={cn(
            "pt-1 text-[14.5px] leading-[1.72] text-foreground/90",
            turn.streaming && "nexus-md-streaming",
          )}
        >
          <Markdown>{turn.content}</Markdown>
        </div>
        {/* Withheld while the reply is still arriving: the stamp marks a finished thing, and a
            time sitting under a half-written paragraph reads as the end of the message. */}
        {!turn.streaming && <Stamp iso={turn.createdAt} />}
      </div>
    </div>
  );
}

/**
 * The time under a turn.
 *
 * Quiet by default and legible on hover. A transcript is read for its argument, not its
 * chronology — thirty timestamps at full contrast turn a conversation into a log — but the
 * moment someone wants one, they want it exactly where they are already looking, not in a
 * tooltip they have to hunt for. So it is always rendered, never hidden: only dimmed.
 *
 * `<time>` with the raw instant in `dateTime` keeps the machine-readable value intact for
 * copy-paste and assistive tech, while the visible text stays in the founder's own zone.
 */
function Stamp({ iso, className }: { iso: string; className?: string }) {
  return (
    <time
      dateTime={iso}
      title={istFull(iso)}
      className={cn(
        // /70 rather than the /45 this started at: quiet is the goal, illegible is not. At /45
        // the stamp measured 2.8:1 against the dark canvas — below AA for text that carries
        // real information. /70 clears it and still recedes behind the message.
        "font-mono text-[10px] tracking-widest text-muted-foreground/70 tabular-nums",
        "transition-colors group-hover/turn:text-muted-foreground",
        className,
      )}
    >
      {istTime(iso)}
    </time>
  );
}

/** The rule between one IST day's messages and the next. */
function DayDivider({ iso }: { iso: string }) {
  return (
    <div className="flex items-center gap-3 py-2 select-none">
      <span className="h-px flex-1 bg-linear-to-r from-transparent to-border" />
      <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground/60 uppercase">
        {istDay(iso)}
      </span>
      <span className="h-px flex-1 bg-linear-to-l from-transparent to-border" />
    </div>
  );
}
