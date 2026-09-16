"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckIcon,
  ChevronRightIcon,
  ClockIcon,
  FileTextIcon,
  LayersIcon,
  TerminalIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { routes } from "@/lib/routes";
import type { BuildPlan } from "@/lib/chat/api";
import { installCommand } from "@/lib/chat/install-command";

/**
 * The build plan.
 *
 * This is where the structure lives, and it is why the advisor is forbidden from writing
 * markdown into the conversation: a feature breakdown typed out as prose in a chat bubble is a
 * wall of text that says the same thing twice. The conversation stays a conversation; the plan
 * is a card.
 *
 * Every field is read defensively. The plan is produced by a model against a prompt, not a
 * schema, so a missing section is a normal outcome — it renders as absent rather than as
 * "undefined".
 */

const PRIORITY = [
  {
    key: "p0" as const,
    label: "Build now",
    tag: "P0",
    hint: "The core transaction breaks without these.",
    tone: "text-primary",
    dot: "bg-primary",
  },
  {
    key: "p1" as const,
    label: "Next",
    tag: "P1",
    hint: "Once you have real users.",
    tone: "text-foreground/70",
    dot: "bg-foreground/40",
  },
  {
    key: "p2" as const,
    label: "Later",
    tag: "P2",
    hint: "Only at scale, or once demand is proven.",
    tone: "text-muted-foreground",
    dot: "bg-muted-foreground/40",
  },
];

