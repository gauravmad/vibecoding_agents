"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRightIcon, FolderGitIcon, LayersIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { relativeAgo } from "@/lib/time";
import { routes } from "@/lib/routes";
import { projectClient } from "@/lib/chat/session-client";
import type { Page, Project } from "@/lib/chat/api";
import { ProjectProgress } from "@/components/playbook/project-progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";

/**
 * The projects list, paged.
 *
 * The server hands down the first page so the list is visible on first paint; everything past
 * that is client-fetched, because "load more" is inherently an interaction, not something a
 * server render can anticipate.
 *
 * Appended pages are deduped by id rather than trusted outright: a project that reports
 * progress between one page fetch and the next can shift position in the backend's cursor
 * ordering, and without a dedupe a fast clicker could see the same card twice.
 */
export function ProjectsList({ initial }: { initial: Page<Project> }) {
  const [items, setItems] = useState(initial.items);
  const [nextCursor, setNextCursor] = useState(initial.nextCursor);
  const [loading, setLoading] = useState(false);

  async function loadMore() {
    if (!nextCursor || loading) return;
    setLoading(true);
    const result = await projectClient.page(nextCursor);
    setLoading(false);
    if (!result.ok) return;

    setItems((prev) => {
      const seen = new Set(prev.map((p) => p.id));
      const fresh = result.data.items.filter((p) => !seen.has(p.id));
      return [...prev, ...fresh];
    });
    setNextCursor(result.data.nextCursor);
  }

  if (initial.total === 0) {
    return (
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
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {items.map((project) => (
          <li
            key={project.id}
            className={cn(
              "vc-card group rounded-2xl border border-border/70 bg-card/70 p-5",
              "transition-colors hover:border-primary/40",
            )}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <Link
                href={routes.project(project.id)}
                className="group/link inline-flex items-center gap-1 font-heading text-[15px] font-semibold tracking-tight"
              >
                {project.name}
                <ChevronRightIcon className="size-3.5 text-muted-foreground/60 transition-transform group-hover/link:translate-x-0.5" />
              </Link>
              {/*
                lastSeenAt, not createdAt. When a project was scaffolded stops being
                interesting almost immediately; whether it is still being worked on does not.
              */}
              <span className="text-[12px] text-muted-foreground">
                {project.lastSeenAt
                  ? `last active ${relativeAgo(project.lastSeenAt)}`
                  : `created ${relativeAgo(project.createdAt)}`}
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

        {loading && (
          <li className="rounded-2xl border border-border/70 bg-card/70 p-5">
            <div className="flex items-center justify-between gap-4">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-20" />
            </div>
            <div className="mt-3 flex gap-2">
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="mt-4 h-16 w-full" />
          </li>
        )}
      </ul>

      {nextCursor && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={loading}
            className="nexus-btn-glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium disabled:opacity-60"
          >
            {loading && <Spinner className="size-3.5" />}
            Load more
          </button>
        </div>
      )}
    </div>
  );
}
