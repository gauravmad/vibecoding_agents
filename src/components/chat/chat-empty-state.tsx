"use client";

import { ArrowRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { ChatMarkHero } from "@/components/chat/chat-mark";

/**
 * The first thing a founder sees in a new session.
 *
 * Shown when a session exists but has no messages yet — reached by opening an old empty
 * session, since a new one is created from the workspace home.
 *
 * A quieter echo of that home rather than a second hero: the same mark, the same gradient
 * accent on the phrase that carries the argument, but no shader field and no launch
 * transition. Two full heroes one click apart would read as the app restarting.
 *
 * The composer is passed in and rendered at the focal point, not pinned to the bottom edge.
 * On an empty session the input IS the page.
 */

/** Openers phrased as a founder would actually say them, not as feature prompts. */
export const OPENERS = [
  {
    label: "I have an idea but no customers yet",
    prompt:
      "I have an idea for a business but no customers yet, and I am not sure whether I should be building software at all.",
  },
  {
    label: "I run this manually and it's breaking",
    prompt:
      "I already run my business manually and it is starting to break. I think I need to build something now.",
  },
  {
    label: "I was about to hire a developer",
    prompt:
      "I was about to hire a developer to build my product. I want to check whether that is the right move first.",
  },
];

export function ChatEmptyState({
  composer,
  onPick,
  disabled = false,
}: {
  composer: React.ReactNode;
  onPick: (prompt: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 py-10">
      {/* Atmosphere, borrowed verbatim from the landing page so the two read as one product. */}
      <div
        aria-hidden
        className="vc-grid-bg pointer-events-none absolute inset-0 mask-[radial-gradient(ellipse_70%_60%_at_50%_40%,#000_30%,transparent_100%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(ellipse_60%_100%_at_50%_0%,color-mix(in_oklab,var(--nexus-accent)_13%,transparent),transparent_70%)]"
      />

      <div className="relative mx-auto flex w-full max-w-2xl flex-col items-center">
        <ChatMarkHero />

        <h1 className="vc-in mt-6 text-center font-heading text-[clamp(1.6rem,4vw,2.25rem)] leading-[1.12] font-semibold tracking-tight text-balance">
          Tell me about the business.
          <br />
          <span className="bg-linear-to-r from-(--nexus-grad-from) via-(--nexus-grad-via) to-(--nexus-grad-to) bg-clip-text text-transparent">Not what you want to build.</span>
        </h1>

        <p className="vc-in mt-4 max-w-md text-center text-[14.5px] leading-relaxed text-muted-foreground">
          We work out what to build, what to cut, and which tier to build it on — and whether
          you need to build anything at all yet.
        </p>

        <div className="vc-in mt-8 w-full">{composer}</div>

        <div className="vc-in mt-4 flex w-full flex-col gap-2">
          {OPENERS.map((opener) => (
            <button
              key={opener.label}
              type="button"
              disabled={disabled}
              onClick={() => onPick(opener.prompt)}
              className={cn(
                "group flex items-center gap-3 rounded-xl border border-border/70 bg-card/60 px-4 py-3 text-left backdrop-blur",
                "transition-colors hover:border-primary/40 hover:bg-[color-mix(in_oklab,var(--nexus-accent)_7%,var(--card))]",
                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50",
              )}
            >
              <span className="size-1.5 shrink-0 rounded-full bg-primary/70" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-[13.5px] text-foreground/85">
                {opener.label}
              </span>
              <ArrowRightIcon className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </button>
          ))}
        </div>

        <p className="vc-in mt-6 text-center font-mono text-[10px] tracking-[0.18em] text-muted-foreground/70">
          ONE QUESTION AT A TIME · ANSWER HONESTLY
        </p>
      </div>
    </div>
  );
}
