import Link from "next/link";
import { MessageCircleIcon } from "lucide-react";

import type { ChatSession } from "@/lib/chat/api";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

/**
 * The list of sessions — used on the dashboard and on the session index.
 *
 * A server component: it renders links and static text, so shipping it to the browser would
 * buy nothing.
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
      <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-10 text-center">
        <MessageCircleIcon className="size-6 text-muted-foreground/60" />
        <p className="mt-3 text-sm font-medium">No sessions yet</p>
        <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-muted-foreground">
          Start one and talk through the business. It takes about ten minutes to reach a plan.
        </p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {sessions.map((session) => (
        <li key={session.id}>
          <Link
            href={`/dashboard/chat/${session.id}`}
            className="group flex flex-col gap-2 rounded-xl border bg-card px-4 py-3 transition-colors hover:border-brand-strong/40 hover:bg-brand/4"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="min-w-0 flex-1 truncate text-[14px] font-medium">
                {session.title}
              </span>
              {session.tier !== null && (
                <Badge variant="outline" className="shrink-0 font-mono text-[9px] tracking-[0.14em]">
                  TIER {session.tier}
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <Progress value={session.progress} className="h-1 w-20 shrink-0" />
              <span className="text-[11.5px] text-muted-foreground">
                {STAGE_LABELS[session.stage] ?? session.stage}
              </span>
              <span className="text-[11.5px] text-muted-foreground/70">
                · {session.messageCount} message{session.messageCount === 1 ? "" : "s"}
              </span>
              <span className="ml-auto text-[11.5px] text-muted-foreground/70">
                {relativeTime(session.lastMessageAt ?? session.createdAt)}
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