export function PlanCard({ plan, sessionId }: { plan: BuildPlan; sessionId: string }) {
  // Built centrally so this and the floating button cannot drift — two copies of a
  // command that must be typed exactly is a support ticket waiting to happen.
  const command = installCommand(plan, sessionId);

  return (
    <div className="nexus-animated-border overflow-hidden rounded-2xl border border-border/70 bg-card/70 backdrop-blur">
      {/* header */}
      <div className="border-b border-border/60 bg-[color-mix(in_oklab,var(--nexus-accent)_7%,transparent)] px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[9.5px] tracking-[0.2em] text-primary uppercase">
              Your build plan
            </p>
            <h3 className="mt-1.5 font-heading text-[17px] font-semibold tracking-tight">
              {plan.title ?? "Build plan"}
            </h3>
            {plan.coreOutcome && (
              <p className="mt-1.5 max-w-lg text-[13px] leading-relaxed text-muted-foreground">
                {plan.coreOutcome}
              </p>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap gap-1.5">
            {plan.tier != null && <Pill icon={LayersIcon}>Tier {plan.tier}</Pill>}
            {plan.formFactor && <Pill>{plan.formFactor.replace("-", " ")}</Pill>}
            {plan.buildEstimateDays != null && (
              <Pill icon={ClockIcon}>{plan.buildEstimateDays} days</Pill>
            )}
          </div>
        </div>
      </div>

      {/*
        The honest-answer banner. When the advisor concluded they should NOT build yet, that is
        the most important thing on the card and it goes above the feature lists — burying it
        under a P0 list would invite them to build anyway.
      */}
      {plan.techNeededNow === false && plan.techNeededNowReason && (
        <div className="border-b border-amber-500/25 bg-amber-500/10 px-5 py-3">
          <p className="font-mono text-[9.5px] tracking-[0.18em] text-amber-500 uppercase">
            Do this before you build
          </p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-foreground/85">
            {plan.techNeededNowReason}
          </p>
          {plan.whatToSortFirst && plan.whatToSortFirst.length > 0 && (
            <ul className="mt-2 space-y-1">
              {plan.whatToSortFirst.map((item) => (
                <li key={item} className="flex gap-2 text-[12.5px] text-muted-foreground">
                  <span className="mt-[7px] size-1 shrink-0 rounded-full bg-amber-500/70" />
                  {item}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* the prioritisation */}
      <div className="divide-y divide-border/50">
        {PRIORITY.map((band) => {
          const items = plan[band.key];
          if (!items || items.length === 0) return null;
          return (
            <PriorityBand
              key={band.key}
              band={band}
              items={items}
              // Only the P0 list is open by default: it is the thing they act on this week.
              defaultOpen={band.key === "p0"}
            />
          );
        })}
      </div>

      {/* the install command */}
      <div className="border-t border-border/60 px-5 py-4">
        {plan.stackReason && (
          <p className="mb-3 text-[12.5px] leading-relaxed text-muted-foreground">
            {plan.stackReason}
          </p>
        )}
        <div className="flex items-center gap-2.5 overflow-x-auto rounded-lg border border-border/70 bg-background/60 px-3.5 py-2.5">
          <TerminalIcon className="size-3.5 shrink-0 text-primary" />
          <code className="font-mono text-[12px] whitespace-nowrap">
            <span className="mr-1.5 text-primary">$</span>
            {command}
          </code>
        </div>
        {/*
          The command and the document are the two ways out of this card — one to the machine,
          one to the page a founder reads, prints or hands to someone. They belong on the same
          row: the plan in full is the answer to "what exactly did it decide?", which is the
          question the summarised bands above always raise.
        */}
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-[11px] text-muted-foreground">
            {plan.stack ? `${plan.stack} · ` : ""}
            installs the codebase, the module guides this plan selected, and the brief for your
            coding agent.
          </p>
          <Link
            href={routes.planDocument(sessionId)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-sm text-[11.5px] font-medium text-primary transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <FileTextIcon className="size-3" />
            Open plan document
          </Link>
        </div>
      </div>
    </div>
  );
}

function PriorityBand({
  band,
  items,
  defaultOpen,
}: {
  band: (typeof PRIORITY)[number];
  items: { feature: string; why: string }[];
  defaultOpen: boolean;
}) {
  const [open, setOpen] = React.useState(defaultOpen);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-muted/30"
      >
        <span className={cn("font-mono text-[10px] tracking-[0.16em]", band.tone)}>{band.tag}</span>
        <span className="text-[13.5px] font-medium">{band.label}</span>
        <span className="text-[11.5px] text-muted-foreground">{items.length}</span>
        <span className="ml-auto hidden text-[11.5px] text-muted-foreground sm:block">
          {band.hint}
        </span>
        <ChevronRightIcon
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-90",
          )}
        />
      </button>

      {open && (
        <ul className="space-y-2.5 px-5 pb-4">
          {items.map((item) => (
            <li key={item.feature} className="flex gap-2.5">
              <span className={cn("mt-[7px] size-1.5 shrink-0 rounded-full", band.dot)} />
              <span className="min-w-0">
                <span className="block text-[13.5px] leading-snug font-medium">
                  {item.feature}
                </span>
                {item.why && (
                  <span className="mt-0.5 block text-[12.5px] leading-relaxed text-muted-foreground">
                    {item.why}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Pill({
  icon: Icon,
  children,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-primary/35 bg-[color-mix(in_oklab,var(--nexus-accent)_12%,transparent)] px-2 py-0.5 font-mono text-[9.5px] tracking-[0.12em] text-primary uppercase">
      {Icon && <Icon className="size-2.5" />}
      {children}
    </span>
  );
}

/** A compact confirmation for the moment the plan lands, above the full card. */
export function PlanReadyBanner() {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-primary/30 bg-[color-mix(in_oklab,var(--nexus-accent)_10%,transparent)] px-4 py-2.5">
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary">
        <CheckIcon className="size-3 text-white" strokeWidth={3} />
      </span>
      <span className="text-[13px] font-medium">Your build plan is ready.</span>
    </div>
  );
}

/**
 * The offer.
 *
 * Shown when the transcript holds enough for a plan — and the plan is NOT written until the
 * founder says so here. The advisor reads the scope back in the message above this; the button
 * is the consent to commit it, kept separate from the conversation on purpose. A spoken "shall
 * I?" would have to distinguish "yes" from "yes, but change one thing", and gets it wrong.
 *
 * `Not yet` is not decoration. Without a way to decline, an offer is an announcement, and the
 * founder is back to being told what is happening rather than deciding it.
 */
export function PlanOffer({
  onGenerate,
  onDismiss,
  busy = false,
  error,
  missing,
}: {
  onGenerate: () => void;
  onDismiss: () => void;
  busy?: boolean;
  error?: string | null;
  missing?: string[];
}) {
  return (
    <div className="rounded-xl border border-primary/30 bg-[color-mix(in_oklab,var(--nexus-accent)_8%,transparent)] px-4 py-3.5">
      <p className="text-[13px] font-medium">
        That is enough to write your build plan.
      </p>
      <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
        Check the scope above first — the plan is written from it, and you can
        keep talking if anything is off.
      </p>

      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onGenerate}
          disabled={busy}
          className="nexus-btn-3d inline-flex h-8 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold disabled:opacity-60"
        >
          {busy ? "Writing…" : "Write the plan"}
          {!busy && <ChevronRightIcon className="size-3.5" />}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          disabled={busy}
          className="inline-flex h-8 items-center rounded-full px-3 text-[12.5px] font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
        >
          Not yet
        </button>
      </div>

      {/*
        A refusal is an answer, not a crash: the backend re-reads the transcript and can decide
        it is still thin. Naming what is outstanding turns a dead end into the next question.
      */}
      {error && (
        <div className="mt-3 border-t border-primary/20 pt-3">
          <p className="text-[12.5px] text-foreground/90">{error}</p>
          {missing && missing.length > 0 && (
            <ul className="mt-1.5 list-outside list-disc space-y-1 pl-4 text-[12.5px] text-muted-foreground marker:text-primary/60">
              {missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
