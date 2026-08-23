import type { Metadata } from "next";

import { listSessions } from "@/lib/chat/api";
import { ApiError } from "@/lib/auth/api";
import { SessionList } from "@/components/chat/session-list";
import { NewSessionButton } from "@/components/chat/new-session-button";
import { ScrollablePage } from "@/components/playbook/scrollable-page";

export const metadata: Metadata = {
  title: "Sessions",
};

/** The session index: everything the founder has started, and a way to start another. */
export default async function ChatIndexPage() {
  /**
   * Degrades rather than crashes.
   *
   * This was the only dashboard page without a catch, so a single unlucky response — a
   * rate limit, a restarting API — replaced the whole page with a runtime error overlay
   * while its own sidebar sat beside it listing the sessions perfectly well. The layout
   * and the home page both already degraded; this one did not, and the inconsistency was
   * invisible until the API pushed back.
   *
   * The failure is SHOWN rather than swallowed. An empty list would read as "you have no
   * sessions", which is a lie, and a founder who has just written three plans would
   * reasonably conclude the product had lost them.
   */
  let sessions: Awaited<ReturnType<typeof listSessions>> = [];
  let failure: string | null = null;

  try {
    sessions = await listSessions();
  } catch (error) {
    failure =
      error instanceof ApiError
        ? error.message
        : "Could not load your sessions. Please try again.";
  }

  return (
    <ScrollablePage>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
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

        {failure ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-[13px] text-destructive"
          >
            {failure}
          </p>
        ) : (
          <SessionList sessions={sessions} />
        )}
      </div>
    </ScrollablePage>
  );
}
