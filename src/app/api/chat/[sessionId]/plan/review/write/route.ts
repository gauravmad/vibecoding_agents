import type { NextRequest } from "next/server";

import { ApiError } from "@/lib/auth/api";
import { openReviewWriteStream } from "@/lib/chat/api";

/**
 * The review's second half: write it, store it, and stream the refreshed session back.
 *
 * Takes the run id the first half (`plan/review`) answered with. A near-copy of
 * `messages/route.ts`'s streaming mechanics — see its comment for why the body is piped through
 * untouched rather than parsed and re-emitted. Streams `delta` events carrying the review text,
 * then a final `session` event once it is stored.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
): Promise<Response> {
  const { sessionId } = await params;

  let runId: unknown;
  try {
    ({ runId } = (await request.json()) as { runId?: unknown });
  } catch {
    return errorResponse("VALIDATION_ERROR", "Malformed request body.", 400);
  }

  if (typeof runId !== "string" || runId.trim().length === 0) {
    return errorResponse("VALIDATION_ERROR", "runId is required.", 422);
  }

  let upstream: Response;
  try {
    upstream = await openReviewWriteStream(sessionId, runId);
  } catch (error) {
    if (error instanceof ApiError) return errorResponse(error.code, error.message, error.status || 502);
    return errorResponse("UPSTREAM_ERROR", "Could not reach the server. Please try again.", 502);
  }

  // The backend answers failures with a JSON envelope BEFORE it starts streaming, so a
  // non-streaming response here is an error to forward verbatim — its wording is already
  // written for a human.
  if (!upstream.ok || !upstream.body) {
    const body = await upstream.text().catch(() => "");
    return new Response(body || JSON.stringify({ error: { code: "UPSTREAM_ERROR", message: "Something went wrong." } }), {
      status: upstream.status,
      headers: { "content-type": "application/json" },
    });
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      // Stops intermediary proxies buffering the stream into one lump at the end.
      "x-accel-buffering": "no",
    },
  });
}

function errorResponse(code: string, message: string, status: number): Response {
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers: { "content-type": "application/json" },
  });
}
