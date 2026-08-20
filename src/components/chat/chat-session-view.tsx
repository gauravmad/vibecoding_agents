"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowUpIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { ChatMessage, ChatSessionDetail } from "@/lib/chat/api";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import { Message, MessageAvatar, MessageContent } from "@/components/ui/message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { LogoGlyph } from "@/components/shared/logo";
import { StageProgress } from "@/components/chat/stage-progress";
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

/** The opening prompts, shown only on an empty session. */
const OPENERS = [
  "I want to build a marketplace connecting two sides of a market.",
  "I have an idea for a SaaS tool but I'm not sure where to start.",
  "I run a business manually and I think I need an app now.",
];

export function ChatSessionView({ session }: { session: ChatSessionDetail }) {
  const router = useRouter();

  const [turns, setTurns] = React.useState<Turn[]>(() =>
    session.messages
      .filter((m): m is ChatMessage & { role: "USER" | "ASSISTANT" } => m.role !== "SYSTEM")
      .map((m) => ({ id: m.id, role: m.role, content: m.content })),
  );
  const [stage, setStage] = React.useState(session.stage);
  const [progress, setProgress] = React.useState(session.progress);
  const [input, setInput] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const abortRef = React.useRef<AbortController | null>(null);
  const smoothRef = React.useRef<SmoothStream | null>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  // Leaving the page must not leave a model stream running and billing, nor an animation frame
  // scheduled against a component that no longer exists.
  React.useEffect(
    () => () => {
      abortRef.current?.abort();
      smoothRef.current?.cancel();
    },
    [],
  );

  const busy = sending;
  const isComplete = stage === "COMPLETE";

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

    // One stable id for the whole reply, so React reconciles a growing bubble instead of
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

        case "stage":
          setStage(event.stage);
          setProgress(event.progress);
          break;

        case "session":
          setStage(event.session.stage);
          setProgress(event.session.progress);
          break;

        case "error":
          setError(event.message);
          break;
      }
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends; Shift+Enter is a newline. Standard for a chat composer.
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send(input);
    }
  }

  const empty = turns.length === 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <StageProgress stage={stage} progress={progress} tier={session.tier} stack={session.stack} />

      {empty ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4 text-center">
          <LogoGlyph className="size-9" />
          <h2 className="mt-4 font-heading text-xl font-semibold tracking-tight">
            Tell me about your business
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            Not what you want to build — what the business is, and who it&apos;s for. We&apos;ll
            work out what to build, and whether you need to build anything at all.
          </p>
          <div className="mt-6 flex w-full max-w-lg flex-col gap-2">
            {OPENERS.map((opener) => (
              <button
                key={opener}
                type="button"
                onClick={() => void send(opener)}
                disabled={busy}
                className="rounded-lg border bg-card px-3.5 py-2.5 text-left text-[13px] text-foreground/85 transition-colors hover:border-brand-strong/40 hover:bg-brand/5 disabled:opacity-50"
              >
                {opener}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <MessageScrollerProvider>
          <MessageScroller className="min-h-0 flex-1">
            <MessageScrollerViewport>
              <MessageScrollerContent className="mx-auto w-full max-w-3xl px-4 py-6 md:px-6">
                {turns.map((turn, i) => (
                  <MessageScrollerItem key={turn.id} scrollAnchor={i === turns.length - 1}>
                    {turn.role === "USER" ? (
                      <Message align="end">
                        <MessageContent>
                          <Bubble align="end">
                            <BubbleContent className="rounded-2xl px-4 py-2.5 whitespace-pre-wrap">
                              {turn.content}
                            </BubbleContent>
                          </Bubble>
                        </MessageContent>
                      </Message>
                    ) : (
                      <Message>
                        <MessageAvatar className="size-8 self-start border bg-background">
                          <LogoGlyph className="size-4" />
                        </MessageAvatar>
                        <MessageContent>
                          <Bubble variant="ghost">
                            <BubbleContent className="text-[14px] leading-relaxed whitespace-pre-wrap">
                              {turn.content}
                              {turn.streaming && <span className="vc-caret" />}
                            </BubbleContent>
                          </Bubble>
                        </MessageContent>
                      </Message>
                    )}
                  </MessageScrollerItem>
                ))}

                {/* Shown only between sending and the first delta — once text is flowing, the
                    growing bubble is its own progress indicator. */}
                {busy && !turns.some((t) => t.streaming) && (
                  <MessageScrollerItem scrollAnchor>
                    <Message>
                      <MessageAvatar className="size-8 self-start border bg-background">
                        <LogoGlyph className="size-4" />
                      </MessageAvatar>
                      <MessageContent>
                        <span className="inline-flex items-center gap-2 py-1.5 text-[13px] text-muted-foreground">
                          <Spinner className="size-3.5" />
                          thinking…
                        </span>
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>
                )}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>
      )}

      <div className="shrink-0 border-t bg-background/80 px-4 py-3 backdrop-blur md:px-6">
        <div className="mx-auto w-full max-w-3xl">
          {error && (
            <p
              role="alert"
              className="mb-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12.5px] text-destructive"
            >
              {error}
            </p>
          )}

          {isComplete ? (
            <p className="rounded-lg border border-brand-strong/25 bg-brand/6 px-3.5 py-3 text-center text-[13px] text-foreground/85">
              This session has everything it needs for a build plan.
            </p>
          ) : (
            <div className="relative">
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                disabled={busy}
                rows={1}
                placeholder="Answer in your own words…"
                className={cn(
                  "max-h-40 min-h-11 resize-none rounded-xl py-3 pr-12 pl-4 text-[14px]",
                  "field-sizing-content",
                )}
              />
              <Button
                type="button"
                size="icon-sm"
                onClick={() => void send(input)}
                disabled={busy || input.trim().length === 0}
                className="absolute right-2 bottom-2 rounded-lg"
                aria-label="Send"
              >
                {busy ? <Spinner className="size-3.5" /> : <ArrowUpIcon className="size-4" />}
              </Button>
            </div>
          )}

          <p className="mt-1.5 text-center text-[11px] text-muted-foreground">
            One question at a time. Answer honestly — a wrong answer here becomes wrong code later.
          </p>
        </div>
      </div>
    </div>
  );
}
