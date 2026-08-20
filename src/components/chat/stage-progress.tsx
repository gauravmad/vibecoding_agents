"use client";

import { CheckIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { ChatStage } from "@/lib/chat/api";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

/**
 * Where the founder is in the conversation.
 *
 * The labels are the user-facing names for the stages — the advisor itself is forbidden from
 * mentioning them (it would break the illusion of a conversation), so this strip is the only
 * place the structure is visible. That is deliberate: a founder answering questions deserves to
 * know how much is left.
 */

const STEPS: { key: ChatStage; label: string; short: string }[] = [
  { key: "BUSINESS", label: "Understanding the business", short: "Business" },
  { key: "PRODUCT", label: "Scoping the build", short: "Scope" },
  { key: "TECH", label: "Choosing the stack", short: "Stack" },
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

  return (
    <div className="shrink-0 border-b bg-background/80 px-4 py-2.5 backdrop-blur md:px-6">
      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-x-4 gap-y-2">
        <ol className="flex min-w-0 flex-1 items-center gap-1.5">
          {STEPS.map((step, i) => {
            const done = i < current;
            const active = i === current;
            return (
              <li key={step.key} className="flex min-w-0 items-center gap-1.5">
                <span
                  className={cn(
                    "flex size-4.5 shrink-0 items-center justify-center rounded-full border text-[9px] font-semibold",
                    done && "border-brand-strong bg-brand-strong text-white dark:border-brand dark:bg-brand dark:text-background",
                    active && "border-brand-strong text-brand-strong dark:border-brand dark:text-brand",
                    !done && !active && "border-border text-muted-foreground/60",
                  )}
                >
                  {done ? <CheckIcon className="size-2.5" /> : i + 1}
                </span>
                <span
                  className={cn(
                    "truncate text-[11.5px]",
                    active ? "font-medium text-foreground" : "text-muted-foreground",
                    // The full label on wide screens, an abbreviation once space is tight.
                    "hidden sm:inline",
                  )}
                >
                  {step.label}
                </span>
                <span
                  className={cn(
                    "truncate text-[11.5px] sm:hidden",
                    active ? "font-medium text-foreground" : "text-muted-foreground",
                  )}
                >
                  {step.short}
                </span>
                {i < STEPS.length - 1 && (
                  <span
                    className={cn(
                      "mx-0.5 h-px w-3 shrink-0 md:w-6",
                      done ? "bg-brand-strong/50 dark:bg-brand/50" : "bg-border",
                    )}
                  />
                )}
              </li>
            );
          })}
        </ol>

        <div className="flex items-center gap-2.5">
          {tier !== null && (
            <Badge variant="outline" className="font-mono text-[9.5px] tracking-[0.14em]">
              TIER {tier}
              {stack ? ` · ${stack.toUpperCase()}` : ""}
            </Badge>
          )}
          <Progress value={progress} className="w-16 md:w-24" />
          <span className="font-mono text-[10.5px] text-muted-foreground tabular-nums">
            {progress}%
          </span>
        </div>
      </div>
    </div>
  );
}
