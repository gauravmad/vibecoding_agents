"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRightIcon, CheckIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { TIERS } from "@/lib/guide/tiers";

/**
 * Interactive tier picker — the landing's "give your requirement, get your
 * stack" promise, live. Data mirrors vibe_coding_guide/02-choose-your-tier.md.
 */
export function TierConfigurator() {
  const [active, setActive] = React.useState(1);
  const tier = TIERS[active];

  return (
    <div className="vc-card overflow-hidden rounded-3xl border border-border bg-card">
      {/* segmented control */}
      <div className="grid grid-cols-2 border-b border-border md:grid-cols-4">
        {TIERS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActive(t.id)}
            aria-pressed={active === t.id}
            className={cn(
              "group relative flex flex-col gap-1 px-5 py-4 text-left transition-colors md:px-6 md:py-5",
              "not-last:border-r border-border max-md:nth-[-n+2]:border-b",
              active === t.id
                ? "bg-brand/[0.07]"
                : "hover:bg-foreground/3"
            )}
          >
            <span
              className={cn(
                "font-mono text-[10px] tracking-[0.22em]",
                active === t.id ? "text-brand" : "text-muted-foreground"
              )}
            >
              {t.code}
              {t.id === 1 && (
                <span className="ml-2 rounded-full border border-brand/40 px-1.5 py-px text-[9px] tracking-normal text-brand">
                  start here
                </span>
              )}
            </span>
            <span className="font-heading text-base font-semibold md:text-lg">
              {t.name}
            </span>
            <span
              className={cn(
                "absolute inset-x-0 bottom-0 h-0.5 bg-brand transition-transform duration-300",
                active === t.id ? "scale-x-100" : "scale-x-0"
              )}
            />
          </button>
        ))}
      </div>

      {/*
        The panel.

        Density was the problem here, not content: this used to stack a tagline, two pill rows,
        a third pill row, an eight-row stack table, a checklist and a command block down one
        page. Each was defensible alone and together they read as a spec sheet.

        Three moves fixed it without dropping anything a founder needs. The loose pills became
        one hairline stat strip, so the numbers scan across instead of down. The eight-row
        table became a two-column grid, which halves its height. And the whole right rail moved
        to the bottom on narrow screens rather than squeezing beside the strip.
      */}
      <div key={tier.id} className="grid gap-8 p-6 md:grid-cols-[1.25fr_1fr] md:gap-10 md:p-10">
        <div>
          <p
            className="vc-hero-in font-heading text-xl font-semibold tracking-tight md:text-2xl"
            style={{ "--vc-delay": "0ms" } as React.CSSProperties}
          >
            {tier.tagline}
          </p>
          <p
            className="vc-hero-in mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground md:text-[15px]"
            style={{ "--vc-delay": "60ms" } as React.CSSProperties}
          >
            {tier.blurb}
          </p>

          {/* One strip, three numbers, hairlines between. gap-px over a bg-border parent draws
              the rules, so there is a single line between cells rather than two borders
              meeting. */}
          <dl
            className="vc-hero-in mt-7 grid grid-cols-3 gap-px overflow-hidden rounded-2xl border border-border bg-border"
            style={{ "--vc-delay": "120ms" } as React.CSSProperties}
          >
            <div className="bg-background px-4 py-3.5">
              <dt className="font-mono text-[9px] tracking-[0.2em] text-muted-foreground">
                USERS
              </dt>
              <dd className="mt-1.5 text-[14px] font-semibold">{tier.users}</dd>
            </div>
            <div className="bg-background px-4 py-3.5">
              <dt className="font-mono text-[9px] tracking-[0.2em] text-muted-foreground">
                RUNS AT
              </dt>
              <dd className="mt-1.5 text-[14px] font-semibold">{tier.cost}</dd>
            </div>
            <div className="bg-[color-mix(in_oklch,var(--brand)_11%,var(--background))] px-4 py-3.5">
              <dt className="font-mono text-[9px] tracking-[0.2em] text-brand">
                BUILD TIME
              </dt>
              {/* The old way is the comparison, so it stays — but as the quiet half of one
                  cell rather than its own pill row competing for the same attention. */}
              <dd className="mt-1.5 text-[14px] font-semibold text-brand">
                {tier.fast}
                <span className="ml-2 text-[11.5px] font-normal text-muted-foreground line-through decoration-destructive/50">
                  {tier.usual}
                </span>
              </dd>
            </div>
          </dl>

          <div
            className="vc-hero-in mt-7"
            style={{ "--vc-delay": "170ms" } as React.CSSProperties}
          >
            <p className="font-mono text-[9.5px] tracking-[0.22em] text-muted-foreground">
              THE STACK
            </p>
            <div className="mt-3.5 grid gap-x-8 gap-y-3 sm:grid-cols-2">
              {tier.stack.map((row) => (
                <div key={row.module} className="border-t border-border pt-2.5">
                  <p className="font-mono text-[9px] tracking-[0.18em] text-muted-foreground uppercase">
                    {row.module}
                  </p>
                  <p className="mt-1 text-[13px] leading-snug font-medium">
                    {row.choice}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col">
          <div
            className="vc-hero-in rounded-2xl border border-border bg-background p-5"
            style={{ "--vc-delay": "200ms" } as React.CSSProperties}
          >
            <p className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground">
              GRADUATE WHEN
            </p>
            <ul className="mt-4 space-y-3">
              {tier.graduate.map((g) => (
                <li key={g} className="flex items-start gap-2.5 text-[13px] leading-snug">
                  <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-brand" />
                  <span className="text-foreground/85">{g}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
              Moving up is a refactor, not a rewrite — the API-layer card makes
              sure of it from day one.
            </p>
          </div>

          <div
            className="vc-ring vc-hero-in relative mt-4 overflow-hidden rounded-2xl bg-[color-mix(in_oklch,var(--brand)_10%,var(--card))] p-5"
            style={{ "--vc-delay": "260ms" } as React.CSSProperties}
          >
            <p className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground">
              SCAFFOLD IT
            </p>
            <p className="mt-3 font-mono text-[13px] break-all text-foreground">
              <span className="mr-2 text-brand">$</span>
              {tier.command}
            </p>
          </div>

          <Link
            href="/dashboard"
            className="vc-hero-in group mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-brand transition-opacity hover:opacity-80"
            style={{ "--vc-delay": "320ms" } as React.CSSProperties}
          >
            Open the playbook
            <ArrowUpRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
