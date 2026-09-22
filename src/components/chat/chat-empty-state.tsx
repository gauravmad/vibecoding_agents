"use client";

import { SearchIcon, SparklesIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { useViewAs } from "@/components/playbook/view-as-provider";

/**
 * A session that exists but has no messages yet.
 *
 * The one screen where the product gets to say what it is before it asks for anything, so it
 * carries the mark, the promise and three ways in — and nothing else. Everything below the
 * composer is a way to start talking; there is no navigation here on purpose.
 *
 * The composer is wrapped rather than skinned: this card owns the border and the strip, and
 * the composer is passed `bare` so there is one ring, not two.
 *
 * Reads `useViewAs()` itself, same reasoning as `ChatComposer`: the one call site
 * (`ChatSessionView`) lives under the dashboard layout's `ViewAsProvider`, and reading it here
 * means the opener buttons below — which call `onPick` straight into `send()`, bypassing the
 * composer entirely — cannot be left ungated by a call site forgetting to pass `viewing`.
 */

/** Openers phrased as a founder would actually say them, not as feature prompts. */
export const OPENERS = [
  {
    label: "I have an idea but no customers yet",
    prompt:
      "I have an idea for a business but no customers yet, and I am not sure whether I should be building software at all.",
  },
  {
    label: "I run it manually and it is breaking",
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
  const { viewing } = useViewAs();

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 py-10">
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6">
        {/* The mark. Decorative — the screen reads identically without it. */}
        <div
          aria-hidden
          className="nexus-orb grid size-18 shrink-0 place-items-center"
        >
          <SparklesIcon className="size-6 text-white drop-shadow" />
        </div>

        <div className="text-center">
          {/* Two lines, the second in the accent: the first says what you have, the second
              what happens next. One long sentence in a single weight read as a subtitle. */}
          <h2 className="font-heading text-[28px] leading-tight font-semibold tracking-tight text-balance">
            <span className="block">Got an idea in mind?</span>
            <span className="block text-primary">Let&apos;s decide what to build.</span>
          </h2>
          <p className="mx-auto mt-3 max-w-md text-[14px] leading-relaxed text-muted-foreground text-pretty">
            Tell me about the business in your own words — not what you want to
            build. I&apos;ll ask what a CTO would, then write the plan.
          </p>
        </div>

        {/* The composer card: strip on top, composer below, one border around both. */}
        <div className="nexus-animated-border vc-card w-full overflow-hidden rounded-2xl border border-border/70 bg-card/80 backdrop-blur">
          <div className="flex items-center gap-2 border-b border-border/60 px-3.5 py-2.5">
            <SparklesIcon className="size-3.5 shrink-0 text-primary" />
            <span className="min-w-0 flex-1 truncate text-[12.5px] text-muted-foreground">
              One question at a time, grounded in current sources
            </span>
            <span className="shrink-0 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[9.5px] tracking-[0.12em] text-primary uppercase">
              Advisor
            </span>
          </div>
          {composer}
        </div>

        <div className="flex w-full flex-col gap-2">
          <p className="font-mono text-[10.5px] tracking-[0.16em] text-muted-foreground uppercase">
            Try one of these
          </p>
          {/* Full-width rows rather than pills. These are sentences a founder recognises
              themselves in, and a pill forces them down to two or three words — which turns
              a description of a situation into a category label. */}
          {OPENERS.map((opener) => (
            <button
              key={opener.label}
              type="button"
              disabled={disabled || viewing}
              onClick={() => onPick(opener.prompt)}
              className={cn(
                "group flex w-full items-center gap-3 rounded-xl border border-border/70 bg-card/50 px-4 py-3 text-left",
                "transition-colors hover:border-primary/30 hover:bg-card",
                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50",
              )}
            >
              <SearchIcon className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
              <span className="min-w-0 flex-1 truncate text-[13.5px] text-foreground/85 transition-colors group-hover:text-foreground">
                {opener.label}
              </span>
            </button>
          ))}
        </div>

        <p className="text-center text-[12px] text-muted-foreground/80">
          A plan usually takes four or five answers. You can change it afterwards
          by carrying on the conversation.
        </p>
      </div>
    </div>
  );
}
