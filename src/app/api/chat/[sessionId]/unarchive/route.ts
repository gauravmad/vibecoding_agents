import type { NextRequest } from "next/server";

import { unarchiveSession } from "@/lib/chat/api";
import { fromError } from "@/lib/api-route";

export async function POST(_request: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  try {
    await unarchiveSession(sessionId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return fromError(error, "Could not restore this session.");
  }
}
