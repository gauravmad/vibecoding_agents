import Link from "next/link";
import {
  ArrowRightIcon,
  FolderGitIcon,
  MessageSquareIcon,
  MessagesSquareIcon,
  SparklesIcon,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { routes } from "@/lib/routes";
import { istTime } from "@/lib/time";
import type { ChatActivity, ChatSession, ChatStats } from "@/lib/chat/api";
import { ActivityGrid } from "@/components/playbook/activity-grid";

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

/**
 * A figure, with the icon carrying the accent.
 *
 * The number leads and the label sits under it, not above: the eye lands on the tile, then the
 * figure, then what it counts. Label-first made a row of four read as a form.
 *
 * The caption is the part that earns the card. "0" alone is a fact a founder can do nothing
 * with; "none installed yet" tells them whether that is a problem.
 */
function Stat({
  icon: Icon,
  label,
  value,
  caption,
}: {
  icon: LucideIcon;
  label: string;
  value: number | string;
  caption?: string;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card px-4 py-4">
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/12 text-primary">
          <Icon className="size-4.5" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="font-heading text-2xl leading-none font-semibold tabular-nums">
            {value}
          </span>
          <span className="mt-1 truncate text-[13px] text-muted-foreground">
            {label}
          </span>
        </span>
      </div>
      {caption && (
        <p className="truncate text-[11.5px] text-muted-foreground/80">
          {caption}
        </p>
      )}
    </div>
  );
}

/** An uppercase rule above a band of content — the workspace's section marker. */
function SectionLabel({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-mono text-[11px] tracking-[0.16em] text-muted-foreground uppercase">
        {children}
      </h2>
      {action}
    </div>
  );
}

export function DashboardOverview({
  firstName,
  stats,
  sessions,
  activity,
}: {
  firstName: string | null;
  stats: ChatStats | null;
  sessions: ChatSession[];
  /** Null when the activity query failed — the band is dropped, the rest of the page stands. */
  activity: ChatActivity | null;
}) {
  const withPlan = sessions.filter((s) => s.planReady);
  const recent = sessions.slice(0, 4);

  const plansReady = stats?.plansReady ?? withPlan.length;
  const sessionCount = stats?.sessions ?? sessions.length;

  return (
    <div className="@container/dash mx-auto flex w-full max-w-6xl flex-col gap-6">
      {/* Title row, with the primary action on it. A founder arriving here is either picking
          something up or starting something new, and the second had no affordance on this page
          at all — it lived only in the sidebar. */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Where things stand, and what to pick up next.
          </p>
        </div>
        <Link
          href={routes.plan}
          className="nexus-btn-3d inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-medium text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <SparklesIcon className="size-4" />
          New session
        </Link>
      </div>

      <div className="grid gap-3 @md/dash:grid-cols-2 @4xl/dash:grid-cols-4">
        <Stat
          icon={MessageSquareIcon}
          label="Sessions"
          value={sessionCount}
          caption={sessionCount === 1 ? "one idea in progress" : "ideas in progress"}
        />
        <Stat
          icon={SparklesIcon}
          label="Plans ready"
          value={plansReady}
          caption={plansReady === 0 ? "keep talking to reach one" : "ready to build from"}
        />
        <Stat
          icon={MessagesSquareIcon}
          label="Messages"
          value={stats?.messages ?? 0}
          caption="across every session"
        />
        {/*
          Projects is zero until the CLI reports an install. Shown at zero rather than hidden,
          because a founder with a plan and no project is exactly who should notice the gap —
          and hiding the tile would hide the next thing they need to do.
        */}
        <Stat
          icon={FolderGitIcon}
          label="Projects"
          value={0}
          caption="none installed yet"
        />
      </div>

      {activity && <ActivityGrid initial={activity} />}

      {recent.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionLabel
            action={
              <Link
                href={routes.plan}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                All sessions <ArrowRightIcon className="size-3" />
              </Link>
            }
          >
            Continue
          </SectionLabel>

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
        <SectionLabel>Projects</SectionLabel>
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
