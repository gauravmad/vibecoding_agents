import type { NextRequest } from "next/server";

import { errorResponse } from "@/lib/api-route";
import { exitViewAs, startViewAs } from "@/lib/auth/view-as";

/**
 * Start and end a view. A route handler rather than a server action because both set a cookie
 * and the caller then navigates — the client wants a plain result it can react to.
 */
export async function POST(request: NextRequest): Promise<Response> {
  const body = (await request.json().catch(() => null)) as { userId?: unknown } | null;
  if (!body || typeof body.userId !== "string") {
    return errorResponse("VALIDATION_ERROR", "Which user?", 422);
  }
  const result = await startViewAs(body.userId);
  if (!result.ok) return errorResponse("VIEW_AS_FAILED", result.message, 403);
  return new Response(null, { status: 204 });
}

export async function DELETE(): Promise<Response> {
  await exitViewAs();
  return new Response(null, { status: 204 });
}
