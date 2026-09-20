import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRightIcon,
  CpuIcon,
  FolderTreeIcon,
  SparklesIcon,
} from "lucide-react";

import { routes } from "@/lib/routes";
import { byCategory, displayName } from "@/lib/docs/catalogue";
import type { InstallStep } from "@/lib/docs/steps";
import { ScrollablePage } from "@/components/playbook/scrollable-page";

export const metadata: Metadata = {
  title: "Documentation",
};

/** The installation guide's three tabs, surfaced as their own cards. */
const GETTING_STARTED: readonly {
  step: InstallStep;
  icon: typeof CpuIcon;
  title: string;
  blurb: string;
}[] = [
  {
    step: "machine",
    icon: CpuIcon,
    title: "Your machine",
    blurb: "Node, git and an identity to sign your work with. Once per computer.",
  },
  {
    step: "agent",
    icon: SparklesIcon,
    title: "Your AI",
    blurb:
      "Install Claude Code, Cursor or Codex, and get it open in the right folder.",
  },
  {
    step: "project",
    icon: FolderTreeIcon,
    title: "Your project",
    blurb:
      "The command that turns a plan into a codebase, and what to do when it stops.",
  },
] as const;

/**
 * The documentation index.
 *
 * Every module, grouped by what it is for. Generated from the kit manifests and the guides'
 * own headers, so this page cannot describe a module differently from the guide the CLI
 * installs.
 */
export default function DocsPage() {
  const groups = byCategory();

  return (
    <ScrollablePage>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            Documentation
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            How to set your machine up, and how each part of a product gets
            built.
          </p>
        </div>

        {/* Three cards into one guide, not three guides.
            A founder does these on different days — machine once ever, agent once, project
            per idea — and landing on the tab they need beats landing on the top of a page
            that starts with something they did last week. */}
        <section className="flex flex-col gap-3">
          <h2 className="font-mono text-[10.5px] tracking-[0.14em] text-muted-foreground uppercase">
            Getting set up
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {GETTING_STARTED.map(({ step, icon: Icon, title, blurb }, i) => (
              <Link
                key={step}
                href={routes.docsInstallStep(step)}
                className="group flex flex-col rounded-xl border bg-card/40 px-4 py-3.5 transition-colors hover:border-primary/30 hover:bg-card"
              >
                <span className="flex items-center gap-2">
                  <Icon className="size-3.5 shrink-0 text-primary" />
                  <span className="text-sm font-medium">
                    <span className="mr-1.5 font-mono text-[11px] text-muted-foreground">
                      {i + 1}
                    </span>
                    {title}
                  </span>
                </span>
                <span className="mt-1.5 flex-1 text-[13px] leading-relaxed text-muted-foreground">
                  {blurb}
                </span>
                <ArrowRightIcon className="mt-3 size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </section>

        {groups.map(({ category, modules }) => (
          <section key={category} className="flex flex-col gap-3">
            <h2 className="font-mono text-[10.5px] tracking-[0.14em] text-muted-foreground uppercase">
              {category}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {modules.map((module) => (
                <Link
                  key={module.id}
                  href={`${routes.docs}/${module.name}`}
                  className="group flex flex-col rounded-xl border bg-card/40 px-4 py-3.5 transition-colors hover:border-primary/30 hover:bg-card"
                >
                  <span className="text-sm font-medium capitalize">
                    {module.name}
                  </span>
                  <span className="mt-1 line-clamp-2 text-[13px] text-muted-foreground">
                    {module.variants[0]?.approach ?? ""}
                  </span>
                  <span className="mt-2 font-mono text-[10.5px] text-muted-foreground/70">
                    {module.variants.length === 1
                      ? "1 approach"
                      : `${module.variants.length} approaches`}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </ScrollablePage>
  );
}
