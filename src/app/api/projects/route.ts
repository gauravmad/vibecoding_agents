import type { NextRequest } from "next/server";

import { listProjects } from "@/lib/chat/api";

/** Later pages of projects for the Load more button. First page is server-rendered. */
export async function GET(request: NextRequest): Promise<Response> {
  const url = new URL(request.url);
  const page = await listProjects({
    limit: 20,
    cursor: url.searchParams.get("cursor") ?? undefined,
  });
  return Response.json(page);
}
