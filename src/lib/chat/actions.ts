"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import * as api from "@/lib/chat/api";
import { ApiError } from "@/lib/auth/api";

/**
 * Server actions for chat sessions. Each returns a result object rather than throwing, so a
 * failure renders as a message instead of an error boundary — except `startSession`, which
 * redirects on success and therefore has nothing to return.
 */

export type ChatActionResult = { ok: true } | { ok: false; message: string };

function messageFor(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

/**
 * Create a session and go straight to it.
 *
 * The redirect is thrown by Next, so it must sit OUTSIDE the try — catching it would swallow
 * the navigation and leave the founder on the dashboard staring at a button that did nothing.
 */
export async function startSession(question?: string): Promise<{ ok: false; message: string } | never> {
  let sessionId: string;
  try {
    /*
     * Created EMPTY, even when the founder arrived by clicking a starter.
     *
     * The opening question is carried to the session as `?q=` and sent from there, rather than
     * handed to the create call. Two reasons: the session's own send path is what persists the
     * message, streams the reply and titles the session from it — passing the text to `create`
     * would title the session without ever asking the question — and the founder lands on a
     * conversation that is already answering, instead of on an empty transcript.
     */
    const session = await api.createSession();
    sessionId = session.id;
  } catch (error) {
    return { ok: false, message: messageFor(error, "Could not start a session. Please try again.") };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/chat");

  const opening = question?.trim();
  redirect(
    opening
      ? `/dashboard/chat/${sessionId}?q=${encodeURIComponent(opening)}`
      : `/dashboard/chat/${sessionId}`,
  );
}

export async function renameSessionAction(id: string, title: string): Promise<ChatActionResult> {
  const trimmed = title.trim();
  if (trimmed.length === 0) return { ok: false, message: "Give the session a name." };

  try {
    await api.renameSession(id, trimmed.slice(0, 200));
  } catch (error) {
    return { ok: false, message: messageFor(error, "Could not rename this session.") };
  }

  revalidatePath("/dashboard/chat");
  revalidatePath(`/dashboard/chat/${id}`);
  return { ok: true };
}

export async function archiveSessionAction(id: string): Promise<ChatActionResult> {
  try {
    await api.archiveSession(id);
  } catch (error) {
    return { ok: false, message: messageFor(error, "Could not archive this session.") };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/chat");
  return { ok: true };
}

/** Re-read the session list. Used by the sidebar after a conversation advances. */
export async function refreshSessions(): Promise<void> {
  revalidatePath("/dashboard", "layout");
}
