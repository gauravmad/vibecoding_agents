import Link from "next/link";
import { ArrowUpRightIcon, MessageCircleIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { ChatSession } from "@/lib/chat/api";

/**
 * The list of sessions — used on the dashboard and on the session index.
 *
 * A server component: it renders links and static text, so shipping it to the browser would
 * buy nothing.
 *
 * Each row carries its own progress as a hairline along the bottom edge rather than a bar in
 * the layout. A founder scanning six sessions wants to know which one is furthest along, and a
 * lit edge answers that peripherally, without six progress bars competing for attention.
 */

const STAGE_LABELS: Record<string, string> = {
  BUSINESS: "Understanding the business",
  PRODUCT: "Scoping the build",
  TECH: "Choosing the stack",
  COMPLETE: "Ready for a plan",
};

/** "3 hours ago" beats a timestamp for something the user did themselves. */
function relativeTime(iso: string | null): string {
  if (!iso) return "not started";
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  for (const [unit, secondsPer] of units) {
    if (seconds >= secondsPer) return format.format(-Math.floor(seconds / secondsPer), unit);
  }
  return "just now";
}

export function SessionList({ sessions }: { sessions: ChatSession[] }) {
  if (sessions.length === 0) {
    return (
      <div className="vc-card flex flex-col items-center rounded-2xl border border-dashed border-border/70 px-6 py-12 text-center">
        <span className="grid size-11 place-items-center rounded-full border border-primary/25 bg-[color-mix(in_oklab,var(--nexus-accent)_8%,transparent)]">
          <MessageCircleIcon className="size-5 text-primary" />
        </span>
        <p className="mt-4 font-heading text-[15px] font-semibold tracking-tight">
          No sessions yet
        </p>
        <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-muted-foreground">
          Start one and talk through the business. About ten minutes to reach a plan.
        </p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-2.5">
      {sessions.map((session) => {
        const ready = session.stage === "COMPLETE";
        return (
          <li key={session.id}>
            <Link
              href={`/dashboard/chat/${session.id}`}
              className={cn(
                "vc-card group relative block overflow-hidden rounded-2xl border border-border/70 bg-card/70 px-4 py-3.5",
                "transition-colors hover:border-primary/40 hover:bg-[color-mix(in_oklab,var(--nexus-accent)_6%,var(--card))]",
                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0 flex-1 truncate font-heading text-[14.5px] font-medium tracking-tight">
                  {session.title}
                </span>

                <span className="flex shrink-0 items-center gap-2">
                  {session.tier !== null && (
                    <span className="rounded-full border border-primary/35 bg-[color-mix(in_oklab,var(--nexus-accent)_12%,transparent)] px-2 py-0.5 font-mono text-[9px] tracking-[0.14em] text-primary">
                      TIER {session.tier}
                    </span>
                  )}
                  <ArrowUpRightIcon className="size-3.5 text-muted-foreground/60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px]">
                <span className={cn(ready ? "text-primary" : "text-muted-foreground")}>
                  {STAGE_LABELS[session.stage] ?? session.stage}
                </span>
                <span className="text-border">·</span>
                <span className="text-muted-foreground/70">
                  {session.messageCount} message{session.messageCount === 1 ? "" : "s"}
                </span>
                <span className="ml-auto font-mono text-[10.5px] text-muted-foreground/60">
                  {relativeTime(session.lastMessageAt ?? session.createdAt)}
                </span>
              </div>

              {/* Progress as a lit bottom edge — peripheral, and it costs no layout. */}
              <span
                aria-hidden
                className="absolute inset-x-0 bottom-0 h-px bg-primary/60 transition-[width] duration-500"
                style={{ width: `${session.progress}%` }}
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
