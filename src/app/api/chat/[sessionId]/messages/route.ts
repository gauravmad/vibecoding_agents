import type { NextRequest } from "next/server";

import { ApiError } from "@/lib/auth/api";
import { openMessageStream } from "@/lib/chat/api";

/**
 * The streaming bridge between the browser and the Express API.
 *
 * This route exists because of one constraint: the backend access token must never reach the
 * browser (see the `[...nextauth]` route, which strips it from the session payload). So the
 * browser cannot call the Express endpoint directly, and the reply cannot simply be fetched
 * client-side. This handler runs on the server, attaches the bearer token, and pipes the SSE
 * body straight through — the token stays server-side and the browser still gets a live stream.
 *
 * The body is passed through untouched rather than parsed and re-emitted. Buffering it to
 * inspect it would turn a stream into a single delayed response, which is exactly what the
 * founder would experience as the app hanging.
 */

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
): Promise<Response> {
  const { sessionId } = await params;

  let content: unknown;
  try {
    ({ content } = (await request.json()) as { content?: unknown });
  } catch {
    return errorResponse("VALIDATION_ERROR", "Malformed request body.", 400);
  }

  if (typeof content !== "string" || content.trim().length === 0) {
    return errorResponse("VALIDATION_ERROR", "Type a message first.", 422);
  }

  let upstream: Response;
  try {
    upstream = await openMessageStream(sessionId, content);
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
