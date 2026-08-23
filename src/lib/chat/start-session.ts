/**
 * Start a session from the browser, as fast as the backend can answer.
 *
 * A plain fetch to `/api/chat/sessions` rather than a server action. The action version cost
 * around 1.5 seconds between click and conversation — a server-action round trip, two
 * `revalidatePath` calls, and a route navigation that re-fetched the session it had just made —
 * against a backend that creates one in about 40ms.
 *
 * Returns the id; the caller navigates. Kept out of the component so the workspace home and the
 * sidebar button cannot drift apart on how a session gets made.
 */

import { routes } from "@/lib/routes";
export async function startSession(): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  let response: Response;
  try {
    response = await fetch("/api/chat/sessions", { method: "POST" });
  } catch {
    return { ok: false, message: "Could not reach the server. Please try again." };
  }

  const body = (await response.json().catch(() => null)) as
    | { id?: string; error?: { message?: string } }
    | null;

  if (!response.ok || !body?.id) {
    return { ok: false, message: body?.error?.message ?? "Could not start a session. Please try again." };
  }
  return { ok: true, id: body.id };
}

/** Where a new session lives, with an optional opening question carried in the query. */
export function sessionHref(id: string, question?: string): string {
  const opening = question?.trim();
  return opening
    ? `${routes.planSession(id)}?q=${encodeURIComponent(opening)}`
    : routes.planSession(id);
}
