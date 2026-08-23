import Link from "next/link";
import {
  ArrowRightIcon,
  FolderGitIcon,
  MessageSquareIcon,
  SparklesIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { routes } from "@/lib/routes";
import { istTime } from "@/lib/time";
import type { ChatSession, ChatStats } from "@/lib/chat/api";

/**
 * The analytics home.
 *
 * Deliberately answers "what were you doing?" rather than "what are you building?" — the
 * composer moved to MVP Plan, so this page no longer has to be two things at once.
 *
 * It is only ever rendered for an account that has something to show. The empty case is
 * handled a level up, because an analytics page reporting four zeros is the worst possible
 * first screen: it tells a founder, accurately and uselessly, that they have done nothing.
 */

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border bg-card/50 px-4 py-3.5">
      <p className="font-mono text-[10.5px] tracking-[0.14em] text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-1.5 font-heading text-2xl font-semibold tabular-nums">
        {value}
      </p>
      {hint && (
        <p className="mt-0.5 text-[11.5px] text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

export function DashboardOverview({
  firstName,
  stats,
  sessions,
}: {
  firstName: string | null;
  stats: ChatStats | null;
  sessions: ChatSession[];
}) {
  const withPlan = sessions.filter((s) => s.planReady);
  const recent = sessions.slice(0, 4);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Where things stand, and what to pick up next.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Sessions" value={stats?.sessions ?? sessions.length} />
        <Stat
          label="Plans ready"
          value={stats?.plansReady ?? withPlan.length}
        />
        <Stat label="Messages" value={stats?.messages ?? 0} />
        {/*
          Projects is zero until the CLI reports an install. Shown at zero rather than hidden,
          because a founder with a plan and no project is exactly who should notice the gap —
          and hiding the tile would hide the next thing they need to do.
        */}
        <Stat label="Projects" value={0} hint="none installed yet" />
      </div>

      {recent.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-heading text-sm font-semibold tracking-tight">
              Continue
            </h2>
            <Link
              href={routes.plan}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              All sessions <ArrowRightIcon className="size-3" />
            </Link>
          </div>

          <ul className="flex flex-col gap-2">
            {recent.map((session) => (
              <li key={session.id}>
                <Link
                  href={routes.planSession(session.id)}
                  className={cn(
                    "group flex items-center gap-3 rounded-xl border bg-card/40 px-4 py-3",
                    "transition-colors hover:border-primary/30 hover:bg-card",
                  )}
                >
                  <MessageSquareIcon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium">
                      {session.title}
                    </span>
                    <span className="truncate text-[11.5px] text-muted-foreground">
                      {session.messageCount} message
                      {session.messageCount === 1 ? "" : "s"}
                      {session.lastMessageAt
                        ? ` · ${istTime(session.lastMessageAt)}`
                        : ""}
                      {session.tier !== null ? ` · Tier ${session.tier}` : ""}
                    </span>
                  </span>
                  {session.planReady && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10.5px] font-medium text-primary">
                      <SparklesIcon className="size-3" /> plan ready
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-sm font-semibold tracking-tight">
          Projects
        </h2>
        <Link
          href={routes.projects}
          className="flex items-center gap-3 rounded-xl border border-dashed bg-card/20 px-4 py-5 text-sm text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground"
        >
          <FolderGitIcon className="size-4 shrink-0" />
          <span className="flex-1">
            Nothing installed yet. A plan becomes a project when you run its
            install command.
          </span>
          <ArrowRightIcon className="size-3.5 shrink-0" />
        </Link>
      </section>
    </div>
  );
}
