import type { NextRequest } from "next/server";

import { handlers } from "@/auth";

/**
 * NextAuth's own endpoints: the OAuth callback, the CSRF token, the session read, sign-out.
 * The route surface is generated from the config — except for one deliberate interception.
 *
 * `GET /api/auth/session` serialises the whole session object to the browser, and our session
 * carries the backend `accessToken` because server actions need it. Shipping that to the
 * client would hand any script on the page — including an injected one — a bearer token for
 * the API, which is exactly what putting the tokens in an httpOnly cookie was meant to prevent.
 *
 * So the token is stripped on the way out. It stays available to `auth()` on the server, where
 * it is used, and never reaches JavaScript, where it is not.
 */

const SESSION_PATH = "/api/auth/session";

export async function GET(request: NextRequest): Promise<Response> {
  const response = await handlers.GET(request);

  if (new URL(request.url).pathname !== SESSION_PATH) return response;
  if (!response.headers.get("content-type")?.includes("application/json")) return response;

  const session = (await response.clone().json().catch(() => null)) as Record<string, unknown> | null;
  if (!session || typeof session !== "object" || !("accessToken" in session)) return response;

  const { accessToken: _accessToken, ...safe } = session;
  const body = JSON.stringify(safe);

  // The original headers are carried over, because NextAuth refreshes the session cookie on
  // this endpoint and dropping Set-Cookie would silently expire every session. Content-Length
  // is the one that must NOT survive: the body just got shorter, and a stale length either
  // truncates the JSON or leaves the client waiting for bytes that never arrive.
  const headers = new Headers(response.headers);
  headers.delete("content-length");

  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export const { POST } = handlers;
