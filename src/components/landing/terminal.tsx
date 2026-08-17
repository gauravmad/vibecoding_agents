"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

type Line = {
  text: string;
  kind: "cmd" | "ok" | "note" | "final";
  pause?: number;
};

const SCRIPT: Line[] = [
  { text: "npx create-vibe-app my-product --tier 1", kind: "cmd", pause: 600 },
  { text: "◇ reading your brief — 6 questions answered", kind: "note", pause: 420 },
  { text: "✓ Next.js 16 · App Router · TypeScript", kind: "ok", pause: 240 },
  { text: "✓ shadcn/ui + Tailwind v4 wired", kind: "ok", pause: 240 },
  { text: "✓ Supabase Postgres — migrations ready", kind: "ok", pause: 240 },
  { text: "✓ auth: email + Google sign-in", kind: "ok", pause: 240 },
  { text: "✓ Vercel deploy config + env checklist", kind: "ok", pause: 300 },
  { text: "◇ AGENTS.md brief written for your AI CTO", kind: "note", pause: 380 },
  { text: "→ 14 module cards installed · 3 launch gates armed", kind: "note", pause: 700 },
  { text: "your move, founder", kind: "final", pause: 5200 },
];

/** Looping fake-terminal that types the scaffold command and its output. */
export function Terminal({ className }: { className?: string }) {
  const [count, setCount] = React.useState(0);
  const [chars, setChars] = React.useState(0);
  const [started, setStarted] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setCount(SCRIPT.length);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStarted(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  React.useEffect(() => {
    if (!started || count >= SCRIPT.length) return;
    const line = SCRIPT[count];

    // Command lines type character by character; output lines land whole.
    if (line.kind === "cmd" && chars < line.text.length) {
      const t = setTimeout(() => setChars((c) => c + 1), 34);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      setCount((c) => c + 1);
      setChars(0);
    }, line.pause ?? 260);
    return () => clearTimeout(t);
  }, [started, count, chars]);

  // Loop after the script finishes.
  React.useEffect(() => {
    if (!started || count < SCRIPT.length) return;
    const t = setTimeout(() => {
      setCount(0);
      setChars(0);
    }, 5600);
    return () => clearTimeout(t);
  }, [started, count]);

  const visible = SCRIPT.slice(0, Math.min(count + 1, SCRIPT.length));

  return (
    <div
      ref={rootRef}
      className={cn(
        "overflow-hidden rounded-2xl border border-border bg-[oklch(0.08_0.004_50)] shadow-[0_30px_80px_-30px_oklch(0_0_0/60%)]",
        className
      )}
    >
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="size-2.5 rounded-full bg-foreground/15" />
        <span className="size-2.5 rounded-full bg-foreground/15" />
        <span className="size-2.5 rounded-full bg-brand/70" />
        <span className="ml-2 font-mono text-[11px] tracking-wider text-muted-foreground">
          founder@laptop — vibe
        </span>
        <span className="ml-auto inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-brand">
          <span className="vc-live-dot" /> AI CTO ONLINE
        </span>
      </div>

      <div className="min-h-[264px] space-y-1.5 px-5 py-4 font-mono text-[12.5px] leading-relaxed md:text-[13px]">
        {visible.map((line, i) => {
          const isCurrent = i === count;
          const text =
            isCurrent && line.kind === "cmd"
              ? line.text.slice(0, chars)
              : line.text;
          if (isCurrent && line.kind === "cmd" && chars === 0 && !started) {
            return null;
          }
          return (
            <p
              key={`${i}-${line.text}`}
              className={cn(
                line.kind === "cmd" && "text-foreground",
                line.kind === "ok" && "text-brand/90",
                line.kind === "note" && "text-muted-foreground",
                line.kind === "final" && "pt-2 text-foreground/90"
              )}
            >
              {(line.kind === "cmd" || line.kind === "final") && (
                <span className="mr-2 text-brand">$</span>
              )}
              {text}
              {isCurrent && (line.kind === "cmd" || line.kind === "final") && (
                <span className="vc-caret" />
              )}
            </p>
          );
        })}
      </div>
    </div>
  );
}
