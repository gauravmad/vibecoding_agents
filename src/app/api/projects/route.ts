import type { NextRequest } from "next/server";

import { listProjects } from "@/lib/chat/api";
import { ApiError } from "@/lib/auth/api";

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
    const message =
      error instanceof ApiError ? error.message : "Could not load projects. Please try again.";
    const status = error instanceof ApiError ? error.status : 502;
    return Response.json({ error: { code: "UPSTREAM_ERROR", message } }, { status });
  }
}
