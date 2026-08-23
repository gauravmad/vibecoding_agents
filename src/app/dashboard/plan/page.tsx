import type { Metadata } from "next";

import { listSessions } from "@/lib/chat/api";
import { SessionList } from "@/components/chat/session-list";
import { NewSessionButton } from "@/components/chat/new-session-button";
import { ScrollablePage } from "@/components/playbook/scrollable-page";

export const metadata: Metadata = {
  title: "Sessions",
};

/** The session index: everything the founder has started, and a way to start another. */
export default async function ChatIndexPage() {
  const sessions = await listSessions();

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

        <SessionList sessions={sessions} />
      </div>
    </ScrollablePage>
  );
}
