import type { Metadata } from "next";
import Link from "next/link";
import { FolderGitIcon } from "lucide-react";

import { routes } from "@/lib/routes";
import { ScrollablePage } from "@/components/playbook/scrollable-page";

export const metadata: Metadata = {
  title: "Projects",
};

/**
 * Installed projects.
 *
 * Empty for now by construction, not by accident: a `Project` row is created when an install
 * token is first consumed, and neither the token endpoint nor the CLI's `init` exists yet.
 * The page ships ahead of them so the surface is real and the navigation does not lead
 * somewhere that 404s — and so the empty state can say what will fill it.
 */
export default function ProjectsPage() {
  return (
    <ScrollablePage>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Projects</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            A session is a conversation. A project is the thing running on your machine — and
            later, on the internet.
          </p>
        </div>

        <div className="flex flex-col items-start gap-4 rounded-xl border border-dashed bg-card/20 px-6 py-10">
          <FolderGitIcon className="size-5 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium">Nothing installed yet</p>
            <p className="mt-1 max-w-prose text-sm text-muted-foreground">
              When a plan is ready, its install command scaffolds a real codebase on your
              machine. That is the point at which it appears here, and where its progress
              starts being tracked.
            </p>
          </div>
          <Link
            href={routes.plan}
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Go to MVP Plan
          </Link>
        </div>
      </div>
    </ScrollablePage>
  );
}
