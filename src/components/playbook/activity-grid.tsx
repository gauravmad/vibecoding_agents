"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
} from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import type { ActivityWindow, ChatActivity } from "@/lib/chat/api";

/**
 * The activity band: three cards over one time window.
 *
 * Every number here comes from `GET /chat/activity`, which returns a GAP-FILLED day series —
 * days with nothing on them arrive as zeroes. That matters more than it looks: charted from a
 * plain GROUP BY, a quiet fortnight does not render as a flat line, it renders as a shorter
 * chart with the remaining points slid together, which reads as steady activity.
 *
 * There is no tier breakdown, deliberately. Every plan the advisor can currently write is
 * tier 1, so a tier chart would be one full circle in every account.
 */

const WINDOWS: { value: ActivityWindow; label: string }[] = [
  { value: 7, label: "7d" },
  { value: 30, label: "30d" },
  { value: 90, label: "90d" },
];

/**
 * Two steps of ONE hue, not two hues.
 *
 * Plans ⊂ sessions — every plan was written in a session — so this is a nested magnitude, and
 * light-to-dark is the correct encoding for that. Two separate colours would claim they are
 * independent series, which would be a lie about the data.
 */
const seriesConfig = {
  sessions: { label: "Sessions", color: "var(--brand-400)" },
  plans: { label: "Plans written", color: "var(--brand-700)" },
  messages: { label: "Messages", color: "var(--brand-500)" },
} satisfies ChartConfig;

/** `YYYY-MM-DD` → "8 Sept", parsed by field so the browser never re-reads it in another zone. */
function dayLabel(day: string): string {
  const [, month, date] = day.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];
  return `${date} ${months[(month ?? 1) - 1]}`;
}

function Card({
  title,
  subtitle,
  children,
  action,
  className,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4 rounded-xl border bg-card p-4", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-heading text-[15px] font-semibold tracking-tight">{title}</h3>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">{subtitle}</p>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

/** A figure with its swatch — the legend, carrying the number rather than repeating the name. */
function Key({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <span className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
      <span
        aria-hidden
        className="size-2.5 shrink-0 rounded-[3px]"
        style={{ background: color }}
      />
      <span className="font-medium text-foreground tabular-nums">{value}</span>
      {label}
    </span>
  );
}

export function ActivityGrid({ initial }: { initial: ChatActivity }) {
  const [days, setDays] = React.useState<ActivityWindow>(
    (initial.days as ActivityWindow) ?? 30,
  );
  const [data, setData] = React.useState<ChatActivity>(initial);
  const [pending, setPending] = React.useState(false);

  async function pick(next: ActivityWindow) {
    if (next === days) return;
    setDays(next);
    setPending(true);
    try {
      const res = await fetch(`/api/chat/activity?days=${next}`);
      if (res.ok) setData((await res.json()) as ChatActivity);
      // A failed window change leaves the previous series on screen. The alternative is an
      // error card where a chart was, which loses information the founder already had.
    } catch {
      /* keep what is on screen */
    } finally {
      setPending(false);
    }
  }

  const standing = [
    { key: "planned", label: "Planned", value: data.standing.planned, color: "var(--brand-400)" },
    { key: "inProgress", label: "In progress", value: data.standing.inProgress, color: "var(--brand-600)" },
    { key: "archived", label: "Archived", value: data.standing.archived, color: "var(--brand-800)" },
  ];
  const standingTotal = standing.reduce((sum, s) => sum + s.value, 0);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-mono text-[11px] tracking-[0.16em] text-muted-foreground uppercase">
          Activity
        </h2>
        <div
          role="group"
          aria-label="Time window"
          className="flex items-center gap-0.5 rounded-full border bg-card p-0.5"
        >
          {WINDOWS.map((w) => (
            <button
              key={w.value}
              type="button"
              onClick={() => void pick(w.value)}
              aria-pressed={w.value === days}
              className={cn(
                "rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                w.value === days
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      <div
        className={cn(
          "grid gap-3 @3xl/dash:grid-cols-2 @6xl/dash:grid-cols-3",
          // Dimmed, never unmounted: swapping a chart for a spinner makes the row jump, and the
          // old series is still the truest thing available until the new one lands.
          pending && "opacity-60 transition-opacity",
        )}
      >
        <Card
          title="Session activity"
          subtitle="Conversations started, and the plans they produced."
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Key color="var(--brand-400)" label="Sessions" value={data.totals.sessions} />
            <Key color="var(--brand-700)" label="Plans written" value={data.totals.plans} />
          </div>
          <ChartContainer config={seriesConfig} className="h-36 w-full">
            <AreaChart data={data.points} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="fill-sessions" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--brand-400)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--brand-400)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.5} />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={28}
                tickFormatter={dayLabel}
                className="text-[10px] fill-muted-foreground"
              />
              <ChartTooltip
                content={<ChartTooltipContent labelFormatter={(v) => dayLabel(String(v))} />}
              />
              <Area
                dataKey="sessions"
                type="monotone"
                stroke="var(--brand-400)"
                strokeWidth={2}
                fill="url(#fill-sessions)"
              />
              <Area
                dataKey="plans"
                type="monotone"
                stroke="var(--brand-700)"
                strokeWidth={2}
                fill="none"
              />
            </AreaChart>
          </ChartContainer>
        </Card>

        <Card title="Messages" subtitle={`Sent and received, last ${data.days} days.`}>
          <p className="font-heading text-2xl leading-none font-semibold tabular-nums">
            {data.totals.messages}
          </p>
          <ChartContainer config={seriesConfig} className="h-36 w-full">
            <LineChart data={data.points} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.5} />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={28}
                tickFormatter={dayLabel}
                className="text-[10px] fill-muted-foreground"
              />
              <ChartTooltip
                content={<ChartTooltipContent labelFormatter={(v) => dayLabel(String(v))} />}
              />
              <Line
                dataKey="messages"
                type="monotone"
                stroke="var(--brand-500)"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ChartContainer>
        </Card>

        <Card
          title="Where sessions stand"
          subtitle="Every session you have, by what it needs next."
          className="@3xl/dash:col-span-2 @6xl/dash:col-span-1"
        >
          {standingTotal === 0 ? (
            <p className="py-8 text-center text-[13px] text-muted-foreground">
              Nothing to show yet.
            </p>
          ) : (
            <div className="flex items-center gap-4">
              <ChartContainer
                config={seriesConfig}
                className="aspect-square h-32 shrink-0"
              >
                <PieChart>
                  <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                  <Pie
                    data={standing}
                    dataKey="value"
                    nameKey="label"
                    innerRadius="62%"
                    outerRadius="100%"
                    strokeWidth={0}
                  >
                    {standing.map((s) => (
                      <Cell key={s.key} fill={s.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ChartContainer>

              <ul className="flex min-w-0 flex-1 flex-col gap-2">
                {standing.map((s) => (
                  <li key={s.key} className="flex items-center gap-2 text-[12.5px]">
                    <span
                      aria-hidden
                      className="size-2.5 shrink-0 rounded-[3px]"
                      style={{ background: s.color }}
                    />
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">
                      {s.label}
                    </span>
                    <span className="shrink-0 font-medium tabular-nums">{s.value}</span>
                    <span className="w-9 shrink-0 text-right text-muted-foreground tabular-nums">
                      {Math.round((s.value / standingTotal) * 100)}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>
    </section>
  );
}
