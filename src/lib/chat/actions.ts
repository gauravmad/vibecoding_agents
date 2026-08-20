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
export async function startSession(message?: string): Promise<{ ok: false; message: string } | never> {
  let sessionId: string;
  try {
    const session = await api.createSession(message);
    sessionId = session.id;
  } catch (error) {
    return { ok: false, message: messageFor(error, "Could not start a session. Please try again.") };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/chat");
  redirect(`/dashboard/chat/${sessionId}`);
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
