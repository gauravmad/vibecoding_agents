"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  CpuIcon,
  FolderTreeIcon,
  SparklesIcon,
} from "lucide-react";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";

import { cn } from "@/lib/utils";
import { routes } from "@/lib/routes";
import { GIT_IDENTITY, PREREQUISITES, type Prerequisite } from "@/lib/docs/prerequisites";
import { type InstallStep, isInstallStep } from "@/lib/docs/steps";
import { CommandBlock, OsCommand } from "@/components/docs/command-block";
import { AgentPicker } from "@/components/docs/agent-picker";
import { OsSwitch } from "@/components/docs/os-switch";
import { Step, TabIntro } from "@/components/docs/step";

/**
 * The installation guide.
 *
 * Three tabs, in the order the work happens: get the machine ready, get an AI ready, get
 * the project. The middle one is new, and it is the reason this page was rebuilt — the
 * Build this panel hands a founder a prompt and a Copy button, and until now the product
 * said nothing at all about where that prompt was supposed to go.
 *
 * Tabs rather than one long page: these are three separate sittings, often on different
 * days, and a reader coming back to install a second project should not scroll past the
 * Node.js instructions they followed last week to reach the command they came for.
 *
 * The tab lives in the URL so the Build this panel can link straight into the middle one.
 */

const TABS = [
  {
    value: "machine",
    icon: CpuIcon,
    label: "Your machine",
    hint: "Node, git, 5 min",
  },
  {
    value: "agent",
    icon: SparklesIcon,
    label: "Your AI",
    hint: "Pick one, 5 min",
  },
  {
    value: "project",
    icon: FolderTreeIcon,
    label: "Your project",
    hint: "One command",
  },
] as const;

export function InstallGuide({ defaultStep }: { defaultStep: InstallStep }) {
  /*
   * `history.replaceState`, not `router.replace`.
   *
   * The tab is presentation. Pushing it through the router re-renders a server component
   * and re-runs the layout's `auth()` call to change which of three already-rendered
   * panels is visible — a round trip for a CSS-level change. replaceState updates the
   * address bar so the link is copyable, and nothing else.
   */
  function remember(value: string) {
    if (!isInstallStep(value)) return;
    const url = new URL(window.location.href);
    url.searchParams.set("step", value);
    window.history.replaceState(null, "", url);
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <p className="font-mono text-[10.5px] tracking-[0.24em] text-muted-foreground uppercase">
            Documentation
          </p>
          <h1 className="mt-2 font-heading text-2xl font-semibold tracking-tight">
            From nothing to a running app
          </h1>
          <p className="mt-2 max-w-prose text-sm text-muted-foreground">
            You do not need to know how to code. You do need four pieces of free
            software and about fifteen minutes, once — after that, every project
            you build starts at the last tab.
          </p>
        </div>

        {/* Page-level, not per-command: one choice that changes every instruction
            underneath it, made once, at the top, before anything is read. */}
        <OsSwitch className="shrink-0" />
      </header>

      <TabsPrimitive.Root
        defaultValue={defaultStep}
        onValueChange={(value) => remember(String(value))}
        className="flex flex-col gap-8"
      >
        <TabsPrimitive.List className="relative isolate grid grid-cols-3 gap-1 rounded-2xl border border-border bg-background/70 p-1.5">
          <TabsPrimitive.Indicator
            /* Server-rendered in position, so it does not fly in from the left on
               first paint. */
            renderBeforeHydration
            className={cn(
              "absolute top-1.5 bottom-1.5 left-0 -z-10 rounded-xl",
              "bg-linear-to-b from-[color-mix(in_oklab,var(--primary)_88%,white)] to-[color-mix(in_oklab,var(--primary)_88%,black)]",
              "shadow-[0_1px_2px_0_oklch(0_0_0/0.35),inset_0_1px_0_0_oklch(1_0_0/0.18)]",
              "w-(--active-tab-width) translate-x-(--active-tab-left)",
              "transition-[translate,width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
              "motion-reduce:transition-none",
            )}
          />

          {TABS.map(({ value, icon: Icon, label, hint }, i) => (
            <TabsPrimitive.Tab
              key={value}
              value={value}
              className={cn(
                "relative z-10 flex flex-col items-center gap-0.5 rounded-xl px-2 py-2.5 sm:px-4",
                /* foreground/60, not `text-muted-foreground`. Three tabs are three live
                   choices; at muted-foreground the two you are not on read as disabled,
                   which is the opposite of what a tab bar is for. */
                "text-foreground/60 transition-colors hover:text-foreground",
                /* `data-active`, not `data-selected` — Base UI exposes the flag as
                   `active`, and a `selected` selector silently matches nothing. */
                "data-active:text-white data-active:[text-shadow:0_1px_1px_oklch(0_0_0/0.22)]",
                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              )}
            >
              <span className="flex items-center gap-1.5">
                <Icon className="size-3.5 shrink-0" />
                <span className="text-[12.5px] font-semibold whitespace-nowrap">
                  <span className="mr-1 font-mono opacity-75">{i + 1}</span>
                  {label}
                </span>
              </span>
              {/* Hidden on phones: three columns of two lines at that width wraps into
                  a tab bar taller than the content it labels. */}
              <span className="hidden text-[10.5px] opacity-80 sm:block">{hint}</span>
            </TabsPrimitive.Tab>
          ))}
        </TabsPrimitive.List>

        <TabsPrimitive.Panel value="machine" className="outline-none">
          <MachinePanel />
        </TabsPrimitive.Panel>

        <TabsPrimitive.Panel value="agent" className="outline-none">
          <AgentPanel />
        </TabsPrimitive.Panel>

        <TabsPrimitive.Panel value="project" className="outline-none">
          <ProjectPanel />
        </TabsPrimitive.Panel>
      </TabsPrimitive.Root>
    </div>
  );
}

