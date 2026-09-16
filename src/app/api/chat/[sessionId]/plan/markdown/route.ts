import type { NextRequest } from "next/server";

import { errorResponse, fromError } from "@/lib/api-route";
import { getPlanMarkdown } from "@/lib/chat/api";

/**
 * The plan as markdown, over HTTP.
 *
 * Not called from anywhere in this `src` tree today — `/dashboard/plan/[sessionId]/document`
 * gets the same markdown server-side, straight from `getPlanMarkdown` in `@/lib/chat/api`, and
 * the toolbar's Download button works off that same string as a prop rather than re-fetching it.
 * This route exists anyway, deliberately: it is the client-facing API for a caller that is NOT
 * the server-rendered document page — a future client-side widget, the CLI, a script hitting this
 * app's own API rather than the backend directly. Kept so the next reader finds a real endpoint
 * instead of re-implementing one. Do not delete it for having no caller in this repo.
 *
 * A thin passthrough, same shape as `plan/route.ts`: the backend is the real gate on which
 * versions exist, so its status (404 for no plan / no such version) is forwarded unchanged
 * rather than translated into a generic failure. Pass `?version=N` to render an older revision;
 * omit it for the current plan.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
): Promise<Response> {
  const { sessionId } = await params;

  const versionParam = new URL(request.url).searchParams.get("version");
  let version: number | undefined;
  if (versionParam !== null) {
    const parsed = Number(versionParam);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      return errorResponse("VALIDATION_ERROR", "version must be a positive integer.", 422);
    }
    version = parsed;
  }

  try {
    const markdown = await getPlanMarkdown(sessionId, version);
    return new Response(markdown, {
      status: 200,
      headers: { "content-type": "text/markdown; charset=utf-8" },
    });
  } catch (error) {
    return fromError(error, "Could not load that plan.");
  }
}
