import type { NextRequest } from "next/server";

import { ApiError } from "@/lib/auth/api";
import { openReviewStream } from "@/lib/chat/api";

/**
 * The review's first half: plan and run up to six grounded searches, streamed as SSE.
 *
 * A near-copy of `research/route.ts` for the same reason that route exists: the backend access
 * token must never reach the browser, so this server-side handler attaches it and pipes the SSE
 * body straight through. No request body — the backend re-reads the current plan off the
 * session itself. This stream answers with a run id and the running plan/step/done events, not
 * with prose — the founder's written review arrives from a second call to `plan/review/write`,
 * carrying that run id.
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
): Promise<Response> {
  const { sessionId } = await params;

  let upstream: Response;
  try {
    upstream = await openReviewStream(sessionId);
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
