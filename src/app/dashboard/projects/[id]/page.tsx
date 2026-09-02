import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getProject } from "@/lib/chat/api";
import { ApiError } from "@/lib/auth/api";
import { ScrollablePage } from "@/components/playbook/scrollable-page";
import { ProjectDetail } from "@/components/playbook/project-detail";

export const metadata: Metadata = {
  title: "Project",
};

/**
 * One installed project.
 *
 * The API returns 404 for someone else's project as well as a missing one, so this covers both
 * without leaking which it was — same pattern as the session page.
 *
 * Dynamic for the same reason the projects list is: progress arrives from a CLI on someone's
 * laptop at times this server cannot predict.
 */
export const dynamic = "force-dynamic";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  try {
    const project = await getProject(id);
    return (
      <ScrollablePage>
        <ProjectDetail project={project} />
      </ScrollablePage>
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}
