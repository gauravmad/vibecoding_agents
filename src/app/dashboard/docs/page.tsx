import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, TerminalIcon } from "lucide-react";

import { routes } from "@/lib/routes";
import { byCategory, displayName } from "@/lib/docs/catalogue";
import { ScrollablePage } from "@/components/playbook/scrollable-page";

export const metadata: Metadata = {
  title: "Documentation",
};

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

        <Link
          href={routes.docsInstall}
          className="group flex items-start gap-4 rounded-xl border bg-card/40 px-5 py-4 transition-colors hover:border-primary/30 hover:bg-card"
        >
          <TerminalIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span className="flex-1">
            <span className="block text-sm font-medium">
              Installation guide
            </span>
            <span className="mt-1 block text-sm text-muted-foreground">
              What to install before you start, what the command does, and what
              to do when it goes wrong.
            </span>
          </span>
          <ArrowRightIcon className="mt-1 size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Link>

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
