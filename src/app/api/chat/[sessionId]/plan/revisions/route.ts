import type { NextRequest } from "next/server";

import { fromError } from "@/lib/api-route";
import { listPlanRevisions } from "@/lib/chat/api";

/**
 * The plan's version history, newest first — what the version picker lists.
 *
 * Not called from anywhere in this `src` tree today — the document page gets the same list
 * server-side, straight from `listPlanRevisions` in `@/lib/chat/api`, and hands it to the picker
 * as a prop. This route exists anyway, as the client-facing API for a caller that is NOT the
 * server-rendered document page — a future client-side widget, the CLI, a script against this
 * app's own API. Kept so the next reader finds a real endpoint instead of re-implementing one.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
): Promise<Response> {
  const { sessionId } = await params;
  try {
    return Response.json(await listPlanRevisions(sessionId));
  } catch (error) {
    return fromError(error, "Could not load the plan's revision history.");
  }
}
