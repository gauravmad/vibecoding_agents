"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  CheckIcon,
  CircleHelpIcon,
  CopyIcon,
  LayersIcon,
  SparklesIcon,
  TerminalIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { routes } from "@/lib/routes";
import { copyText } from "@/lib/clipboard";
import { useIsMobile } from "@/hooks/use-mobile";
import type { BuildPlan } from "@/lib/chat/api";
import { agentPrompt } from "@/lib/chat/agent-prompt";
import { installCommand } from "@/lib/chat/install-command";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";

import { ScrollArea } from "@/components/ui/scroll-area";

/**
 * The floating build action.
 *
 * Appears only once a plan exists, and stays with the founder as they scroll back through the
 * conversation — this is the one thing they leave the screen to go and use, and hunting for it
 * inside a card they have scrolled past is exactly the friction worth removing.
 *
 * There are TWO ways out of here, and they are not variations of one thing:
 *
 *   - hand the plan to whatever coding agent the founder already has open, and let it scaffold;
 *   - run the CLI yourself, in a terminal.
 *
 * Both run the same `mesa-ai-cto` command; the difference is who types it. The agent tab leads
 * because it is the one that also carries the plan, and the plan is what the scaffold does not
 * yet include. See the note in agent-prompt.ts.
 */
export function InstallFab({
  plan,
  sessionId,
  className,
}: {
  plan: BuildPlan;
  sessionId: string;
  className?: string;
}) {
  const isMobile = useIsMobile();

  /*
   * The install token, minted lazily when the sheet is opened.
   *
   * Not on mount: this component renders under every plan the founder scrolls past, and minting
   * a credential for a sheet nobody opened is a request and a token issued for nothing. Not up
   * front in the page either, for the same reason.
   *
   * `null` means "not yet" and the command falls back to the session id, which still scaffolds
   * - it just cannot fetch plan.md. A failed mint therefore degrades rather than blocks.
   */
  const [token, setToken] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    if (!open || token !== null) return;

    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(`/api/chat/${sessionId}/install-token`, { method: "POST" });
        const body = (await response.json().catch(() => null)) as { token?: string } | null;
        // The guard matters: a sheet closed mid-flight would otherwise set state on a component
        // the founder has already moved past.
        if (!cancelled && body?.token) setToken(body.token);
      } catch {
        /* Falls back to the session id, which is exactly the no-token behaviour. */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, sessionId, token]);

  const command = installCommand(plan, sessionId, token);
  const prompt = React.useMemo(
    () => agentPrompt(plan, sessionId, token),
    [plan, sessionId, token],
  );

  return (
    <div
      className={cn(
        "pointer-events-none absolute right-4 bottom-4 z-20 md:right-6",
        className,
      )}
    >
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger
          aria-label="Build this"
          className={cn(
            "nexus-btn-3d pointer-events-auto flex items-center gap-2 rounded-full text-white",
            // Icon-only on phones, labelled from sm up. The label is what makes it read as
            // opening something rather than firing an action, so it stays wherever there is room.
            "size-12 justify-center p-0 sm:size-auto sm:py-3 sm:pr-5 sm:pl-4",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          )}
        >
          <SparklesIcon className="size-4 shrink-0" />
          <span className="hidden text-[13.5px] font-semibold sm:inline">
            Build this
          </span>
        </SheetTrigger>

        {/*
          Right on desktop, bottom on phones.

          `side` is a prop, not a breakpoint, so this is a JS decision rather than a CSS one —
          the panel is portalled and positioned per side, and no media query can turn an
          inset-y-0 right rail into a bottom sheet.

          A bottom sheet on a wide screen wastes the shape of the window and covers the plan the
          founder is checking this against; a right rail on a phone leaves a strip of transcript
          down one edge too thin to read and too wide to ignore.

          `theme-nexus` is re-applied here because a portal renders into document.body, outside
          the element that defines every --nexus-* token. Without it .nexus-btn-3d has no
          gradient and the buttons render as bare text.
        */}
        <SheetContent
          side={isMobile ? "bottom" : "right"}
          className={cn(
            "theme-nexus flex flex-col gap-0 p-0",
            "data-[side=bottom]:max-h-[88svh] data-[side=right]:sm:max-w-xl",
          )}
        >
          <SheetHeader className="shrink-0 border-b border-border">
            <SheetTitle className="font-heading tracking-tight">
              Build this
            </SheetTitle>
            <SheetDescription>
              Scaffold the stack in seconds, then build only what you agreed —
              cuts included.
            </SheetDescription>
            {(plan.tier != null || plan.stack) && (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {plan.tier != null && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-[color-mix(in_oklab,var(--nexus-accent)_12%,transparent)] px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-primary uppercase">
                    <LayersIcon className="size-3" />
                    Tier {plan.tier}
                  </span>
                )}
                {plan.stack && (
                  <span className="rounded-full border border-border px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                    {plan.stack}
                  </span>
                )}
              </div>
            )}
          </SheetHeader>

          {/*
            A segmented control, built from the Base UI primitives rather than components/ui.

            The vendored Tabs was the wrong tool twice over. Its `line` variant carries
            `data-[variant=line]:rounded-none`, and a data-attribute selector outranks a plain
            `rounded-full` on specificity — so the track rendered square no matter what class was
            passed. Its default variant paints `data-active:bg-background` on the trigger, which
            put a second, instantly-appearing selection behind the sliding one. Both are fights
            about specificity in a file that must not be hand-edited, so this composes the parts
            directly and owns its own look.

            The agent tab is first and default: it is what most founders will use, and a default
            matching the common case beats alphabetical tidiness.
          */}
          <TabsPrimitive.Root
            defaultValue="agent"
            className="flex min-h-0 flex-1 flex-col"
          >
            <TabsPrimitive.List className="relative isolate mx-4 mt-4 inline-flex h-10 w-fit shrink-0 items-center self-start rounded-full border border-border bg-background/70 p-1">
              <TabsPrimitive.Indicator
                /* Rendered server-side at the right position, so it does not fly in from the
                   left edge on first paint. */
                renderBeforeHydration
                className={cn(
                  "absolute top-1 bottom-1 left-0 -z-10 rounded-full",
                  /* A solid accent fill, not a 20% tint of the card. The tint read as a
                     slightly-lighter rectangle rather than a selection — at that contrast the
                     eye has to hunt for which tab is active, which is the one job this has. */
                  "bg-linear-to-b from-[color-mix(in_oklab,var(--primary)_88%,white)] to-[color-mix(in_oklab,var(--primary)_88%,black)]",
                  "shadow-[0_1px_2px_0_oklch(0_0_0/0.35),inset_0_1px_0_0_oklch(1_0_0/0.18)]",
                  // The two variables Base UI writes onto this element as the active tab moves.
                  "w-(--active-tab-width) translate-x-(--active-tab-left)",
                  "transition-[translate,width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
                  "motion-reduce:transition-none",
                )}
              />

              {[
                { value: "agent", icon: SparklesIcon, label: "Give it to your AI" },
                { value: "cli", icon: TerminalIcon, label: "Run the CLI" },
              ].map(({ value, icon: Icon, label }) => (
                <TabsPrimitive.Tab
                  key={value}
                  value={value}
                  className={cn(
                    "relative z-10 inline-flex h-8 items-center gap-1.5 rounded-full px-4",
                    "text-[12.5px] font-medium whitespace-nowrap text-muted-foreground",
                    "transition-colors hover:text-foreground",
                    /* `data-active`, not `data-selected`. Base UI's TabsTabState exposes the
                       flag as `active`, so a `selected` selector matches nothing and the label
                       stays muted grey on top of a saturated pill. */
                    "data-active:text-white",
                    "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  )}
                >
                  <Icon className="size-3.5 shrink-0" />
                  {label}
                </TabsPrimitive.Tab>
              ))}
            </TabsPrimitive.List>

            <TabsPrimitive.Panel
              value="agent"
              className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 outline-none"
            >
              <Method
                blurb="Paste this into Claude Code, Cursor, or whichever coding agent you already use. It scaffolds the project with one command, then builds only what you agreed — including what you cut, so the agent does not quietly rebuild it."
                text={prompt}
                label="Copy prompt"
                preview={<PromptPreview prompt={prompt} command={command} />}
                footer={
                  /*
                   * The dead end this panel used to have.
                   *
                   * "Paste this into Claude Code" assumes a Claude Code, and the founders
                   * this product is for are precisely the ones who do not have one — they
                   * arrived at a Copy button with nowhere to copy to, and nothing anywhere
                   * in the product said where to get one. The guide ends exactly where this
                   * panel begins: installed, signed in, open in an empty folder.
                   */
                  <HelpLink
                    href={routes.docsInstallStep("agent")}
                    label="No coding agent yet?"
                    hint="Set one up — 5 minutes, free tiers work"
                  />
                }
              />
            </TabsPrimitive.Panel>

            <TabsPrimitive.Panel
              value="cli"
              className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 outline-none"
            >
              <Method
                blurb="Run this in your terminal, in the folder where the project should live. It scaffolds the whole stack — framework, database wiring, auth and deploy config — in about a second."
                text={command}
                label="Copy command"
                preview={
                  /* break-all, not a horizontal scroller: the session id makes this longer than
                     any phone is wide, and a command you have to scroll sideways to see the end
                     of reads as truncated — the wrong feeling for a string you are about to
                     paste into a shell. */
                  <div className="rounded-xl border border-border bg-background p-3.5">
                    <code className="block font-mono text-[12.5px] leading-relaxed break-all">
                      <span className="mr-2 text-primary">$</span>
                      {command}
                    </code>
                  </div>
                }
                footer={
                  <HelpLink
                    href={routes.docsInstall}
                    label="Never opened a terminal?"
                    hint="What to install first, for macOS and Windows"
                  />
                }
              />
            </TabsPrimitive.Panel>
          </TabsPrimitive.Root>

        </SheetContent>
      </Sheet>
    </div>
  );
}

