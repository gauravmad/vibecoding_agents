import type { Metadata } from "next";
import { CheckIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { TIERS } from "@/lib/guide/tiers";

export const metadata: Metadata = {
  title: "Choose your tier",
};

const DECISION_TREE = `Does anyone log in?
│
├─ No ──────────────────────────────────────→  TIER 0   Validate
│
└─ Yes — are you charging money today?
   │
   ├─ No ───────────────────────────────────→  TIER 1   MVP
   │
   └─ Yes — how many kinds of user?
      │
      ├─ 1–2 kinds, simple ownership ───────→  TIER 2   SaaS
      │
      └─ 3+ kinds, or scoped permissions ───→  TIER 3   Platform`;

export default function TiersPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div>
        <p className="font-mono text-[10.5px] tracking-[0.24em] text-brand-strong dark:text-brand">
          STEP 02
        </p>
        <h1 className="mt-2 font-heading text-2xl font-semibold tracking-tight md:text-3xl">
          Choose your tier
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
          The rule: build one tier below where your ego says. You can always
          move up — you cannot get back the six weeks you spent building
          infrastructure for users who never arrived.
        </p>
      </div>

      <Card>
        <CardHeader>
          <p className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground">
            THE 30-SECOND DECISION TREE
          </p>
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-lg border bg-muted/40 p-4 font-mono text-[11.5px] leading-relaxed text-foreground/85">
            {DECISION_TREE}
          </pre>
        </CardContent>
      </Card>

      {TIERS.map((tier) => (
        <Card key={tier.id} id={`tier-${tier.id}`} className="scroll-mt-20">
          <CardHeader>
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-[10.5px] tracking-[0.22em] text-brand-strong dark:text-brand">
                {tier.code}
              </span>
              <span className="font-heading text-lg font-semibold tracking-tight">
                {tier.name}
              </span>
              {tier.id === 1 && (
                <Badge className="h-4.5 px-1.5 font-mono text-[9px] tracking-[0.14em]">
                  START HERE
                </Badge>
              )}
              <span className="ml-auto hidden gap-2 sm:flex">
                {[tier.users, tier.time, tier.cost].map((meta) => (
                  <Badge
                    key={meta}
                    variant="outline"
                    className="font-mono text-[9.5px] text-muted-foreground"
                  >
                    {meta}
                  </Badge>
                ))}
              </span>
            </div>
            <p className="font-heading text-[15px] font-medium">{tier.tagline}</p>
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              {tier.blurb}
            </p>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <ul className="divide-y rounded-lg border px-4">
              {tier.stack.map((row) => (
                <li
                  key={row.module}
                  className="flex items-baseline justify-between gap-6 py-2"
                >
                  <span className="shrink-0 font-mono text-[10.5px] tracking-[0.14em] text-muted-foreground uppercase">
                    {row.module}
                  </span>
                  <span className="text-right text-[13px] font-medium">
                    {row.choice}
                  </span>
                </li>
              ))}
            </ul>

            <div className="rounded-lg border border-brand-strong/20 bg-brand/6 p-4">
              <p className="font-mono text-[9.5px] tracking-[0.22em] text-muted-foreground">
                GRADUATE WHEN
              </p>
              <ul className="mt-2.5 space-y-2">
                {tier.graduate.map((g) => (
                  <li key={g} className="flex items-start gap-2.5 text-[13px] leading-snug">
                    <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-brand-strong dark:text-brand" />
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="font-mono text-[12px] text-muted-foreground">
              <span className="mr-1.5 text-brand-strong dark:text-brand">$</span>
              {tier.command}
            </p>
          </CardContent>
        </Card>
      ))}

      <Card size="sm">
        <CardContent>
          <p className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground">
            THREE RULES FOR MOVING BETWEEN TIERS
          </p>
          <ol className="mt-3 space-y-2 text-[13px] leading-relaxed text-foreground/85">
            <li>
              <strong className="font-medium">1. Move when a checkbox forces you</strong> — the
              graduation lists are the trigger. "It feels small" is not.
            </li>
            <li>
              <strong className="font-medium">2. Moving up is a refactor, not a rewrite</strong> — if
              you followed the API-layer card from day one, it's days, not months.
            </li>
            <li>
              <strong className="font-medium">3. You can be split-tier</strong> — a Tier 2 backend
              with a Tier 1 admin panel is completely reasonable.
            </li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
