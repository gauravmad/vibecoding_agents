"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import type { ChatSessionDetail } from "@/lib/chat/api";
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
import type { Turn } from "@/lib/chat/turns";
import { useChatSession } from "@/lib/chat/use-chat-session";

/**
 * The live conversation.
 *
 * The server renders the transcript so a reload is instant and complete; this component owns
 * everything from the moment the founder types. It talks to `/api/chat/[sessionId]/messages`,
 * never to the Express API directly — the access token lives server-side and must stay there.
 */

export function ChatSessionView({ session }: { session: ChatSessionDetail }) {
  const {
    turns,
    plan,
    planJustLanded,
    offered,
    planBusy,
    planError,
    planMissing,
    input,
    setInput,
    busy,
    awaitingReply,
    empty,
    error,
    send,
    stop,
    writePlan,
    dismissOffer,
  } = useChatSession(session);


  const composer = (
    <ChatComposer
      value={input}
      onChange={setInput}
      onSend={() => void send(input)}
      onStop={stop}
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
                        onDismiss={dismissOffer}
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
