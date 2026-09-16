"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import type { Turn } from "@/lib/chat/turns";
import { toCitationItems } from "@/lib/chat/citations";
import { MessageScroller } from "@/components/agents/message-scroller";
import {
  Message,
  MessageContent,
  MessageFooter,
  MessageGroup,
  MessageMarker,
} from "@/components/agents/message";
import { StreamingResponse } from "@/components/agents/streaming-response";
import { ThinkingShimmer } from "@/components/agents/loading-states/thinking-shimmer";
import { Markdown } from "@/components/chat/markdown";
import { ChatMark } from "@/components/chat/chat-mark";
import { ThinkingBlock } from "@/components/chat/session/thinking-block";
import { ResearchCard } from "@/components/chat/session/research-card";
import { crossesIstDay, istDay, istFull, istTime } from "@/lib/time";

/**
 * The transcript, on the agents primitives.
 *
 * The two roles stay deliberately asymmetric, which is the thing worth carrying over from the
 * hand-rolled version: the founder gets a solid Nexus bubble — their words, bounded and handed
 * over — and the advisor gets no bubble at all, just the mark and text at full measure, so it
 * reads as the page talking rather than a card being handed back.
 *
 * `Message` supplies that shape for free: it is a flex row, reversed for the founder, so the
 * mark sits where an avatar would. `MessageContent` is the column inside it, already aligned to
 * the correct edge per role.
 *
 * `nexus-bubble-user` and `nexus-md-streaming` are passed in as classes rather than by forking
 * `Message`. The vendored library stays upgradable that way, and the theme still wins.
 */
export function Transcript({
  turns,
  busy,
  awaitingReply,
  onFollowChange,
  children,
}: {
  turns: Turn[];
  busy: boolean;
  awaitingReply: boolean;
  onFollowChange?: (following: boolean) => void;
  /**
   * The plan block — the card, the offer, and the chip announcing a new revision — rendered
   * after the last turn. Passed in rather than built here: what belongs under the conversation
   * is the session view's decision, and this component's job is the turns.
   */
  children?: React.ReactNode;
}) {
  return (
    <MessageScroller
      followOutput
      smooth
      busy={busy}
      onFollowChange={onFollowChange}
      label="Conversation transcript"
      className="min-h-0 flex-1"
      /*
       * `justify-end` matters only while the conversation is short. The content column carries
       * min-height, so with few messages it is taller than its content and the turns would sit
       * pinned to the TOP, leaving several hundred pixels of dead space above the composer that
       * reads as the page having failed to load the rest.
       */
      contentClassName="mx-auto w-full max-w-5xl justify-end px-4 py-8 md:px-6"
    >
      <MessageGroup spacing="default">
        {turns.map((turn, i) => (
          <React.Fragment key={turn.id}>
            {/* A per-message clock only says "4:31 pm"; without this a founder scrolling back
                has no way to tell Tuesday's 4:31 from today's. */}
            {(i === 0 || crossesIstDay(turns[i - 1].createdAt, turn.createdAt)) && (
              <MessageMarker className="my-2 font-mono text-[10px] tracking-[0.14em] uppercase">
                {istDay(turn.createdAt)}
              </MessageMarker>
            )}

            {turn.role === "USER" ? (
              <Message from="user" animateIn>
                <MessageContent>
                  <div className="nexus-bubble-user max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 text-[14.5px] leading-relaxed whitespace-pre-wrap">
                    {turn.content}
                  </div>
                  <MessageFooter>
                    <Stamp iso={turn.createdAt} />
                  </MessageFooter>
                </MessageContent>
              </Message>
            ) : (
              <Message from="assistant">
                <ChatMark className="mt-0.5" />
                <MessageContent>
                  {/* The run this turn's answer drew on. Lands above the answer, not inside
                      it — it is the work, not the reply. */}
                  {turn.research && <ResearchCard research={turn.research} />}

                  {/* A turn with Think on can still come back with zero thought events —
                      thinking is a request, not a guarantee — so this renders nothing at all
                      when there is nothing to show. No empty block, no "Thought for 0s". */}
                  {turn.thinking && (
                    <ThinkingBlock
                      text={turn.thinking}
                      streaming={Boolean(turn.streaming) && !turn.thinkingDone}
                      seconds={thinkingSeconds(turn)}
                    />
                  )}

                  <StreamingResponse
                    status={turn.streaming ? "streaming" : "complete"}
                    copyText={turn.content}
                    showActions={!turn.streaming}
                    /* The scroller already announces the growing transcript; a second live
                       region would read every chunk twice. */
                    announce={false}
                    className="w-full"
                    sources={toCitationItems(turn.sources)}
                    sourceIdPrefix={turn.id}
                  >
                    {/*
                      Markdown, not a pre-wrapped string. It renders progressively, mid-stream,
                      rather than waiting for the turn to finish — snapping from raw pipes to a
                      laid-out table at the end reads as a glitch.
                    */}
                    <div
                      className={cn(
                        "text-[14.5px] leading-[1.72] text-foreground/90",
                        turn.streaming && "nexus-md-streaming",
                      )}
                    >
                      <Markdown sources={turn.sources}>{turn.content}</Markdown>
                    </div>
                  </StreamingResponse>

                  {/* Withheld while the reply is still arriving: the stamp marks a finished
                      thing, and a time under a half-written paragraph reads as the end of it. */}
                  {!turn.streaming && (
                    <MessageFooter>
                      <Stamp iso={turn.createdAt} />
                    </MessageFooter>
                  )}
                </MessageContent>
              </Message>
            )}
          </React.Fragment>
        ))}

        {children}

        {/* Only between the send and the first delta — once text flows, the growing bubble is
            its own progress indicator. */}
        {awaitingReply && (
          <Message from="assistant">
            <ChatMark className="mt-0.5" />
            <MessageContent>
              <ThinkingShimmer className="text-[14.5px]" />
            </MessageContent>
          </Message>
        )}
      </MessageGroup>
    </MessageScroller>
  );
}

