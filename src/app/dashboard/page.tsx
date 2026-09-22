import type { Metadata } from "next";

import { auth } from "@/auth";
import { readViewAs } from "@/lib/auth/view-as";
import { getActivity, getStats, listSessions } from "@/lib/chat/api";
import { WorkspaceHome } from "@/components/chat/workspace-home";
import { DashboardOverview } from "@/components/playbook/dashboard-overview";
import { ScrollablePage } from "@/components/playbook/scrollable-page";

export const metadata: Metadata = {
  title: "Dashboard",
};

/**
 * The workspace home, which is two different pages depending on whether there is anything
 * to report.
 *
 * **Empty account** — the hero and composer, unchanged. The one thing a founder should do
 * on their first visit is start talking, and an analytics page showing four zeros is the
 * worst possible first screen: accurate, and a statement that they have accomplished
 * nothing.
 *
 * **Returning** — analytics and a continuation list. Asking "what are you building?" of
 * someone who already told us reads as the product having forgotten.
 *
 * This is not the composer-versus-list branching an earlier draft proposed. The composer
 * now lives on MVP Plan, so the two are not competing for one route; this is purely a
 * first-run screen that stops appearing once there is something to show.
 */
export default async function DashboardPage() {
  const [session, viewAs] = await Promise.all([auth(), readViewAs()]);
  // While an admin is viewing, the greeting must read as the viewed user's — the sessions and
  // stats below are already theirs (accessToken() swaps the token), so "Good evening, Gaurav"
  // above someone else's data was the part spec §4.4 called out as wrong.
  const displayName = viewAs?.user.name ?? session?.user?.name ?? "";
  const firstName = displayName.trim().split(/\s+/)[0] || null;

  // Neither failure may take the workspace down. An empty list degrades to the first-run
  // hero, which is a survivable wrong answer; an error boundary over the home is not.
  const [stats, sessions, activity] = await Promise.all([
    getStats().catch(() => null),
    listSessions()
      .then((page) => page.items)
      .catch(() => []),
    // Same rule as the other two: a failed aggregate drops the activity band and leaves the
    // rest of the page standing. Charts are the most expendable thing here — a founder can act
    // on the stat tiles and the continue list without them.
    getActivity(30).catch(() => null),
  ]);

  // The first-run hero manages its own full-height layout and atmosphere, so it must NOT be
  // wrapped — nesting it in a ScrollArea gives two scrollbars and a hero that no longer fills
  // the stage.
  if (sessions.length === 0) {
    return <WorkspaceHome firstName={firstName} stats={stats} />;
  }

  return (
    <ScrollablePage>
      <DashboardOverview
        firstName={firstName}
        stats={stats}
        sessions={sessions}
        activity={activity}
      />
    </ScrollablePage>
  );
}
