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
} from "@/components/ui/message-scroller";
import { PlanCard, PlanReadyBanner } from "@/components/chat/plan-card";
import { InstallFab } from "@/components/chat/install-fab";
import { ChatComposer } from "@/components/chat/chat-composer";
import { ChatEmptyState } from "@/components/chat/chat-empty-state";
import { ChatMark } from "@/components/chat/chat-mark";
import { readSseStream, type ChatEvent } from "@/lib/chat/sse";
import { createSmoothStream, type SmoothStream } from "@/lib/chat/smooth";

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
  /** True while deltas are still arriving, so the caret renders on this bubble only. */
  streaming?: boolean;
};

export function ChatSessionView({ session }: { session: ChatSessionDetail }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [turns, setTurns] = React.useState<Turn[]>(() =>
    session.messages
      .filter((m): m is ChatMessage & { role: "USER" | "ASSISTANT" } => m.role !== "SYSTEM")
      .map((m) => ({ id: m.id, role: m.role, content: m.content })),
  );
  const [plan, setPlan] = React.useState<BuildPlan | null>(session.plan);
  /** Set only when the plan arrives mid-conversation, so the banner marks the moment. */
  const [planJustLanded, setPlanJustLanded] = React.useState(false);
  const [input, setInput] = React.useState("");
  const [sending, setSending] = React.useState(false);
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
      window.history.replaceState(null, "", `/dashboard/chat/${session.id}`);
      void send(opening);
    }, 0);

    return () => window.clearTimeout(timer);
    // Deliberately runs once, on mount: this is an arrival action, not a reaction to state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const busy = sending;
  const empty = turns.length === 0;

  async function send(content: string) {
    const text = content.trim();
    if (text.length === 0 || busy) return;

    setError(null);
    setInput("");
    setSending(true);

    // Optimistic: the founder's own words appear immediately. The id is replaced by the real
    // one when the server echoes it back, so a later re-render cannot duplicate the bubble.
    const optimisticId = `pending-${Date.now()}`;
    setTurns((prev) => [...prev, { id: optimisticId, role: "USER", content: text }]);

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
      setTurns((prev) =>
        prev.some((t) => t.id === assistantId)
          ? prev.map((t) => (t.id === assistantId ? { ...t, content: visible } : t))
          : [...prev, { id: assistantId, role: "ASSISTANT", content: visible, streaming: true }],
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
      abortRef.current = null;
      smoothRef.current = null;
      // The sidebar shows titles and progress; both may have changed during this turn.
      router.refresh();
    }

    function applyEvent(event: ChatEvent) {
      switch (event.type) {
        case "user-message":
          // Swap the optimistic id for the persisted one.
          setTurns((prev) =>
            prev.map((t) => (t.id === optimisticId ? { ...t, id: event.message.id } : t)),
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
              : [...prev, { id: event.id, role: "ASSISTANT", content: event.content }],
          );
          break;

        case "plan":
          setPlan(event.plan);
          setPlanJustLanded(true);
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
    <div className="relative flex h-full min-h-0 flex-col">
      {empty ? (
        <ChatEmptyState composer={composer} onPick={(prompt) => void send(prompt)} disabled={busy} />
      ) : (
        <MessageScrollerProvider>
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
                {turns.map((turn, i) => (
                  <MessageScrollerItem key={turn.id} scrollAnchor={i === turns.length - 1}>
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
                  <MessageScrollerItem scrollAnchor={!busy}>
                    <div className="flex flex-col gap-3 pt-2">
                      {planJustLanded && <PlanReadyBanner />}
                      <PlanCard plan={plan} sessionId={session.id} />
                    </div>
                  </MessageScrollerItem>
                )}

                {/* Shown only between sending and the first delta — once text is flowing, the
                    growing bubble is its own progress indicator. */}
                {busy && !turns.some((t) => t.streaming) && (
                  <MessageScrollerItem scrollAnchor>
                    <div className="flex gap-3 py-1">
                      <ChatMark thinking />
                      <span className="self-center font-mono text-[11px] tracking-[0.16em] text-muted-foreground">
                        THINKING…
                      </span>
                    </div>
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
 * One turn.
 *
 * The two roles are deliberately asymmetric. The founder gets a contained, accent-tinted bubble
 * — their words, bounded. The advisor gets no bubble at all, just the mark and the text running
 * at full measure, because an advisor speaking should read as the page talking to you rather
 * than as a card being handed over.
 */
function TurnBubble({ turn }: { turn: Turn }) {
  if (turn.role === "USER") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md border border-primary/25 bg-[color-mix(in_oklab,var(--nexus-accent)_12%,var(--card))] px-4 py-2.5 text-[14.5px] leading-relaxed whitespace-pre-wrap">
          {turn.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3">
      <ChatMark className="mt-0.5" />
      <div
        className={cn(
          "min-w-0 flex-1 pt-1 text-[14.5px] leading-[1.72] whitespace-pre-wrap",
          "text-foreground/90",
        )}
      >
        {turn.content}
        {turn.streaming && <span className="vc-caret" />}
      </div>
    </div>
  );
}
