"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import type { Turn } from "@/lib/chat/turns";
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
  /** The plan card and the offer, rendered after the last turn. */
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
                  <StreamingResponse
                    status={turn.streaming ? "streaming" : "complete"}
                    copyText={turn.content}
                    showActions={!turn.streaming}
                    /* The scroller already announces the growing transcript; a second live
                       region would read every chunk twice. */
                    announce={false}
                    className="w-full"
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
                      <Markdown>{turn.content}</Markdown>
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
