import type { NextRequest } from "next/server";

import { ApiError } from "@/lib/auth/api";
import { generatePlan } from "@/lib/chat/api";

/**
 * Write the plan for a session, on the founder's say-so.
 *
 * A route handler rather than a server action for the same reason sending a message is one: the
 * client already holds the session state and wants the plan back to render immediately, not a
 * revalidation that re-fetches a page it is already looking at.
 *
 * The backend is the real gate. It re-reads the transcript and can refuse — this is deliberately
 * a thin pass-through so that the refusal, and the reasons attached to it, arrive intact.
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
): Promise<Response> {
  const { sessionId } = await params;

  try {
    return Response.json({ plan: await generatePlan(sessionId) });
  } catch (error) {
    if (error instanceof ApiError) {
      /*
       * PLAN_NOT_READY is not a failure, it is an answer: the transcript is still missing
       * something. It is forwarded with `details` intact so the UI can name what is
       * outstanding instead of showing a generic error.
       */
      return errorResponse(
        error.code,
        error.message,
        error.status || 502,
        error.details,
      );
    }
    return errorResponse(
      "UPSTREAM_ERROR",
      "Could not write the plan. Please try again.",
      502,
    );
  }
}

function errorResponse(
  code: string,
  message: string,
  status: number,
  details?: unknown,
): Response {
  return new Response(
    JSON.stringify({
      error: { code, message, ...(details !== undefined ? { details } : {}) },
    }),
    { status, headers: { "content-type": "application/json" } },
  );
}
