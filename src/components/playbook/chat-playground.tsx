"use client";

import * as React from "react";
import { ArrowUpIcon, PlusIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import {
  Message,
  MessageAvatar,
  MessageContent,
} from "@/components/ui/message";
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
import { findAnswer, SUGGESTIONS } from "@/lib/guide/chat-demo";

type ChatMessage = {
  id: number;
  role: "user" | "assistant";
  content: string;
};

export function ChatPlayground() {
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [input, setInput] = React.useState("");
  const [thinking, setThinking] = React.useState(false);
  const [streaming, setStreaming] = React.useState(false);
  const timers = React.useRef<number[]>([]);
  const nextId = React.useRef(1);

  React.useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((t) => window.clearInterval(t));
  }, []);

  const busy = thinking || streaming;

  const send = (raw: string) => {
    const prompt = raw.trim();
    if (!prompt || busy) return;

    const userMsg: ChatMessage = { id: nextId.current++, role: "user", content: prompt };
    setMessages((m) => [...m, userMsg]);
    setInput("");
    setThinking(true);

    const answer = findAnswer(prompt);
    const words = answer.split(" ");

    const startDelay = window.setTimeout(() => {
      setThinking(false);
      setStreaming(true);
      const assistantId = nextId.current++;
      setMessages((m) => [...m, { id: assistantId, role: "assistant", content: "" }]);

      let i = 0;
      const interval = window.setInterval(() => {
        i += 1;
        const text = words.slice(0, i).join(" ");
        setMessages((m) =>
          m.map((msg) => (msg.id === assistantId ? { ...msg, content: text } : msg))
        );
        if (i >= words.length) {
          window.clearInterval(interval);
          setStreaming(false);
        }
      }, 26);
      timers.current.push(interval);
    }, 650);
    timers.current.push(startDelay);
  };

  const reset = () => {
    if (busy) return;
    setMessages([]);
    setInput("");
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    send(input);
  };

  const empty = messages.length === 0;

  return (
    <div className="-m-4 flex h-[calc(100svh-3.5rem)] flex-col md:-m-6">
      {/* header */}
      <div className="flex shrink-0 items-center justify-between border-b px-4 py-2.5 md:px-6">
        <div className="flex items-center gap-2.5">
          <span className="font-heading text-sm font-semibold tracking-tight">
            Playbook copilot
          </span>
          <Badge variant="outline" className="font-mono text-[9px] tracking-[0.16em] text-muted-foreground">
            DEMO
          </Badge>
        </div>
        <Button variant="ghost" size="sm" onClick={reset} disabled={busy || empty}>
          <PlusIcon data-icon="inline-start" />
          New chat
        </Button>
      </div>

      {/* conversation */}
      {empty ? (
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4">
          <div className="w-full max-w-2xl py-8 text-center">
            <LogoGlyph className="mx-auto size-10" />
            <h1 className="mt-5 font-heading text-2xl font-semibold tracking-tight md:text-3xl">
              Ask the playbook.
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              Research before you build — tiers, modules, gates, briefs. In the
              installed playbook this chat knows your whole guide.
            </p>
            <div className="mt-8 grid gap-2.5 text-left sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => send(s.prompt)}
                  className="rounded-xl border bg-card p-3.5 text-left transition-colors hover:border-brand/40 hover:bg-accent"
                >
                  <p className="text-[13px] font-medium">{s.title}</p>
                  <p className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">
                    {s.hint}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <MessageScrollerProvider>
          <MessageScroller className="min-h-0 flex-1">
            <MessageScrollerViewport>
              <MessageScrollerContent className="mx-auto w-full max-w-3xl px-4 py-6 md:px-6">
                {messages.map((msg, i) => (
                  <MessageScrollerItem key={msg.id} scrollAnchor={i === messages.length - 1}>
                    {msg.role === "user" ? (
                      <Message align="end">
                        <MessageContent>
                          <Bubble align="end">
                            <BubbleContent className="rounded-2xl px-4 py-2.5">
                              {msg.content}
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
                              {msg.content}
                              {streaming && i === messages.length - 1 && (
                                <span className="vc-caret" />
                              )}
                            </BubbleContent>
                          </Bubble>
                        </MessageContent>
                      </Message>
                    )}
                  </MessageScrollerItem>
                ))}
                {thinking && (
                  <MessageScrollerItem scrollAnchor>
                    <Message>
                      <MessageAvatar className="size-8 self-start border bg-background">
                        <LogoGlyph className="size-4" />
                      </MessageAvatar>
                      <MessageContent>
                        <span className="inline-flex items-center gap-2 py-1.5 text-[13px] text-muted-foreground">
                          <Spinner className="size-3.5" />
                          reading the playbook…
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

      {/* composer */}
      <div className="shrink-0 border-t px-4 pt-3 pb-4 md:px-6">
        <form onSubmit={onSubmit} className="mx-auto w-full max-w-3xl">
          <div
            className={cn(
              "flex items-end gap-2 rounded-2xl border bg-card p-2 transition-colors",
              "focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
            )}
          >
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              placeholder="Ask about tiers, modules, gates, briefs…"
              rows={1}
              className="max-h-40 min-h-10 resize-none border-0 bg-transparent px-2 py-2 shadow-none focus-visible:border-transparent focus-visible:ring-0 dark:bg-transparent"
            />
            <Button
              type="submit"
              size="icon"
              className="rounded-full"
              disabled={!input.trim() || busy}
              aria-label="Send message"
            >
              <ArrowUpIcon />
            </Button>
          </div>
          <p className="mt-2 text-center font-mono text-[9.5px] tracking-[0.16em] text-muted-foreground/70">
            DEMO — CANNED ANSWERS. THE INSTALLED PLAYBOOK CHATS WITH YOUR FULL GUIDE.
          </p>
        </form>
      </div>
    </div>
  );
}
