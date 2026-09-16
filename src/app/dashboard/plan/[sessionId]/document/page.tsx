import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { getPlanMarkdown, getSession, listPlanRevisions } from "@/lib/chat/api";
import { ApiError } from "@/lib/auth/api";
import { routes } from "@/lib/routes";
import { ScrollablePage } from "@/components/playbook/scrollable-page";
import { PlanDocument } from "@/components/chat/document/plan-document";

export const metadata: Metadata = {
  title: "Plan",
};

/**
 * One session's plan as a document — the current version, or `?version=n` for a past one.
 *
 * A session without a plan 404s at `getPlanMarkdown`, and `notFound()` turns that into Next's
 * not-found page rather than an empty document. The API also returns 404 for someone else's
 * session, so this covers both without leaking which it was — the same as the session page.
 *
 * Revisions degrade on their own: without history the page still renders the plan, with its
 * version stated and nothing to pick.
 */
export default async function PlanDocumentPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ version?: string }>;
}) {
  const { sessionId } = await params;
  const { version } = await searchParams;
  // Only a positive whole number is a version. Anything else is the current plan, rather than
  // a 400 from the API surfacing as an error page.
  const parsed = Number(version);
  const requested = Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;

  const [session, markdown, revisions] = await load(sessionId, requested);

  // An explicitly numbered version renders WITHOUT the review, so the current version asked for
  // by number would be the current plan with its review missing. The picker never builds that
  // URL; a hand-typed or stale one goes to the canonical address. Outside the try, as `redirect`
  // throws by design.
  if (requested === session.planVersion) redirect(routes.planDocument(sessionId));

  return (
    <ScrollablePage>
      <PlanDocument
        session={session}
        markdown={markdown}
        revisions={revisions}
        version={requested ?? session.planVersion}
      />
    </ScrollablePage>
  );
}

async function load(sessionId: string, version: number | undefined) {
  try {
    return await Promise.all([
      getSession(sessionId),
      getPlanMarkdown(sessionId, version),
      listPlanRevisions(sessionId).catch(() => []),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}
