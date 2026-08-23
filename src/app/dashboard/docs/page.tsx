import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, TerminalIcon } from "lucide-react";

import { routes } from "@/lib/routes";
import { ScrollablePage } from "@/components/playbook/scrollable-page";

export const metadata: Metadata = {
  title: "Documentation",
};

/**
 * The documentation index.
 *
 * The installation guide is the only entry today. Module guides join it once the catalogue
 * is generated from `tiers/` — generated rather than hand-kept, so a summary here cannot
 * describe a module differently from the guide the CLI installs.
 */
export default function DocsPage() {
  return (
    <ScrollablePage>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            Documentation
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            How to set your machine up, and what each part of your project is
            for.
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

        <p className="text-sm text-muted-foreground">
          Module guides — auth, database, payments and the rest — arrive here
          once your plan names a tier and stack. Until then they would only
          describe a build you have not chosen yet.
        </p>
      </div>
    </ScrollablePage>
  );
}