/**
 * The time under a turn. Quiet by default, legible on hover.
 *
 * /70 rather than the /45 this started at: quiet is the goal, illegible is not. At /45 it
 * measured 2.8:1 against the dark canvas — below AA for text carrying real information.
 *
 * `<time>` with the raw instant in `dateTime` keeps the machine-readable value intact for
 * copy-paste and assistive tech, while the visible text stays in the founder's own zone.
 */
function Stamp({ iso }: { iso: string }) {
  return (
    <time
      dateTime={iso}
      title={istFull(iso)}
      className={cn(
        "font-mono text-[10px] tracking-widest text-muted-foreground/70 tabular-nums",
        "transition-colors group-hover/message:text-muted-foreground",
      )}
    >
      {istTime(iso)}
    </time>
  );
}

/**
 * How long a turn thought, in seconds.
 *
 * `thinkingMs` is exact: the reducer stamps it at the moment thinking ends (the first answer
 * `delta`), as now minus the turn's `createdAt` — which was itself stamped when the first
 * `thought` event created the turn. That covers every turn rendered live, in the browser tab
 * that watched it stream.
 *
 * `thinkingMs` is NOT persisted — the backend's `ChatMessage` carries `thinking` itself but no
 * duration, so a page reload always starts every past turn from `thinkingMs: undefined`. Two
 * different fallbacks follow from that, for two different reasons to be missing a figure:
 *
 * - Still streaming, no `delta` yet (thinking is running long, or never triggers the
 *   `thinkingDone` transition before the turn settles some other way): elapsed time since the
 *   turn appeared is at least not zero, and keeps climbing sanely on screen.
 * - Not streaming at all (a reload, or any other turn rendered from persisted history): elapsed
 *   time since `createdAt` would be nonsense here — minutes, hours or days, whatever the reload
 *   happened to be. There is no wall-clock figure worth showing, so this estimates instead from
 *   the reasoning's own length, at a fast-but-plausible reading pace. It will not match what the
 *   founder actually watched stream, but it will not read as broken either.
 */
function thinkingSeconds(turn: Turn): number {
  if (typeof turn.thinkingMs === "number") return turn.thinkingMs / 1000;
  if (turn.streaming) {
    const started = Date.parse(turn.createdAt);
    return Number.isNaN(started) ? 0 : Math.max(0, Date.now() - started) / 1000;
  }
  const words = turn.thinking?.trim().split(/\s+/).filter(Boolean).length ?? 0;
  return Math.max(1, Math.round(words / 12));
}