/* ---------------------------------------------------------------- machine -- */

function MachinePanel() {
  return (
    <div className="flex flex-col gap-8">
      <TabIntro eyebrow="Step 1 of 3" title="Set up your machine">
        Three pieces of software, none of which you will ever open directly.
        They are what your project runs on. Do this once per computer — never
        again, for any project.
      </TabIntro>

      <div className="flex flex-col">
        <Step n={1} title="Install the three things it needs">
          <p className="max-w-prose text-[13px] leading-relaxed text-muted-foreground">
            The installer checks all three before it writes anything, so if you
            are unsure whether you already have them, skip to step 3 and let it
            tell you.
          </p>
          <div className="flex flex-col gap-3">
            {PREREQUISITES.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
        </Step>

        <Step n={2} title="Tell git who you are">
          <p className="max-w-prose text-[13px] leading-relaxed text-muted-foreground">
            Every save is signed with a name and an email. Unset, your first one
            is attributed to nobody — and correcting it later means rewriting
            history, which is far more painful than doing it now.
          </p>
          <div className="flex flex-col gap-2">
            {GIT_IDENTITY.map(({ key, template }) => (
              <CommandBlock key={key} command={template} muted />
            ))}
          </div>
          <p className="max-w-prose text-[12.5px] leading-relaxed text-muted-foreground">
            Replace the parts in quotes with your own name and email before you
            run these. They are the only commands on this page you should edit.
          </p>
        </Step>

        <Step n={3} title="Check your machine" last>
          <p className="max-w-prose text-[13px] leading-relaxed text-muted-foreground">
            This changes nothing. It looks at what you have and tells you what
            is missing, with the exact command to fix each one on your operating
            system.
          </p>
          <CommandBlock command="npx mesa-ai-cto doctor" />
          <p className="max-w-prose text-[13px] leading-relaxed text-muted-foreground">
            Anything under{" "}
            <Strong>Fix this before you start</Strong> has to be resolved.
            Anything under <Strong>Not needed yet</Strong> can wait — it is for
            deploying, which comes later.
          </p>
        </Step>
      </div>

      <NextUp
        label="Next: pick a coding agent"
        body="The thing that actually writes your code. Free tiers work for all three."
      />
    </div>
  );
}

function ToolCard({ tool }: { tool: Prerequisite }) {
  const hasCommand = tool.install.macos !== null || tool.install.windows !== null;

  return (
    <div className="rounded-xl border border-border bg-card/40 px-4 py-3.5">
      <p className="text-sm font-medium">{tool.name}</p>
      <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
        {tool.why}
      </p>

      {tool.download && (
        <a
          href={tool.download.href}
          target="_blank"
          rel="noreferrer noopener"
          className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-primary underline-offset-4 hover:underline"
        >
          {tool.download.label}
          <ArrowRightIcon className="size-3" />
        </a>
      )}

      {hasCommand && (
        <div className="mt-3 flex flex-col gap-2">
          {/* The download link above is the route that cannot fail on a missing package
              manager, so the command is framed as the alternative rather than the
              instruction — `brew` is not on a fresh Mac. */}
          <p className="font-mono text-[9.5px] tracking-[0.16em] text-muted-foreground/70 uppercase">
            Or, in a terminal
          </p>
          <OsCommand command={tool.install} />
        </div>
      )}

      <div className="mt-3 flex flex-col gap-2 border-t border-border/60 pt-3">
        <p className="font-mono text-[9.5px] tracking-[0.16em] text-muted-foreground/70 uppercase">
          Check it worked
        </p>
        <CommandBlock command={tool.verify} caption={tool.expect} />
      </div>

      <p className="mt-3 text-[12px] text-muted-foreground">
        <span className="font-mono text-[9.5px] tracking-wider uppercase">Linux</span>{" "}
        {tool.linux}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ agent -- */

function AgentPanel() {
  return (
    <div className="flex flex-col gap-8">
      <TabIntro eyebrow="Step 2 of 3" title="Set up your coding agent">
        This is the part that writes the code. You give it the prompt from your
        plan, and it does the building — you review what comes back. Pick one;
        you do not need all three, and you can change your mind later.
      </TabIntro>

      <AgentPicker />

      <NextUp
        label="Next: install your project"
        body="The command that turns your plan into a real codebase — and what to do when it stops."
      />
    </div>
  );
}

/* ---------------------------------------------------------------- project -- */

function ProjectPanel() {
  return (
    <div className="flex flex-col gap-8">
      <TabIntro eyebrow="Step 3 of 3" title="Install your project">
        One command turns your plan into a real codebase on your machine. If you
        are using a coding agent, it runs this for you — the prompt already
        contains it, and you can skip to step 3 below.
      </TabIntro>

      <div className="flex flex-col">
        <Step n={1} title="Get your command">
          <p className="max-w-prose text-[13px] leading-relaxed text-muted-foreground">
            Your plan carries its own command, complete with a token. Open the
            plan, press <Strong>Build this</Strong>, and copy it from there — it
            is specific to that project and expires after a day.
          </p>
          <CommandBlock command="npx mesa-ai-cto your-project --tier1 --token=…" muted />
          <p className="max-w-prose text-[13px] leading-relaxed text-muted-foreground">
            It checks your machine again, downloads the right codebase, writes
            your plan and its guides beside the code, and installs the
            dependencies.
          </p>
        </Step>

        <Step n={2} title="What you get">
          <pre className="overflow-x-auto rounded-xl border border-border bg-background p-4 font-mono text-[12.5px] leading-relaxed text-muted-foreground">
            {`your-project/
├── src/        the code
├── docs/       guides and checklists for what you are building
├── plan.md     what to build, and in what order
└── mesa.json`}
          </pre>
          <p className="max-w-prose text-[13px] leading-relaxed text-muted-foreground">
            A Tier 2 project is the same shape twice — a{" "}
            <Code>frontend/</Code> and a <Code>backend/</Code>, each a complete
            project with its own <Code>src/</Code> and <Code>docs/</Code>.
          </p>
        </Step>

        <Step n={3} title="Start it">
          <OsCommand
            command={{
              macos: "cd your-project && npm run dev",
              windows: "cd your-project; npm run dev",
            }}
          />
          <p className="max-w-prose text-[13px] leading-relaxed text-muted-foreground">
            Then open <Code>localhost:3000</Code> in your browser. That is the
            finish line for setup — everything after it is building the thing.
          </p>
        </Step>

        <Step n={4} title="When it goes wrong" last>
          <div className="flex flex-col gap-2.5">
            {TROUBLE.map((item) => (
              <div
                key={item.symptom}
                className="rounded-xl border border-border bg-card/40 px-4 py-3"
              >
                <p className="text-[13px] font-medium">{item.symptom}</p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
                  {item.fix}
                </p>
              </div>
            ))}
          </div>
        </Step>
      </div>

      <div className="rounded-xl border border-primary/30 bg-[color-mix(in_oklab,var(--nexus-accent)_8%,transparent)] px-5 py-4">
        <p className="text-sm font-medium">Ready?</p>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Your install command lives on the plan it belongs to.
        </p>
        <Link
          href={routes.plan}
          className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-primary underline-offset-4 hover:underline"
        >
          Go to MVP Plan
          <ArrowRightIcon className="size-3.5" />
        </Link>
      </div>
    </div>
  );
}

const TROUBLE = [
  {
    symptom: "“installed but not working”",
    fix: "The tool is on your machine and failed to run. Usually a half-finished install; reinstalling it is the fix.",
  },
  {
    symptom: "A check marked “?”",
    fix: "We could not tell, most often because a network call timed out. It is not a failure and it will not block you. Try again on a better connection.",
  },
  {
    symptom: "“This link has expired”",
    fix: "Install tokens last a day. Open your plan and press Build this again for a fresh one.",
  },
  {
    symptom: "“command not found”, right after installing something",
    fix: "A newly installed command is not on an already-open terminal's PATH. Close that window, open a new one, and try again.",
  },
  {
    symptom: "The install stopped partway",
    fix: "The files are still correct; only the dependency step failed. Run npm install inside the folder rather than starting over.",
  },
] as const;

/* ------------------------------------------------------------------ bits -- */

function Strong({ children }: { children: React.ReactNode }) {
  return <span className="font-medium text-foreground">{children}</span>;
}

function Code({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded bg-foreground/8 px-1 py-0.5 font-mono text-[11.5px] text-foreground">
      {children}
    </code>
  );
}

/**
 * The hand-off at the foot of a tab.
 *
 * Not a button that switches tab: a tab bar that the page also drives from below teaches
 * the reader that the tabs are not where they are, and the panel is scrolled far from the
 * control by this point anyway. It says what comes next and lets them choose when.
 */
function NextUp({ label, body }: { label: string; body: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-dashed border-border px-4 py-3.5">
      <ArrowRightIcon className="mt-0.5 size-3.5 shrink-0 text-primary" />
      <div>
        <p className="text-[13px] font-medium">{label}</p>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}