/**
 * The agent prompt, laid out to be read.
 *
 * A prompt is not a code block, and rendering it as one — a single <pre> of undifferentiated
 * monospace — hid the only part that matters at a glance: the command. The founder scanning this
 * is checking two things, that the command looks right and that the cut list is mentioned, and
 * both were buried in an even wall of text.
 *
 * So the prose renders as prose and the command gets lifted into its own bordered row. The
 * copied string is untouched either way; this is presentation only, and `text` on <Method> is
 * still the raw prompt.
 *
 * Split on the command rather than parsed: the command is generated a few lines above by
 * `installCommand`, so an exact match is guaranteed and a parser would be inventing a problem.
 */
function PromptPreview({ prompt, command }: { prompt: string; command: string }) {
  const blocks = prompt.split(/\r?\n{2,}/);

  return (
    /*
     * ScrollArea, not overflow-y-auto. A native scrollbar inside a dark rounded panel renders
     * as a light system-coloured strip that squares off the corner it sits in; this one is
     * styled with the surface and overlays rather than reserving a gutter.
     *
     * A fixed height, not max-h: the panel keeps one shape whichever tab is open, so switching
     * tabs does not resize the sheet under the pointer.
     */
    <ScrollArea className="h-72 rounded-xl border border-border bg-background">
      <div className="flex flex-col gap-4 p-4">
        {blocks.map((block, i) => (
          <Block key={i} text={block.trim()} command={command} />
        ))}
      </div>
    </ScrollArea>
  );
}

