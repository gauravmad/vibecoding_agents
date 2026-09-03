import type { Metadata } from "next";

import { listSessions, type SessionListParams } from "@/lib/chat/api";
import { walkToPage } from "@/lib/chat/sessions-paging";
import { ApiError } from "@/lib/auth/api";
import { NewSessionButton } from "@/components/chat/new-session-button";
import { SessionFilters } from "@/components/chat/session-filters";
import { SessionsTable } from "@/components/chat/sessions-table";
import { ScrollablePage } from "@/components/playbook/scrollable-page";

export const metadata: Metadata = {
  title: "Sessions",
};

const STATUS_VALUES = ["ACTIVE", "PLANNED", "ARCHIVED", "ALL"];

/** The session index: everything the founder has started, searchable, filterable, paged. */
export default async function ChatIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const status = STATUS_VALUES.includes(sp.status ?? "")
    ? (sp.status as SessionListParams["status"])
    : undefined;
  const q = sp.q?.trim() || undefined;
  const pageNumber = Number(sp.page) || 1;

  /**
   * Degrades rather than crashes.
   *
   * A single unlucky response — a rate limit, a restarting API — should not replace the whole
   * page with a runtime error overlay while the sidebar beside it lists sessions perfectly
   * well. The failure is SHOWN rather than swallowed: an empty table would read as "you have
   * no sessions", which is a lie a founder who has just written three plans would reasonably
   * conclude means the product lost them.
   */
  let result: Awaited<ReturnType<typeof walkToPage>> | null = null;
  let failure: string | null = null;

  try {
    result = await walkToPage(listSessions, { q, status }, pageNumber);
  } catch (error) {
    failure =
      error instanceof ApiError
        ? error.message
        : "Could not load your sessions. Please try again.";
  }

  return (
    <ScrollablePage>
      <div className="flex w-full flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-semibold tracking-tight">
              Sessions
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Each one takes a business idea to a build plan. Start a new
              session per product, not per question.
            </p>
          </div>
          <NewSessionButton />
        </div>

        <SessionFilters q={q} status={status} />

        {failure ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-[13px] text-destructive"
          >
            {failure}
          </p>
        ) : (
          result && (
            <SessionsTable
              page={result.page}
              pageNumber={result.pageNumber}
              pages={result.pages}
              q={q}
              status={status}
            />
          )
        )}
      </div>
    </ScrollablePage>
  );
}
