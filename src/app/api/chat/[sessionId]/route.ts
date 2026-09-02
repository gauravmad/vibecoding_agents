import type { NextRequest } from "next/server";

import { errorResponse, fromError } from "@/lib/api-route";
import { deleteSession, pinSession, renameSession, updateModes } from "@/lib/chat/api";

/**
 * Per-session mutations for the browser.
 *
 * Route handlers rather than server actions: the sidebar updates optimistically and only needs
 * a yes/no back, and a server action's revalidation would re-render the whole layout for every
 * pin. The client calls `router.refresh()` itself, once, when it decides the list is stale.
 */

type Params = { params: Promise<{ sessionId: string }> };

export async function PATCH(request: NextRequest, { params }: Params): Promise<Response> {
  const { sessionId } = await params;
  const body = (await request.json().catch(() => null)) as
    | { title?: unknown; pinned?: unknown; modes?: unknown }
    | null;
  if (!body) return errorResponse("VALIDATION_ERROR", "Nothing to update.", 422);

  try {
    if (typeof body.title === "string") {
      const title = body.title.trim().slice(0, 200);
      if (title.length === 0) return errorResponse("VALIDATION_ERROR", "Give the session a name.", 422);
      return Response.json(await renameSession(sessionId, title));
    }
    if (typeof body.pinned === "boolean") return Response.json(await pinSession(sessionId, body.pinned));
    if (body.modes && typeof body.modes === "object") {
      return Response.json(await updateModes(sessionId, body.modes as Parameters<typeof updateModes>[1]));
    }
    return errorResponse("VALIDATION_ERROR", "Nothing to update.", 422);
  } catch (error) {
    return fromError(error, "Could not update this session.");
  }
}

export async function DELETE(_request: NextRequest, { params }: Params): Promise<Response> {
  const { sessionId } = await params;
  try {
    await deleteSession(sessionId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return fromError(error, "Could not delete this session.");
  }
}
