"use client";

import * as React from "react";
import {
  AppWindowIcon,
  ArrowUpRightIcon,
  CheckIcon,
  KeyboardIcon,
  TerminalIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { CODING_AGENTS, type AgentStep } from "@/lib/docs/agents";
import type { PerOs } from "@/lib/docs/os";
import { AGENT_LOGOS } from "@/components/docs/agent-logos";
import { CommandBlock, OsCommand } from "@/components/docs/command-block";
import { Step } from "@/components/docs/step";

/**
 * One entry of the catalogue.
 *
 * Read off the array rather than imported as `CodingAgent`, because the exported type
 * widens `id` to `string` and this needs the literal union — it is what lets `AGENT_LOGOS`
 * be indexed without a cast.
 */
type CodingAgent = (typeof CODING_AGENTS)[number];

/**
 * Pick one agent, then follow it to the end.
 *
 * Three cards and one expanded flow rather than three flows stacked down the page. The
 * reader needs exactly one of these, and showing all three at once turns a five-step setup
 * into fifteen steps of which ten are noise — which is how a page like this stops being
 * read at all.
 *
 * Selection is local state and nothing persists it. The choice is cheap to remake, is only
 * relevant for the minutes it takes to install something, and a remembered selection would
 * mean a returning reader lands on a flow they may have already finished.
 */
export function AgentPicker() {
  const [selected, setSelected] = React.useState<string>(CODING_AGENTS[0]!.id);
  const agent = CODING_AGENTS.find((a) => a.id === selected) ?? CODING_AGENTS[0]!;

  return (
    <div className="flex flex-col gap-7">
      <div
        role="radiogroup"
        aria-label="Coding agent"
        className="grid gap-3 sm:grid-cols-3"
      >
        {CODING_AGENTS.map((option) => (
          <AgentCard
            key={option.id}
            agent={option}
            selected={option.id === selected}
            onSelect={() => setSelected(option.id)}
          />
        ))}
      </div>

      <AgentFlow agent={agent} />
    </div>
  );
}

function AgentCard({
  agent,
  selected,
  onSelect,
}: {
  agent: CodingAgent;
  selected: boolean;
  onSelect: () => void;
}) {
  const Logo = AGENT_LOGOS[agent.id];
  const Surface = agent.surface === "terminal" ? TerminalIcon : AppWindowIcon;

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "group flex flex-col gap-3 rounded-xl border p-4 text-left transition-all",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        selected
          ? "border-primary/50 bg-[color-mix(in_oklab,var(--nexus-accent)_10%,transparent)] shadow-[inset_0_1px_0_0_oklch(1_0_0/0.08)]"
          : "border-border bg-card/40 hover:border-primary/25 hover:bg-card",
      )}
    >
      <div className="flex items-center gap-2.5">
        {/* The mark gets a plate of its own so three logos of quite different visual
            weight — a dense burst, a flat chevron, a fine knot — sit on one line without
            one of them looking twice the size of the others. */}
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-lg border transition-colors",
            selected
              ? "border-primary/40 bg-[color-mix(in_oklab,var(--nexus-accent)_18%,transparent)] text-primary"
              : "border-border bg-background/60 text-foreground/70 group-hover:text-foreground",
          )}
        >
          <Logo className="size-4" />
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{agent.name}</span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {agent.vendor}
          </span>
        </span>

        {selected && (
          <CheckIcon className="size-3.5 shrink-0 text-primary" strokeWidth={3} />
        )}
      </div>

      <p className="text-[12.5px] leading-relaxed text-muted-foreground">{agent.pitch}</p>

      {/* The one fact that decides this for someone who has never opened a terminal, so it
          gets to be a badge rather than a clause inside the pitch. */}
      <span
        className={cn(
          "mt-auto inline-flex w-fit items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[9.5px] tracking-[0.12em] uppercase",
          agent.surface === "app"
            ? "border-primary/30 text-primary"
            : "border-border text-muted-foreground",
        )}
      >
        <Surface className="size-2.5" />
        {agent.surface === "app" ? "No terminal needed" : "Runs in a terminal"}
      </span>
    </button>
  );
}

function AgentFlow({ agent }: { agent: CodingAgent }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-xl border border-border bg-card/40 px-4 py-3.5">
        <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
          What you need first
        </p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-foreground/85">
          {agent.account}
        </p>
      </div>

      <div className="flex flex-col">
        {agent.steps.map((step, i) => (
          <Step
            /* Keyed by agent too: without it React reuses the previous agent's step nodes,
               and a copy button left mid-"Copied" carries its tick across to a command it
               never copied. */
            key={`${agent.id}-${i}`}
            n={i + 1}
            title={step.title}
            last={i === agent.steps.length - 1}
          >
            <StepBody step={step} />
          </Step>
        ))}
      </div>

      <a
        href={agent.docs}
        target="_blank"
        rel="noreferrer noopener"
        className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-primary underline-offset-4 hover:underline"
      >
        {agent.vendor}&rsquo;s own setup docs
        <ArrowUpRightIcon className="size-3.5" />
      </a>
    </div>
  );
}

function StepBody({ step }: { step: AgentStep }) {
  return (
    <>
      {step.body && (
        <p className="max-w-prose text-[13px] leading-relaxed text-muted-foreground">
          {step.body}
        </p>
      )}

      {step.link && (
        <a
          href={step.link.href}
          target="_blank"
          rel="noreferrer noopener"
          className="nexus-btn-3d inline-flex h-10 w-fit items-center gap-2 rounded-full px-5 text-[13px] font-semibold text-white"
        >
          {step.link.label}
          <ArrowUpRightIcon className="size-3.5" />
        </a>
      )}

      {typeof step.command === "string" ? (
        <CommandBlock command={step.command} />
      ) : (
        step.command && <OsCommand command={step.command} />
      )}

      {step.shortcut && <Shortcut keys={step.shortcut} />}
      {step.note && <Note note={step.note} />}
    </>
  );
}

/** Both forms rendered, one hidden by CSS — the same trick as `OsCommand`, and for the
    same reason: Cmd on a Windows machine is not a typo the reader can spot. */
function Note({ note }: { note: PerOs<string | null> }) {
  return (
    <>
      {note.macos && <NoteLine className="os-macos">{note.macos}</NoteLine>}
      {note.windows && <NoteLine className="os-windows">{note.windows}</NoteLine>}
    </>
  );
}

function NoteLine({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  return (
    <p
      className={cn(
        "max-w-prose border-l-2 border-primary/30 pl-3 text-[12.5px] leading-relaxed text-muted-foreground",
        className,
      )}
    >
      {children}
    </p>
  );
}

function Shortcut({ keys }: { keys: PerOs<string> }) {
  return (
    <div className="flex items-center gap-2.5">
      <KeyboardIcon className="size-3.5 shrink-0 text-muted-foreground" />
      <kbd className="os-macos rounded-md border border-border bg-background px-2 py-1 font-mono text-[11.5px] text-foreground">
        {keys.macos}
      </kbd>
      <kbd className="os-windows rounded-md border border-border bg-background px-2 py-1 font-mono text-[11.5px] text-foreground">
        {keys.windows}
      </kbd>
    </div>
  );
}
