import type { NextRequest } from "next/server";

import { ApiError } from "@/lib/auth/api";
import { createSession, deleteSession, listSessions } from "@/lib/chat/api";

/**
 * Session create and delete, as plain route handlers rather than server actions.
 *
 * Creating used to be a server action, and it was slow for reasons that had nothing to do with
 * the database — the backend answers in about 40ms. What cost the other ~1.5 seconds was the
 * server-action round trip, two `revalidatePath` calls invalidating the dashboard and the
 * session list, and a full route navigation that re-fetched the session it had just created.
 *
 * A route handler does none of that. The client gets an id back in one request and navigates
 * with `router.push`, so the only work between click and chat is the 40ms the backend actually
 * needs.
 */

/**
 * Later pages and searches for the session rail. The first page is server-rendered by the
 * layout; this exists so the client can ask for more without holding the backend token.
 */
export async function GET(request: NextRequest): Promise<Response> {
  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  try {
    const page = await listSessions({
      limit: Number(url.searchParams.get("limit") ?? 20) || 20,
      cursor: url.searchParams.get("cursor") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      status: status === "ACTIVE" || status === "PLANNED" || status === "ARCHIVED" || status === "ALL" ? status : undefined,
    });
    return Response.json(page);
  } catch (error) {
    if (error instanceof ApiError) return errorResponse(error.code, error.message, error.status || 502);
    return errorResponse("UPSTREAM_ERROR", "Could not load sessions.", 502);
  }
}

export async function POST(): Promise<Response> {
  try {
    const session = await createSession();
    return Response.json({ id: session.id }, { status: 201 });
  } catch (error) {
    if (error instanceof ApiError) return errorResponse(error.code, error.message, error.status || 502);
    return errorResponse("UPSTREAM_ERROR", "Could not start a session. Please try again.", 502);
  }
}

export async function DELETE(request: NextRequest): Promise<Response> {
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return errorResponse("VALIDATION_ERROR", "Which session?", 422);

  try {
    await deleteSession(id);
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof ApiError) return errorResponse(error.code, error.message, error.status || 502);
    return errorResponse("UPSTREAM_ERROR", "Could not delete that session.", 502);
  }
}

function errorResponse(code: string, message: string, status: number): Response {
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers: { "content-type": "application/json" },
  });
}
