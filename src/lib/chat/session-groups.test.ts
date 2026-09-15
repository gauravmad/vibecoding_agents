import { describe, expect, it } from "vitest";
import { groupSessions } from "@/lib/chat/session-groups";
import type { ChatSession } from "@/lib/chat/api";

const base: ChatSession = {
  id: "x", title: "t", status: "ACTIVE", planReady: false, tier: null, stack: null, plan: null,
  messageCount: 0, createdAt: "2026-09-01T00:00:00.000Z", lastMessageAt: null,
  pinnedAt: null, modes: { search: false, think: false, research: false }, planVersion: 0, hasReview: false,
  reviewVersion: null,
};
const s = (id: string, last: string, extra: Partial<ChatSession> = {}): ChatSession => ({ ...base, id, lastMessageAt: last, ...extra });

// "now" is 2026-09-03 10:00 IST == 04:30Z
const NOW = new Date("2026-09-03T04:30:00.000Z");

describe("groupSessions", () => {
  it("groups by IST calendar day, not by 24-hour windows", () => {
    const groups = groupSessions(
      [
        s("a", "2026-09-02T20:00:00.000Z"), // 01:30 IST on the 3rd → today
        s("b", "2026-09-02T17:00:00.000Z"), // 22:30 IST on the 2nd → yesterday
        s("c", "2026-08-30T10:00:00.000Z"), // 4 days ago → previous 7 days
        s("d", "2026-08-10T10:00:00.000Z"), // 24 days ago → previous 30 days
        s("e", "2026-07-01T10:00:00.000Z"), // older
      ],
      NOW,
    );
    expect(groups.map((g) => [g.key, g.sessions.map((x) => x.id)])).toEqual([
      ["today", ["a"]],
      ["yesterday", ["b"]],
      ["week", ["c"]],
      ["month", ["d"]],
      ["older", ["e"]],
    ]);
  });

  it("puts pinned sessions first regardless of date and omits empty groups", () => {
    const groups = groupSessions(
      [s("p", "2026-07-01T10:00:00.000Z", { pinnedAt: "2026-09-01T00:00:00.000Z" }), s("a", "2026-09-03T03:00:00.000Z")],
      NOW,
    );
    expect(groups.map((g) => g.key)).toEqual(["pinned", "today"]);
    expect(groups[0]!.label).toBe("Pinned");
  });

  it("falls back to createdAt when there is no message yet", () => {
    const groups = groupSessions([s("n", null as unknown as string, { lastMessageAt: null, createdAt: "2026-09-03T03:00:00.000Z" })], NOW);
    expect(groups[0]!.key).toBe("today");
  });
});
