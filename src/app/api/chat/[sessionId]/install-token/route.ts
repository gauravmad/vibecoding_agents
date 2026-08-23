import type { NextRequest } from "next/server";

import { ApiError } from "@/lib/auth/api";
import { installToken } from "@/lib/chat/api";

/**
 * Mint an install token for the CLI.
 *
 * A POST because it creates a credential, and a route handler rather than a server action
 * because the client needs the value back to render a command — not a revalidation.
 *
 * The token is short-lived and scoped to one session's plan, so putting it in a command the
 * founder will paste around is an acceptable exposure in a way the session id is not.
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
): Promise<Response> {
  const { sessionId } = await params;

  try {
    return Response.json({ token: await installToken(sessionId) });
  } catch (error) {
    const status = error instanceof ApiError ? error.status || 502 : 502;
    /*
     * Deliberately terse. The caller's only sensible response is to fall back to the
     * session-id form of the command, and the reason a mint failed is not something the
     * founder can act on.
     */
    return new Response(
      JSON.stringify({ error: { code: "TOKEN_UNAVAILABLE" } }),
      { status, headers: { "content-type": "application/json" } },
    );
  }
}
