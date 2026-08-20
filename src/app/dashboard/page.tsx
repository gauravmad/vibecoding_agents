import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, LayersIcon, MessageCircleIcon, FileTextIcon, SparklesIcon } from "lucide-react";

import { auth } from "@/auth";
import { getStats, listSessions } from "@/lib/chat/api";
import { ScrollablePage } from "@/components/playbook/scrollable-page";
import { SessionList } from "@/components/chat/session-list";
import { NewSessionButton } from "@/components/chat/new-session-button";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Dashboard",
};

/** The three rules the playbook is built on. Short enough to actually be read. */
const RULES = [
  "Build one tier below where your ego says.",
  "Prove it manually before you build it.",
  "Ship the core outcome. Everything else is version two.",
];

export default async function DashboardPage() {
  const session = await auth();
  const firstName = (session?.user?.name ?? "").trim().split(/\s+/)[0] || "founder";

  // Both in parallel — the tiles and the recent list are independent reads and there is no
  // reason for the page to wait for one before starting the other.
  const [stats, sessions] = await Promise.all([
    getStats().catch(() => null),
    listSessions(5).catch(() => []),
  ]);

  const tiles = [
    { label: "Sessions", value: stats?.sessions ?? 0, icon: MessageCircleIcon },
    { label: "Plans ready", value: stats?.plansReady ?? 0, icon: FileTextIcon },
    { label: "Messages", value: stats?.messages ?? 0, icon: SparklesIcon },
    {
      label: "Current tier",
      value: stats?.currentTier ? `Tier ${stats.currentTier}` : "—",
      hint: stats?.currentStack ?? "not decided yet",
      icon: LayersIcon,
    },
  ];

  return (
    <ScrollablePage>
      <div className="flex flex-col gap-6">
        {/* welcome + primary action */}
        <Card className="border-brand-strong/25 bg-brand/6">
          <CardContent className="flex flex-wrap items-center justify-between gap-5 py-1">
            <div className="min-w-0">
              <p className="font-mono text-[10.5px] tracking-[0.24em] text-brand-strong dark:text-brand">
                WELCOME BACK
              </p>
              <h1 className="mt-2 font-heading text-2xl font-semibold tracking-tight md:text-3xl">
                Hello, {firstName}
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
                Start a session and talk through the business. We&apos;ll work out what to build,
                what to cut, and which tier to build it on — before you write a line of code.
              </p>
            </div>
            <NewSessionButton size="lg" />
          </CardContent>
        </Card>

        {/* the numbers */}
        <div className="grid grid-cols-2 gap-4 @3xl/main:grid-cols-4">
          {tiles.map((tile) => (
            <Card key={tile.label}>
              <CardContent className="py-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9.5px] tracking-[0.18em] text-muted-foreground">
                    {tile.label.toUpperCase()}
                  </span>
                  <tile.icon className="size-3.5 shrink-0 text-muted-foreground/70" />
                </div>
                <p className="mt-2 font-heading text-2xl font-semibold tracking-tight tabular-nums">
                  {tile.value}
                </p>
                {tile.hint && (
                  <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">{tile.hint}</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-5 @4xl/main:grid-cols-[1.6fr_1fr]">
          {/* recent sessions */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-sm font-semibold tracking-tight">Recent sessions</h2>
              {sessions.length > 0 && (
                <Link
                  href="/dashboard/chat"
                  className="group inline-flex items-center gap-1 text-[13px] font-medium text-brand-strong transition-opacity hover:opacity-75 dark:text-brand"
                >
                  See all
                  <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              )}
            </div>
            <SessionList sessions={sessions} />
          </div>

          {/* right rail */}
          <div className="flex flex-col gap-5">
            <Card>
              <CardContent className="py-1">
                <h2 className="font-heading text-sm font-semibold tracking-tight">
                  How this works
                </h2>
                <ol className="mt-3 space-y-2.5">
                  {[
                    "Talk through the business — what it is, who it's for.",
                    "Dump every feature you imagine. We cut it to a P0.",
                    "Get a tier, a stack, and a plan you can install.",
                  ].map((step, i) => (
                    <li key={step} className="flex items-start gap-2.5 text-[13px] leading-snug">
                      <span className="font-mono text-[10.5px] text-brand-strong dark:text-brand">
                        0{i + 1}
                      </span>
                      <span className="text-foreground/85">{step}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="py-1">
                <h2 className="font-heading text-sm font-semibold tracking-tight">
                  The three rules
                </h2>
                <ul className="mt-3 space-y-2.5">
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

            {stats?.currentTier && (
              <Card>
                <CardContent className="py-1">
                  <h2 className="font-heading text-sm font-semibold tracking-tight">
                    Install your kit
                  </h2>
                  <p className="mt-1 text-[12.5px] text-muted-foreground">
                    Once a plan is ready, this is the one command that scaffolds it.
                  </p>
                  <div className="mt-3 overflow-x-auto rounded-lg border bg-muted/40 px-3.5 py-2.5 font-mono text-[12.5px]">
                    <span className="mr-1.5 text-brand-strong dark:text-brand">$</span>
                    npx mesa-ai-cto --tier{stats.currentTier}
                  </div>
                </CardContent>
              </Card>
            )}

            <Link
              href="/dashboard/chat"
              className={cn(buttonVariants({ variant: "outline" }), "w-full")}
            >
              <MessageCircleIcon data-icon="inline-start" />
              All sessions
            </Link>
          </div>
        </div>
      </div>
    </ScrollablePage>
  );
}
