"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowUpIcon, BrainIcon, GlobeIcon, PlusIcon, TelescopeIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { IDEA, PLAN, RESEARCH, THOUGHTS } from "@/lib/guide/landing-story";
import { AgentActivity, type AgentActivityItem } from "@/components/agents/agent-activity";
import { ThinkingShimmer } from "@/components/agents/loading-states/thinking-shimmer";
import { ChatMark } from "@/components/chat/chat-mark";
import { LogoGlyph } from "@/components/shared/logo";
import { AppWindow } from "./app-window";
import { useTyped } from "./use-typed";

/*
 * The workspace, playing the describe → think → plan chapters (steps 0–11).
 *
 * Built from the product's own pieces — ChatMark, AgentActivity, the founder's gradient bubble —
 * so what the page shows is what signing in shows. Every block below is gated on `step`, and
 * each one animates in on mount; the transcript is bottom-anchored, so as the conversation grows
 * the older turns slide up and out of the window the way a real chat scrolls.
 */

const LAYOUT = { type: "spring", stiffness: 420, damping: 40 } as const;

export function ChatScene({ step, compact = false }: { step: number; compact?: boolean }) {
  return (
    <AppWindow
      className="lp-product h-full"
      icon={<LogoGlyph className="size-4" />}
      title={step >= 1 ? IDEA.session : "New conversation"}
      meta="AI CTO"
      bodyClassName="flex"
    >
      {!compact && <SessionRail step={step} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <Transcript step={step} />
        <Composer step={step} />
      </div>
    </AppWindow>
  );
}

function SessionRail({ step }: { step: number }) {
  return (
    <aside className="hidden w-44 shrink-0 flex-col gap-1 border-r border-border bg-background/40 p-3 xl:flex">
      <span className="mb-2 inline-flex h-8 items-center gap-2 rounded-lg border border-border px-2.5 text-[12px] text-foreground/80">
        <PlusIcon className="size-3.5" /> New plan
      </span>
      <span className="px-1.5 pt-1 pb-1 text-[11px] text-muted-foreground">Today</span>
      <span className="truncate rounded-lg bg-[color-mix(in_oklch,var(--brand)_14%,var(--card))] px-2.5 py-1.5 text-[12px] text-foreground">
        {step >= 1 ? IDEA.session : "New conversation"}
      </span>
      <span className="px-1.5 pt-3 pb-1 text-[11px] text-muted-foreground">Last week</span>
      {["Clinic booking app", "Tutor marketplace", "Resume reviewer"].map((s) => (
        <span key={s} className="truncate px-2.5 py-1.5 text-[12px] text-muted-foreground/70">
          {s}
        </span>
      ))}
    </aside>
  );
}

function Transcript({ step }: { step: number }) {
  const reduce = useReducedMotion() ?? false;
  const layout = reduce ? { duration: 0 } : LAYOUT;

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      {step < 1 && (
        <div className="absolute inset-0 grid place-items-center px-6 text-center">
          <div>
            <ChatMark className="mx-auto size-11" />
            <p className="mt-4 font-heading text-xl font-semibold tracking-tight">What are we building?</p>
            <p className="mt-1.5 text-[13px] text-muted-foreground">Describe it the way you&apos;d tell a co-founder.</p>
          </div>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-5 px-5 pt-16 pb-5 md:px-7">
        {step >= 1 && (
          <motion.div layout="position" transition={layout} className="lp-in flex justify-end">
            <UserBubble>{IDEA.ask}</UserBubble>
          </motion.div>
        )}

        {step >= 2 && (
          <motion.div layout="position" transition={layout} className="lp-in flex gap-3">
            <ChatMark thinking={step < 6} className="mt-0.5" />
            <div className="min-w-0 flex-1">
              <Reasoning step={step} />
              {step >= 6 && <StreamedReply />}
            </div>
          </motion.div>
        )}

        {step >= 7 && (
          <motion.div layout="position" transition={layout} className="lp-in flex justify-end">
            <UserBubble>{IDEA.answer}</UserBubble>
          </motion.div>
        )}

        {step >= 7 && (
          <motion.div layout="position" transition={layout} className="lp-in flex gap-3">
            <ChatMark thinking={step < 8} className="mt-0.5" />
            <div className="min-w-0 flex-1 pt-1">
              {step < 8 ? <ThinkingShimmer className="text-[14px]">Writing your plan…</ThinkingShimmer> : <PlanCard step={step} />}
            </div>
          </motion.div>
        )}
      </div>

      {/* The top edge fades rather than cuts, so turns leaving the window read as scrolling. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-linear-to-b from-card to-transparent" />
    </div>
  );
}

function UserBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="nexus-bubble-user max-w-[82%] rounded-2xl rounded-br-md px-4 py-2.5 text-[13.5px] leading-relaxed">
      {children}
    </div>
  );
}

function Reasoning({ step }: { step: number }) {
  const items: AgentActivityItem[] = [{ id: "t0", type: "text", content: THOUGHTS[0] }];
  if (step >= 3) items.push({ id: "t1", type: "text", content: THOUGHTS[1] });
  RESEARCH.forEach((r, i) => {
    // The first query runs alone at step 4; the other two run together at 5. Each one settles
    // on the step after it appears — and everything has settled by 6, when the answer starts.
    const appears = i === 0 ? 4 : 5;
    if (step < appears) return;
    const settled = step > appears;
    items.push({
      id: `q${i}`,
      type: "step",
      status: settled ? "complete" : "active",
      label: <span className="text-[13px]">{r.q}</span>,
      meta: settled ? `${r.sources} sources` : undefined,
    });
  });

  const sources = RESEARCH.reduce((n, r) => n + r.sources, 0);

  return (
    <AgentActivity
      items={items}
      contentType="mixed"
      status={step >= 6 ? "complete" : "working"}
      activeLabel={step >= 4 ? "Researching…" : "Thinking…"}
      summary={`Thought for 9s · researched ${RESEARCH.length} questions · ${sources} sources`}
      maxHeight={172}
      collapseOnComplete
      className="text-[13px]"
    />
  );
}

function StreamedReply() {
  const { text, done } = useTyped(IDEA.reply, { by: "word", every: 45 });
  return (
    <p className="mt-2 text-[14px] leading-relaxed text-foreground/90">
      {text}
      {!done && <span aria-hidden className="vc-caret" />}
    </p>
  );
}

function PlanCard({ step }: { step: number }) {
  const cut = step >= 11;
  return (
    <div className="lp-pop overflow-hidden rounded-2xl border border-brand/30 bg-[color-mix(in_oklch,var(--brand)_7%,var(--card))]">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <span className="truncate font-heading text-[14.5px] font-semibold tracking-tight">{PLAN.title}</span>
        <span className="shrink-0 font-mono text-[10.5px] text-muted-foreground">plan.md</span>
      </div>

      <div className="px-4 py-3.5">
        <div className="flex flex-wrap gap-1.5 text-[11.5px]">
          <span className="rounded-full border border-brand/40 bg-brand/15 px-2 py-0.5 font-medium text-brand">
            {PLAN.tier}
          </span>
          {cut && (
            <span className="lp-pop rounded-full border border-border px-2 py-0.5 text-muted-foreground">
              {PLAN.days} build days
            </span>
          )}
        </div>
        {/* The sizing reason until the features arrive, then it gives way to them: the card has
            to fit the window with its title still showing. */}
        {step < 9 && <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">{PLAN.why}</p>}

        {step >= 9 && (
          <Group label="Build now">
            {PLAN.now.map((f, i) => (
              <Feature key={f.feature} delay={i * 90} dot="now" {...f} />
            ))}
          </Group>
        )}

        {step >= 10 && (
          <Group label="Later">
            {PLAN.later.map((f, i) => (
              <Feature key={f.feature} delay={i * 90} dot="later" oneLine {...f} />
            ))}
          </Group>
        )}

        {step >= 10 && (
          <Group label={cut ? "Cut from version one" : "Also asked for"} inline>
            {PLAN.cut.map((name) => (
              <li
                key={name}
                className={cn(
                  "flex items-center gap-2 text-[12.5px] transition-all duration-500",
                  cut ? "text-muted-foreground/60 line-through decoration-destructive/60" : "text-foreground/85"
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "size-1.5 shrink-0 rounded-full transition-colors duration-500",
                    cut ? "bg-destructive/60" : "bg-muted-foreground"
                  )}
                />
                {name}
              </li>
            ))}
          </Group>
        )}

        {cut && (
          <div className="lp-in mt-3.5 rounded-xl border border-border bg-background/50 px-3 py-2.5" style={{ "--lp-delay": "200ms" } as React.CSSProperties}>
            <p className="text-[11px] text-muted-foreground">First milestone</p>
            <p className="mt-0.5 text-[13px] font-medium">{PLAN.milestone}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Group({ label, inline = false, children }: { label: string; inline?: boolean; children: React.ReactNode }) {
  return (
    <div className="lp-in mt-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <ul className={cn("mt-1.5 flex", inline ? "flex-wrap gap-x-5 gap-y-1" : "flex-col gap-1.5")}>{children}</ul>
    </div>
  );
}

function Feature({
  feature,
  why,
  dot,
  delay,
  oneLine = false,
}: {
  feature: string;
  why: string;
  dot: "now" | "later";
  delay: number;
  oneLine?: boolean;
}) {
  return (
    <li className="lp-in flex min-w-0 gap-2.5 text-[12.5px] leading-snug" style={{ "--lp-delay": `${delay}ms` } as React.CSSProperties}>
      <span
        aria-hidden
        className={cn(
          "mt-[0.35em] size-1.5 shrink-0 rounded-full",
          dot === "now" ? "bg-brand shadow-[0_0_8px_var(--brand)]" : "border border-muted-foreground"
        )}
      />
      <span className={cn("min-w-0", oneLine && "truncate")}>
        <span className="font-medium">{feature}.</span> <span className="text-muted-foreground">{why}</span>
      </span>
    </li>
  );
}

function Composer({ step }: { step: number }) {
  return (
    <div className="shrink-0 px-4 pb-4 md:px-6">
      <div className="vc-grad-ring rounded-2xl bg-[color-mix(in_oklch,var(--card)_85%,var(--background))] p-3">
        <div className="min-h-11 px-1 text-[13.5px] leading-relaxed">
          {step === 0 ? <TypedAsk /> : <span className="text-muted-foreground">Reply to your CTO…</span>}
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <Mode icon={BrainIcon} label="Think" on />
          <Mode icon={TelescopeIcon} label="Research" on />
          <Mode icon={GlobeIcon} label="Search" />
          <span
            className={cn(
              "ml-auto grid size-8 place-items-center rounded-full transition-colors",
              step === 0 ? "bg-brand text-white" : "bg-secondary text-muted-foreground"
            )}
          >
            <ArrowUpIcon className="size-4" />
          </span>
        </div>
      </div>
    </div>
  );
}

function TypedAsk() {
  const { text, done } = useTyped(IDEA.ask, { every: 18 });
  return (
    <span>
      {text}
      {!done && <span aria-hidden className="vc-caret" />}
    </span>
  );
}

function Mode({ icon: Icon, label, on = false }: { icon: typeof BrainIcon; label: string; on?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-medium",
        on ? "bg-brand/12 text-brand ring-1 ring-brand/30" : "text-muted-foreground ring-1 ring-border"
      )}
    >
      <Icon className="size-3.5" />
      {label}
    </span>
  );
}