/**
 * One blank-line-separated block of the prompt.
 *
 * Rendering each block as a single <p> was not enough once the prompt carried the plan again:
 * HTML collapses the newlines inside a block, so "WHAT THIS IS" ran into "Product: ..." and the
 * section structure vanished. The prompt is line-oriented, so this is too — a heading line, a
 * bullet line and a body line each get their own treatment.
 *
 * Presentation only. <Method> copies the raw `prompt` string, never this DOM.
 */
function Block({ text, command }: { text: string; command: string }) {
  if (text === command) {
    return (
      <div className="rounded-lg border border-primary/30 bg-[color-mix(in_oklab,var(--nexus-accent)_10%,transparent)] px-3 py-2.5">
        <code className="block font-mono text-[11.5px] leading-relaxed break-all">
          <span className="mr-2 text-primary select-none">$</span>
          {command}
        </code>
      </div>
    );
  }

  const lines = text.split(/\r?\n/);

  return (
    <div className="flex flex-col gap-1.5">
      {lines.map((line, i) => {
        // A section heading: the prompt writes these in caps on a line of their own.
        if (/^[A-Z][A-Z0-9 ,:'—-]{3,}$/.test(line)) {
          return (
            <p
              key={i}
              className="font-mono text-[10px] tracking-[0.18em] text-primary uppercase"
            >
              {line}
            </p>
          );
        }

        if (line.startsWith("- ")) {
          return (
            <p key={i} className="flex gap-2 pl-1 text-[12.5px] leading-relaxed text-foreground/85">
              <span aria-hidden className="select-none text-primary/70">
                &bull;
              </span>
              <span>{highlightFilenames(line.slice(2))}</span>
            </p>
          );
        }

        return (
          <p key={i} className="text-[12.5px] leading-relaxed text-foreground/85">
            {highlightFilenames(line)}
          </p>
        );
      })}
    </div>
  );
}

/**
 * `plan.md` is the one noun in the prose the agent is told to obey, and it reads as ordinary
 * words in a sentence. Marking it makes the instruction scannable without touching the string
 * that gets copied.
 */
function highlightFilenames(text: string): React.ReactNode[] {
  return text.split(/(plan\.md)/g).map((part, i) =>
    part === "plan.md" ? (
      <code
        key={i}
        className="rounded bg-foreground/8 px-1 py-0.5 font-mono text-[11.5px] text-foreground"
      >
        {part}
      </code>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    ),
  );
}

/**
 * A way out of here, for the founder who does not yet have one.
 *
 * Under the copy button rather than above it: someone who already has Cursor open should
 * reach the button without reading past an offer of help they do not need. Someone who
 * does not have it will not find the button sufficient, and will keep looking — which is
 * exactly where this sits.
 */
function HelpLink({
  href,
  label,
  hint,
}: {
  href: string;
  label: string;
  hint: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-xl border border-dashed border-border px-3.5 py-3 transition-colors hover:border-primary/40 hover:bg-card/60"
    >
      <CircleHelpIcon className="size-4 shrink-0 text-primary" />
      <span className="min-w-0 flex-1">
        <span className="block text-[12.5px] font-medium">{label}</span>
        <span className="mt-0.5 block text-[11.5px] text-muted-foreground">{hint}</span>
      </span>
      <ArrowRightIcon className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

/** One way out: what it is for, what you are copying, and the button that copies it. */
function Method({
  blurb,
  text,
  label,
  preview,
  footer,
}: {
  blurb: string;
  text: string;
  label: string;
  preview: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<number | null>(null);

  // A pending timer firing after unmount is a state update on a dead component.
  React.useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    await copyText(text);
    setCopied(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex flex-col gap-3.5 pt-4">
      <p className="text-[13px] leading-relaxed text-muted-foreground">
        {blurb}
      </p>

      {preview}

      <button
        type="button"
        onClick={() => void copy()}
        className="nexus-btn-3d inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-[13.5px] font-semibold text-white"
      >
        {copied ? (
          <CheckIcon className="size-4" strokeWidth={3} />
        ) : (
          <CopyIcon className="size-3.5" />
        )}
        {copied ? "Copied" : label}
      </button>

      {/* Announced rather than shown: the icon swap already carries it visually. */}
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? "Copied to the clipboard" : ""}
      </span>

      {footer}
    </div>
  );
}
