import type { Metadata } from "next";
import Link from "next/link";
import { FolderGitIcon, LayersIcon } from "lucide-react";

import { routes } from "@/lib/routes";
import { listProjects } from "@/lib/chat/api";
import { ScrollablePage } from "@/components/playbook/scrollable-page";
import { ProjectProgress } from "@/components/playbook/project-progress";

export const metadata: Metadata = {
  title: "Projects",
};

/**
 * Installed projects, and how far each one has got.
 *
 * A row appears the first time `mesa-ai-cto` consumes an install token — not when a plan is
 * written. That distinction is the whole reason this page is separate from the plan: a plan is
 * a decision, a project is a thing running on a machine, and one plan can become several
 * projects when a founder starts over.
 *
 * Dynamic rather than cached: progress arrives from a CLI on someone's laptop at times this
 * server cannot predict, so a stale render is worse than a slower one.
 */
export const dynamic = "force-dynamic";

/** "2 hours ago", roughly. Precision past the hour is noise on a page about weeks of work. */
function ago(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export default async function ProjectsPage() {
  const projects = (await listProjects()).items;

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

        {projects.length === 0 ? (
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
        ) : (
          <ul className="flex flex-col gap-3">
            {projects.map((project) => (
              <li
                key={project.id}
                className="rounded-xl border border-border bg-card p-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h2 className="font-heading text-[15px] font-semibold tracking-tight">
                    {project.name}
                  </h2>
                  {/*
                    lastSeenAt, not createdAt. When a project was scaffolded stops being
                    interesting almost immediately; whether it is still being worked on does not.
                  */}
                  <span className="text-[12px] text-muted-foreground">
                    {project.lastSeenAt
                      ? `last active ${ago(project.lastSeenAt)}`
                      : `created ${ago(project.createdAt)}`}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-[color-mix(in_oklab,var(--nexus-accent)_12%,transparent)] px-2.5 py-0.5 font-mono text-[9.5px] tracking-[0.12em] text-primary uppercase">
                    <LayersIcon className="size-2.5" />
                    Tier {project.tier}
                  </span>
                  <span className="rounded-full border border-border px-2.5 py-0.5 font-mono text-[9.5px] tracking-[0.12em] text-muted-foreground uppercase">
                    {project.stack}
                  </span>
                </div>

                <ProjectProgress steps={project.steps} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </ScrollablePage>
  );
}
