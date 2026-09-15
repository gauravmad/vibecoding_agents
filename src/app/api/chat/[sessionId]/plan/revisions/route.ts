import type { NextRequest } from "next/server";

import { fromError } from "@/lib/api-route";
import { listPlanRevisions } from "@/lib/chat/api";

/** The plan's version history, newest first — what the version picker lists. */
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
