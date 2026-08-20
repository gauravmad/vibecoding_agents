"use client";

import { CheckIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { ChatStage } from "@/lib/chat/api";

/**
 * Where the founder is in the conversation.
 *
 * The advisor is forbidden from naming the stages — saying "now we move to the product stage"
 * would break the illusion of a conversation — so this strip is the only place the structure is
 * visible. That makes it load-bearing rather than decorative: someone answering questions
 * deserves to see how much is left.
 *
 * Rendered as a rail of numbered nodes joined by hairlines, with the completed span of the rail
 * lit in brand. It reads as distance travelled rather than as a progress bar, which is the
 * honest metaphor — the stages are places, not percentages.
 */

const STEPS: { key: ChatStage; label: string; short: string }[] = [
  { key: "BUSINESS", label: "The business", short: "Business" },
  { key: "PRODUCT", label: "What to build", short: "Scope" },
  { key: "TECH", label: "The stack", short: "Stack" },
];

const ORDER: Record<ChatStage, number> = {
  BUSINESS: 0,
  PRODUCT: 1,
  TECH: 2,
  COMPLETE: 3,
};

export function StageProgress({
  stage,
  progress,
  tier,
  stack,
}: {
  stage: ChatStage;
  progress: number;
  tier: number | null;
  stack: string | null;
}) {
  const current = ORDER[stage];
  const done = stage === "COMPLETE";

  return (
    <div className="relative z-10 shrink-0 border-b border-border/60 bg-background/70 backdrop-blur">
      {/* A brand hairline that fills as the conversation advances — the only progress bar here,
          and it sits on the boundary rather than taking a row of its own. */}
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-px bg-primary/70 transition-[width] duration-700 ease-out"
        style={{ width: `${progress}%` }}
      />

      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 md:px-6">
        <ol className="flex min-w-0 flex-1 items-center gap-1">
          {STEPS.map((step, i) => {
            const passed = i < current;
            const active = i === current;
            return (
              <li key={step.key} className="flex min-w-0 items-center gap-1.5">
                <span
                  className={cn(
                    "grid size-5 shrink-0 place-items-center rounded-full border font-mono text-[9px] transition-colors",
                    passed && "border-primary bg-primary text-white",
                    active &&
                      "border-primary text-primary shadow-[0_0_0_3px_color-mix(in_oklab,var(--nexus-accent)_14%,transparent)]",
                    !passed && !active && "border-border text-muted-foreground/60",
                  )}
                >
                  {passed ? <CheckIcon className="size-2.5" strokeWidth={3} /> : i + 1}
                </span>

                <span
                  className={cn(
                    "truncate text-[11.5px] transition-colors",
                    active ? "font-medium text-foreground" : "text-muted-foreground",
                  )}
                >
                  <span className="hidden sm:inline">{step.label}</span>
                  <span className="sm:hidden">{step.short}</span>
                </span>

                {i < STEPS.length - 1 && (
                  <span
                    aria-hidden
                    className={cn(
                      "mx-1 h-px w-4 shrink-0 transition-colors md:w-7",
                      passed ? "bg-primary/60" : "bg-border",
                    )}
                  />
                )}
              </li>
            );
          })}
        </ol>

        <div className="flex shrink-0 items-center gap-2">
          {tier !== null && (
            <span className="rounded-full border border-primary/35 bg-[color-mix(in_oklab,var(--nexus-accent)_12%,transparent)] px-2 py-0.5 font-mono text-[9.5px] tracking-[0.14em] text-primary">
              TIER {tier}
              {stack ? ` · ${stack.toUpperCase()}` : ""}
            </span>
          )}
          <span
            className={cn(
              "font-mono text-[10.5px] tabular-nums",
              done ? "text-primary" : "text-muted-foreground",
            )}
          >
            {done ? "READY" : `${progress}%`}
          </span>
        </div>
      </div>
    </div>
  );
}
