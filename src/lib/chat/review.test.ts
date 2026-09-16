import { describe, expect, it } from "vitest";

import type { ChatSession } from "@/lib/chat/api";
import type { ChatEvent } from "@/lib/chat/sse";
import {
  applyReviewEvent,
  isReviewStale,
  researchEventOutcome,
  reviewCta,
  IDLE_REVIEW,
  type ReviewState,
} from "@/lib/chat/review";

/** Only the three fields the staleness rule reads. */
function session(fields: Partial<ChatSession>): Pick<
  ChatSession,
  "hasReview" | "reviewVersion" | "planVersion"
> {
  return { hasReview: false, reviewVersion: null, planVersion: 1, ...fields };
}

/** Feed a whole stream through, the way the runner does. */
function run(events: ChatEvent[], from: ReviewState = IDLE_REVIEW): ReviewState {
  return events.reduce(applyReviewEvent, from);
}

const PLANNED: ChatEvent = {
  type: "research-plan",
  runId: "run-1",
  goal: "Pressure-test the plan",
  queries: [
    { q: "auth libraries 2026", why: "the plan assumes a rolled-own login" },
    { q: "pgvector at 1M rows", why: "the plan bets on recall quality" },
  ],
};

describe("isReviewStale", () => {
  it("is not stale when there is no review at all", () => {
    expect(isReviewStale(session({ hasReview: false, planVersion: 3 }))).toBe(false);
  });

  it("is not stale when the review was written against the current plan", () => {
    expect(isReviewStale(session({ hasReview: true, reviewVersion: 3, planVersion: 3 }))).toBe(false);
  });

  it("is stale once the plan has moved on", () => {
    expect(isReviewStale(session({ hasReview: true, reviewVersion: 3, planVersion: 4 }))).toBe(true);
  });

  it("treats a review with no recorded version as stale", () => {
    expect(isReviewStale(session({ hasReview: true, reviewVersion: null, planVersion: 2 }))).toBe(true);
  });
});

describe("reviewCta", () => {
  it("offers the first review when there is none", () => {
    expect(reviewCta(false, false)?.label).toBe("Review this plan");
  });

  it("offers a re-review when the review is stale", () => {
    expect(reviewCta(true, true)?.label).toBe("Re-review");
  });

  // Six billed searches to restate what is already on the page.
  it("offers nothing when a current review exists", () => {
    expect(reviewCta(true, false)).toBeNull();
  });
});

describe("applyReviewEvent", () => {
  it("plans a run with every query pending", () => {
    const state = run([PLANNED]);
    expect(state.phase).toBe("researching");
    expect(state.research?.runId).toBe("run-1");
    expect(state.research?.queries.map((q) => q.status)).toEqual(["pending", "pending"]);
    expect(state.research?.done).toBe(false);
  });

  it("settles one query at a time, by index", () => {
    const state = run([
      PLANNED,
      { type: "research-step", runId: "run-1", index: 1, status: "done", sourceCount: 4 },
    ]);
    expect(state.research?.queries[0].status).toBe("pending");
    expect(state.research?.queries[1]).toMatchObject({ status: "done", sourceCount: 4 });
  });

  it("ignores events from another run", () => {
    const state = run([
      PLANNED,
      { type: "research-step", runId: "run-2", index: 0, status: "done", sourceCount: 9 },
      { type: "research-done", runId: "run-2", sources: [] },
    ]);
    expect(state.research?.queries[0].status).toBe("pending");
    expect(state.research?.done).toBe(false);
  });

  it("keeps the source pool the run gathered", () => {
    const sources = [
      { n: 1, title: "pgvector docs", url: "https://example.test/pgvector", domain: "example.test" },
    ];
    const state = run([PLANNED, { type: "research-done", runId: "run-1", sources }]);
    expect(state.research?.done).toBe(true);
    expect(state.research?.sources).toEqual(sources);
  });

  it("accumulates the written review across deltas", () => {
    const state = run([
      PLANNED,
      { type: "research-done", runId: "run-1", sources: [] },
      { type: "delta", text: "## CTO review\n" },
      { type: "delta", text: "The auth story is the risk." },
    ]);
    expect(state.phase).toBe("writing");
    expect(state.preview).toBe("## CTO review\nThe auth story is the risk.");
  });

  // The property that keeps it safe under StrictMode's double-invoked updaters.
  it("is pure — applying the same delta to the same state twice gives the same result", () => {
    const before: ReviewState = { ...IDLE_REVIEW, phase: "writing", preview: "one " };
    const delta: ChatEvent = { type: "delta", text: "two" };
    expect(applyReviewEvent(before, delta)).toEqual(applyReviewEvent(before, delta));
    expect(before.preview).toBe("one ");
  });

  it("finishes on the session event", () => {
    const state = run([{ type: "delta", text: "x" }, { type: "session", session: {} as ChatSession }]);
    expect(state.phase).toBe("done");
    expect(state.preview).toBe("x");
  });

  it("returns to idle on an error, settling the card so it stops spinning", () => {
    const state = run([PLANNED, { type: "error", message: "The research timed out." }]);
    expect(state.phase).toBe("idle");
    expect(state.error).toBe("The research timed out.");
    expect(state.research?.done).toBe(true);
  });

  it("leaves the conversation's own events alone", () => {
    const state = run([PLANNED, { type: "plan-offer" }, { type: "thought", text: "hmm" }]);
    expect(state).toEqual(run([PLANNED]));
  });
});

describe("researchEventOutcome", () => {
  const ERROR: ChatEvent = { type: "error", message: "The research timed out." };

  it("treats an error before research-done as a real failure — applied, and flagged failed", () => {
    expect(researchEventOutcome(ERROR, false)).toEqual({ apply: true, failed: true });
  });

  it("drops an error after research-done — the run already succeeded", () => {
    expect(researchEventOutcome(ERROR, true)).toEqual({ apply: false, failed: false });
  });

  it("is unconditional for every other event type — always applied, never a failure", () => {
    const events: ChatEvent[] = [
      PLANNED,
      { type: "research-step", runId: "run-1", index: 0, status: "done", sourceCount: 2 },
      { type: "research-done", runId: "run-1", sources: [] },
      { type: "delta", text: "x" },
    ];
    for (const event of events) {
      expect(researchEventOutcome(event, false)).toEqual({ apply: true, failed: false });
      expect(researchEventOutcome(event, true)).toEqual({ apply: true, failed: false });
    }
  });

  // The exact bug from the whole-branch review: an `error` that lands on the wire after
  // `research-done` must not leave `state.error` set once the run has moved on to writing.
  it("end to end: a stream that ends research-done then error never sets state.error", () => {
    const events: ChatEvent[] = [
      PLANNED,
      { type: "research-done", runId: "run-1", sources: [] },
      ERROR,
    ];
    let state = IDLE_REVIEW;
    let runId: string | undefined;
    for (const event of events) {
      if (event.type === "research-done") runId = event.runId;
      const outcome = researchEventOutcome(event, runId !== undefined);
      if (outcome.apply) state = applyReviewEvent(state, event);
    }
    expect(state.error).toBeNull();
    expect(state.research?.done).toBe(true);
    expect(runId).toBe("run-1");
  });
});
