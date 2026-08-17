import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRightIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  MessageCircleIcon,
  TerminalIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { CURRENT_TIER, STEPS, stepProgress } from "@/lib/guide/steps";

export const metadata: Metadata = {
  title: "Build path",
};

const RULES = [
  "Build one tier below where your ego says.",
  "Read a module card the day you need it — not before.",
  "Move up only when a graduation checkbox forces you.",
];

export default function BuildPathPage() {
  const progress = stepProgress();

  return (
    <div className="flex flex-col gap-6">
      {/* header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading text-2xl font-semibold tracking-tight">
              Your build path
            </h1>
            <Badge variant="outline" className="font-mono text-[10px] tracking-[0.16em]">
              {CURRENT_TIER.code} · {CURRENT_TIER.name.toUpperCase()}
            </Badge>
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Seven steps, top to bottom. The playbook holds your place.
          </p>
        </div>
        <div className="flex w-full max-w-55 items-center gap-3">
          <Progress value={progress.pct} className="flex-1" />
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {progress.done}/{progress.total} DONE
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 @4xl/main:grid-cols-[1.55fr_1fr]">
        {/* the stepper */}
        <Card>
          <CardContent>
            <ol>
              {STEPS.map((step, i) => (
                <li key={step.num} className="relative flex gap-4 pb-7 last:pb-0">
                  {i < STEPS.length - 1 && (
                    <span
                      className={cn(
                        "absolute top-7 left-[11px] h-[calc(100%-1.9rem)] w-px",
                        step.status === "done" ? "bg-brand-strong/40 dark:bg-brand/35" : "bg-border"
                      )}
                    />
                  )}

                  <span className="relative z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center">
                    {step.status === "done" ? (
                      <CircleCheckIcon className="size-5.5 text-brand-strong dark:text-brand" />
                    ) : step.status === "current" ? (
                      <span className="flex size-5.5 items-center justify-center rounded-full border-2 border-brand-strong dark:border-brand">
                        <span className="vc-live-dot" />
                      </span>
                    ) : (
                      <CircleDashedIcon className="size-5.5 text-muted-foreground/50" />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-mono text-[10.5px] tracking-[0.18em] text-muted-foreground">
                        STEP {step.num}
                      </span>
                      <span className="font-mono text-[9.5px] tracking-wide text-muted-foreground/70">
                        {step.time}
                      </span>
                      {step.status === "current" && (
                        <Badge className="h-4.5 px-1.5 font-mono text-[9px] tracking-[0.14em]">
                          YOU ARE HERE
                        </Badge>
                      )}
                    </div>
                    <h2
                      className={cn(
                        "mt-0.5 font-heading text-[15.5px] font-semibold tracking-tight",
                        step.status === "todo" && "text-foreground/75"
                      )}
                    >
                      {step.title}
                    </h2>
                    <p className="mt-1 max-w-lg text-[13px] leading-relaxed text-muted-foreground">
                      {step.desc}
                    </p>

                    {step.command && step.status === "current" && (
                      <div className="mt-3 flex items-center gap-2.5 rounded-lg border border-brand-strong/25 bg-brand/8 px-3.5 py-2.5">
                        <TerminalIcon className="size-3.5 shrink-0 text-brand-strong dark:text-brand" />
                        <code className="font-mono text-[12.5px]">
                          <span className="mr-1.5 text-brand-strong dark:text-brand">$</span>
                          {step.command}
                        </code>
                      </div>
                    )}

                    {step.href && (
                      <Link
                        href={step.href}
                        className="group mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-brand-strong transition-opacity hover:opacity-75 dark:text-brand"
                      >
                        Open this step
                        <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        {/* right rail */}
        <div className="flex flex-col gap-5 @4xl/main:sticky @4xl/main:top-0 @4xl/main:self-start">
          <Card>
            <CardHeader>
              <CardTitle>Resume where you left off</CardTitle>
              <CardDescription>Step 03 — scaffold the boilerplate</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="rounded-lg border bg-muted/40 px-3.5 py-2.5 font-mono text-[12.5px]">
                <span className="mr-1.5 text-brand-strong dark:text-brand">$</span>
                npx create-vibe-app --tier 1
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Installs the Tier 1 codebase, all 14 module cards, and the
                AGENTS.md brief for your coding agent.
              </p>
            </CardContent>
          </Card>

          <Card className="border-brand-strong/25 bg-brand/6">
            <CardHeader>
              <CardTitle>Not sure about something?</CardTitle>
              <CardDescription>
                Research it before you build it.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/dashboard/chat"
                className={cn(buttonVariants({ size: "default" }), "w-full")}
              >
                <MessageCircleIcon data-icon="inline-start" />
                Ask the playbook
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>The three rules</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2.5">
                {RULES.map((rule, i) => (
                  <li key={rule} className="flex items-start gap-2.5 text-[13px] leading-snug">
                    <span className="font-mono text-[10.5px] text-brand-strong dark:text-brand">
                      0{i + 1}
                    </span>
                    <span className="text-foreground/85">{rule}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
