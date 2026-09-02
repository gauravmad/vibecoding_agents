import type { ChatSession } from "@/lib/chat/api";
import { istDay } from "@/lib/time";

/**
 * The rail's date groups, in IST.
 *
 * Day boundaries are IST calendar days (the same clock the transcript stamps use), so a session
 * touched at 1am IST is "Today" even though it is still yesterday in UTC. The week and month
 * buckets are counted in whole IST days from today, which is what a founder means by "the last
 * seven days".
 */
export type SessionGroupKey = "pinned" | "today" | "yesterday" | "week" | "month" | "older";

export type SessionGroup = { key: SessionGroupKey; label: string; sessions: ChatSession[] };

const LABELS: Record<SessionGroupKey, string> = {
  pinned: "Pinned",
  today: "Today",
  yesterday: "Yesterday",
  week: "Previous 7 days",
  month: "Previous 30 days",
  older: "Older",
};

const ORDER: SessionGroupKey[] = ["pinned", "today", "yesterday", "week", "month", "older"];

/** The instant a session was last active: its last message, or its creation. */
export function activityOf(session: ChatSession): string {
  return session.lastMessageAt ?? session.createdAt;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Whole IST days between two instants, by calendar day rather than by 24-hour spans. */
function istDaysBetween(earlierIso: string, laterIso: string): number {
  const toUtcMidnight = (iso: string) => {
    // istDay renders "3 Sept 2026"; re-parse it as a UTC date so subtraction counts calendar days.
    // Intl can emit a non-breaking space between tokens, and "Sept" vs "Sep" depending on the
    // runtime's CLDR data, so whitespace is normalised and the month is matched on its first
    // three letters before either of those trips up the split.
    const [d, m, y] = istDay(iso).replace(/\s+/g, " ").trim().split(" ");
    return Date.UTC(Number(y), MONTHS.indexOf((m ?? "").slice(0, 3)), Number(d));
  };
  return Math.round((toUtcMidnight(laterIso) - toUtcMidnight(earlierIso)) / 86_400_000);
}

function keyFor(session: ChatSession, now: Date): SessionGroupKey {
  if (session.pinnedAt) return "pinned";
  const days = istDaysBetween(activityOf(session), now.toISOString());
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return "week";
  if (days < 30) return "month";
  return "older";
}

export function groupSessions(sessions: ChatSession[], now: Date = new Date()): SessionGroup[] {
  const buckets = new Map<SessionGroupKey, ChatSession[]>();
  for (const session of sessions) {
    const key = keyFor(session, now);
    const list = buckets.get(key) ?? [];
    list.push(session);
    buckets.set(key, list);
  }
  return ORDER.filter((key) => buckets.has(key)).map((key) => ({
    key,
    label: LABELS[key],
    sessions: buckets.get(key)!,
  }));
}
