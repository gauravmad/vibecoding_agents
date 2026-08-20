import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getSession } from "@/lib/chat/api";
import { ApiError } from "@/lib/auth/api";
import { ChatSessionView } from "@/components/chat/chat-session-view";

export const metadata: Metadata = {
  title: "Session",
};

/**
 * One conversation.
 *
 * Server-rendered so the transcript is present in the first paint — a founder returning to a
 * long session should not watch it stream back in. Everything from the next keystroke onwards
 * is the client component's job.
 */
export default async function ChatSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;

  try {
    const session = await getSession(sessionId);
    return <ChatSessionView session={session} />;
  } catch (error) {
    // The API returns 404 for someone else's session as well as a missing one, so this covers
    // both without leaking which it was.
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}
