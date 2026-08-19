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

      {/* panel — keyed so rows re-run their entrance on every switch */}
      <div key={tier.id} className="grid gap-10 p-6 md:grid-cols-[1.15fr_1fr] md:p-10">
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

          <div
            className="vc-hero-in mt-6 flex flex-wrap gap-2.5"
            style={{ "--vc-delay": "120ms" } as React.CSSProperties}
          >
            {[
              ["USERS", tier.users],
              ["RUNS AT", tier.cost],
            ].map(([k, v]) => (
              <span
                key={k}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3.5 py-1.5"
              >
                <span className="font-mono text-[9px] tracking-[0.2em] text-muted-foreground">
                  {k}
                </span>
                <span className="text-[13px] font-medium">{v}</span>
              </span>
            ))}
          </div>

          <div
            className="vc-hero-in mt-3 flex flex-wrap items-center gap-2.5"
            style={{ "--vc-delay": "150ms" } as React.CSSProperties}
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3.5 py-1.5">
              <span className="font-mono text-[9px] tracking-[0.2em] text-muted-foreground">
                THE USUAL WAY
              </span>
              <span className="text-[13px] font-medium text-muted-foreground line-through decoration-destructive/50">
                {tier.usual}
              </span>
            </span>
            <span className="font-mono text-[10px] text-muted-foreground">→</span>
            <span className="inline-flex items-center gap-2 rounded-full border border-brand/45 bg-[color-mix(in_oklch,var(--brand)_14%,var(--card))] px-3.5 py-1.5 shadow-[0_0_18px_color-mix(in_oklch,var(--brand)_25%,transparent)]">
              <span className="font-mono text-[9px] tracking-[0.2em] text-brand">
                WITH THE PLAYBOOK
              </span>
              <span className="text-[13px] font-semibold text-brand">{tier.fast}</span>
            </span>
          </div>

          <ul className="mt-8 divide-y divide-border border-y border-border">
            {tier.stack.map((row, i) => (
              <li
                key={row.module}
                className="vc-hero-in flex items-baseline justify-between gap-6 py-2.5"
                style={{ "--vc-delay": `${140 + i * 45}ms` } as React.CSSProperties}
              >
                <span className="shrink-0 font-mono text-[11px] tracking-[0.16em] text-muted-foreground uppercase">
                  {row.module}
                </span>
                <span className="text-right text-[13px] font-medium md:text-sm">
                  {row.choice}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col">
          <div
            className="vc-hero-in rounded-2xl border border-border bg-background p-5"
            style={{ "--vc-delay": "180ms" } as React.CSSProperties}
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
            className="vc-hero-in mt-4 rounded-2xl border border-brand/25 bg-[color-mix(in_oklch,var(--brand)_14%,var(--card))] p-5"
            style={{ "--vc-delay": "240ms" } as React.CSSProperties}
          >
            <p className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground">
              SCAFFOLD IT
            </p>
            <p className="mt-3 font-mono text-[13px] text-foreground">
              <span className="mr-2 text-brand">$</span>
              {tier.command}
            </p>
          </div>

          <Link
            href="/dashboard"
            className="vc-hero-in group mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-brand transition-opacity hover:opacity-80"
            style={{ "--vc-delay": "300ms" } as React.CSSProperties}
          >
            Open the playbook
            <ArrowUpRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
