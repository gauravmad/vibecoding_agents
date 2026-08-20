import type { Metadata } from "next";

import { auth } from "@/auth";
import { getStats } from "@/lib/chat/api";
import { WorkspaceHome } from "@/components/chat/workspace-home";

export const metadata: Metadata = {
  title: "AI CTO",
};

/**
 * The workspace home.
 *
 * Deliberately not a metrics grid. The one thing a founder should do here is start talking, so
 * the page IS the composer — the counts ride along as a single line beneath the starters rather
 * than as a row of tiles competing with it.
 */
export default async function DashboardPage() {
  const session = await auth();
  const firstName = (session?.user?.name ?? "").trim().split(/\s+/)[0] || null;

  // A stats failure must not take the whole workspace down; the hero is what matters here.
  const stats = await getStats().catch(() => null);

  return <WorkspaceHome firstName={firstName} stats={stats} />;
}
