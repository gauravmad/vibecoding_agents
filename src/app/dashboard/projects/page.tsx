import type { Metadata } from "next";

import { listProjects } from "@/lib/chat/api";
import { ApiError } from "@/lib/auth/api";
import { ScrollablePage } from "@/components/playbook/scrollable-page";
import { ProjectsList } from "@/components/playbook/projects-list";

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

export default async function ProjectsPage() {
  /**
   * Degrades rather than crashes — and rather than lying.
   *
   * A single unlucky response (a rate limit, a restarting API) should not replace this page
   * with a runtime error overlay, but it also must not render as an empty list: "Nothing
   * installed yet" is a claim a founder who has three running projects would read as data
   * loss. The failure is shown instead.
   */
  let projects: Awaited<ReturnType<typeof listProjects>> | null = null;
  let failure: string | null = null;

  try {
    projects = await listProjects();
  } catch (error) {
    failure =
      error instanceof ApiError
        ? error.message
        : "Could not load your projects. Please try again.";
  }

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

        {failure ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-[13px] text-destructive"
          >
            {failure}
          </p>
        ) : (
          projects && <ProjectsList initial={projects} />
        )}
      </div>
    </ScrollablePage>
  );
}
