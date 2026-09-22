import "server-only";

import { cookies } from "next/headers";

import { auth } from "@/auth";
import { ApiError } from "@/lib/auth/api";
import { call } from "@/lib/api-call";

/**
 * An admin reading another user's dashboard.
 *
 * The cookie carries the backend's read-only token, so it is httpOnly and never reaches page
 * script. The decision to honour it is a pure function — absent, malformed, expired, or a
 * viewer who is no longer an admin all mean "not viewing" — which is the only part worth a
 * test, and the only part that must not drift.
 *
 * `requestViewAsToken` calls `lib/api-call.ts` — a leaf module — directly, rather than going
 * through `lib/chat/api.ts`'s `call`. `chat/api.ts` already imports `readViewAs` from THIS file
 * for its token swap; if this file also reached the backend through `chat/api.ts`, the two would
 * import each other. `api-call.ts` knows how to make the request but not which token to send, so
 * the token is supplied explicitly here (the admin's own, from `auth()` below) and the "which
 * token" decision stays where it belongs, in `chat/api.ts`'s `accessToken()`.
 */

export const VIEW_AS_COOKIE = "aicto-view-as";

export type ViewAsUser = { id: string; name: string; email: string; avatarUrl: string | null };
export type ViewAs = { token: string; expiresAt: number; user: ViewAsUser };

export function decideViewAs(input: {
  cookieValue: string | undefined;
  now: number;
  role: string | undefined;
}): ViewAs | null {
  if (!input.cookieValue || input.role !== "ADMIN") return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(input.cookieValue);
  } catch {
    return null;
  }

  if (typeof parsed !== "object" || parsed === null) return null;
  const { token, expiresAt, user } = parsed as Partial<ViewAs>;
  if (typeof token !== "string" || typeof expiresAt !== "number" || !user || typeof user.id !== "string") {
    return null;
  }
  if (expiresAt <= input.now) return null;

  return { token, expiresAt, user };
}

/** The live view for this request, or null. Safe to call from any server component. */
export async function readViewAs(): Promise<ViewAs | null> {
  const [session, jar] = await Promise.all([auth(), cookies()]);
  return decideViewAs({
    cookieValue: jar.get(VIEW_AS_COOKIE)?.value,
    now: Date.now(),
    role: session?.user?.role,
  });
}

export type ViewAsResult = { ok: true } | { ok: false; message: string };

export type ViewAsGrant = {
  accessToken: string;
  expiresIn: number;
  user: { id: string; name: string; email: string; avatarUrl: string | null };
};

/** Mints the backend's read-only token for `userId`, sent with the admin's own token. */
function requestViewAsToken(userId: string, adminToken: string): Promise<ViewAsGrant> {
  return call<ViewAsGrant>(`/admin/users/${userId}/view-as`, adminToken, { method: "POST" }, "view-as");
}

/** Starts a view. The caller navigates — actions in this repo never redirect. */
export async function startViewAs(userId: string): Promise<ViewAsResult> {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") return { ok: false, message: "Admins only." };

  try {
    const grant = await requestViewAsToken(userId, session.accessToken);
    const jar = await cookies();
    jar.set(VIEW_AS_COOKIE, JSON.stringify({
      token: grant.accessToken,
      expiresAt: Date.now() + grant.expiresIn * 1000,
      user: grant.user,
    }), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: grant.expiresIn,
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, message: error.message };
    return { ok: false, message: "Could not start that view. Please try again." };
  }
}

export async function exitViewAs(): Promise<void> {
  (await cookies()).delete(VIEW_AS_COOKIE);
}
