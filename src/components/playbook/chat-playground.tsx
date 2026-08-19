"use client";

import * as React from "react";
import { motion } from "motion/react";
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
import {
  getSession,
  SESSIONS,
  type ChatAttachment,
} from "@/lib/guide/chat-sessions";
import { CompareCard, PlanCard } from "@/components/playbook/chat-cards";

type ChatMessage = {
  id: number;
  role: "user" | "assistant";
  content: string;
  attachment?: ChatAttachment;
  /** set when loaded from an example session — drives the stagger entrance */
  stagger?: number;
};

function Attachment({ attachment }: { attachment: ChatAttachment }) {
  if (attachment.kind === "plan") return <PlanCard plan={attachment} />;
  return <CompareCard compare={attachment} />;
}

export function ChatPlayground() {
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [activeSession, setActiveSession] = React.useState<string | null>(null);
  const [loadKey, setLoadKey] = React.useState(0);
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

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearInterval(t));
    timers.current = [];
    setThinking(false);
    setStreaming(false);
  };

  const openSession = (id: string) => {
    const session = getSession(id);
    if (!session) return;
    clearTimers();
    setActiveSession(id);
    setLoadKey((k) => k + 1);
    setMessages(
      session.messages.map((msg, i) => ({
        id: nextId.current++,
        role: msg.role,
        content: msg.content,
        attachment: msg.attachment,
        stagger: i,
      }))
    );
    setInput("");
  };

  const newChat = () => {
    clearTimers();
    setActiveSession(null);
    setMessages([]);
    setInput("");
  };

  const send = (raw: string) => {
    const prompt = raw.trim();
    if (!prompt || busy) return;

    setMessages((m) => [
      ...m,
      { id: nextId.current++, role: "user", content: prompt },
    ]);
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

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    send(input);
  };

  const empty = messages.length === 0;
  const session = activeSession ? getSession(activeSession) : null;

  const sessionButton = (s: (typeof SESSIONS)[number], compact = false) => (
    <button
      key={s.id}
      type="button"
      onClick={() => openSession(s.id)}
      className={cn(
        "shrink-0 rounded-lg border text-left transition-colors",
        compact ? "px-3 py-2" : "w-full p-3",
        activeSession === s.id
          ? "border-brand-strong/40 bg-brand/8 dark:border-brand/40"
          : "border-transparent hover:bg-accent"
      )}
    >
      <span className="flex items-center gap-2">
        <Badge
          variant="outline"
          className="h-4 px-1 font-mono text-[8.5px] tracking-[0.12em] text-muted-foreground"
        >
          {s.tier}
        </Badge>
        {compact && (
          <span className="text-[12px] font-medium whitespace-nowrap">{s.title}</span>
        )}
      </span>
      {!compact && (
        <>
          <span className="mt-1.5 block text-[12.5px] leading-snug font-medium">
            {s.title}
          </span>
          <span className="mt-0.5 block font-mono text-[9.5px] text-muted-foreground">
            {s.hint}
          </span>
        </>
      )}
    </button>
  );

  return (
    <div className="-m-4 flex h-[calc(100svh-3.5rem)] md:-m-6">
      {/* sessions rail (desktop) */}
      <aside className="hidden w-60 shrink-0 flex-col border-r @3xl/main:flex">
        <div className="p-3">
          <Button variant="outline" className="w-full" onClick={newChat} disabled={busy}>
            <PlusIcon data-icon="inline-start" />
            New chat
          </Button>
        </div>
        <p className="px-4.5 pt-2 pb-1.5 font-mono text-[9px] tracking-[0.22em] text-muted-foreground">
          EXAMPLE SESSIONS
        </p>
        <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3">
          {SESSIONS.map((s) => sessionButton(s))}
        </div>
        <p className="border-t px-4 py-3 font-mono text-[8.5px] leading-relaxed tracking-[0.14em] text-muted-foreground/70">
          DEMO — THE INSTALLED PLAYBOOK CHATS WITH YOUR FULL GUIDE.
        </p>
      </aside>

      {/* main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-2.5 md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="truncate font-heading text-sm font-semibold tracking-tight">
              {session ? session.title : "Playbook copilot"}
            </span>
            <Badge
              variant="outline"
              className="shrink-0 font-mono text-[9px] tracking-[0.16em] text-muted-foreground"
            >
              DEMO
            </Badge>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={newChat}
            disabled={busy || empty}
            className="@3xl/main:hidden"
          >
            <PlusIcon data-icon="inline-start" />
            New chat
          </Button>
        </div>

        {/* session chips (mobile) */}
        <div className="flex shrink-0 gap-2 overflow-x-auto border-b px-4 py-2 @3xl/main:hidden">
          {SESSIONS.map((s) => sessionButton(s, true))}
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
                Research before you build — or open an example session to see a
                real product get planned, priced, and scoped.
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
                    <MessageScrollerItem
                      key={`${loadKey}-${msg.id}`}
                      scrollAnchor={i === messages.length - 1}
                    >
                      <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.4,
                          ease: "easeOut",
                          delay:
                            msg.stagger !== undefined
                              ? Math.min(msg.stagger * 0.09, 0.75)
                              : 0,
                        }}
                      >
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
                              {msg.attachment && (
                                <motion.div
                                  initial={{ opacity: 0, y: 14, scale: 0.985 }}
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  transition={{
                                    duration: 0.45,
                                    ease: "easeOut",
                                    delay:
                                      msg.stagger !== undefined
                                        ? Math.min(msg.stagger * 0.09 + 0.18, 0.95)
                                        : 0.1,
                                  }}
                                >
                                  <Attachment attachment={msg.attachment} />
                                </motion.div>
                              )}
                            </MessageContent>
                          </Message>
                        )}
                      </motion.div>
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
                placeholder={
                  session
                    ? "Continue this session — ask a follow-up…"
                    : "Ask about tiers, modules, gates, briefs…"
                }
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
            <p className="mt-2 text-center font-mono text-[9.5px] tracking-[0.16em] text-muted-foreground/70 @3xl/main:hidden">
              DEMO — CANNED ANSWERS. THE INSTALLED PLAYBOOK CHATS WITH YOUR FULL GUIDE.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
