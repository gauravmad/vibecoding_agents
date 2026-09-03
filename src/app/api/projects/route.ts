import type { NextRequest } from "next/server";

import { listProjects } from "@/lib/chat/api";
import { fromError } from "@/lib/api-route";

/** Later pages of projects for the Load more button. First page is server-rendered. */
export async function GET(request: NextRequest): Promise<Response> {
  const url = new URL(request.url);
  try {
    const page = await listProjects({
      limit: 20,
      cursor: url.searchParams.get("cursor") ?? undefined,
    });
    return Response.json(page);
  } catch (error) {
    // Same shape and status-fallback convention as every other route handler in this codebase
    // (see `src/app/api/chat/sessions/route.ts`) — `parseResult` in `session-client.ts` reads
    // `{ error: { code, message } }` on a non-2xx response.
    return fromError(error, "Could not load projects. Please try again.");
  }
}
