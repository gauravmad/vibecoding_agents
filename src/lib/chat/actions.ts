"use server";

import { revalidatePath } from "next/cache";

import * as api from "@/lib/chat/api";
import { ApiError } from "@/lib/auth/api";
import { routes } from "@/lib/routes";

/**
 * Server actions for chat sessions. Each returns a result object rather than throwing, so a
 * failure renders as a message instead of an error boundary — except `startSession`, which
 * redirects on success and therefore has nothing to return.
 */

export type ChatActionResult = { ok: true } | { ok: false; message: string };

function messageFor(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export async function renameSessionAction(id: string, title: string): Promise<ChatActionResult> {
  const trimmed = title.trim();
  if (trimmed.length === 0) return { ok: false, message: "Give the session a name." };

  try {
    await api.renameSession(id, trimmed.slice(0, 200));
  } catch (error) {
    return { ok: false, message: messageFor(error, "Could not rename this session.") };
  }

  revalidatePath(routes.plan);
  revalidatePath(routes.planSession(id));
  return { ok: true };
}

export async function archiveSessionAction(id: string): Promise<ChatActionResult> {
  try {
    await api.archiveSession(id);
  } catch (error) {
    return { ok: false, message: messageFor(error, "Could not archive this session.") };
  }

  revalidatePath("/dashboard");
  revalidatePath(routes.plan);
  return { ok: true };
}

/**
 * Delete a session permanently.
 *
 * A server action rather than a fetch to the route handler, unlike creation: deleting is rare,
 * the founder is not waiting on it to start working, and the `revalidatePath` calls are exactly
 * what makes the row disappear from the sidebar and the list without a manual refetch. The
 * latency that mattered was on the create path, where it sat between a click and a conversation.
 */
export async function deleteSessionAction(id: string): Promise<ChatActionResult> {
  try {
    await api.deleteSession(id);
  } catch (error) {
    return { ok: false, message: messageFor(error, "Could not delete this session.") };
  }

  revalidatePath("/dashboard", "layout");
  revalidatePath(routes.plan);
  return { ok: true };
}

/** Re-read the session list. Used by the sidebar after a conversation advances. */
export async function refreshSessions(): Promise<void> {
  revalidatePath("/dashboard", "layout");
}
