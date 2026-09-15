import { describe, expect, it } from "vitest";

import type { ChatSession } from "@/lib/chat/api";
import {
  applyChatEvent,
  upsertStreamingTurn,
  type ChatTurnsState,
  type StreamIds,
} from "@/lib/chat/turns";

const IDS: StreamIds = { optimisticId: "pending-1", assistantId: "assistant-1" };
const NOW = () => "2026-09-02T10:00:00.000Z";

const base: ChatTurnsState = {
  turns: [
    { id: "pending-1", role: "USER", content: "hi", createdAt: "2026-09-02T09:59:00.000Z" },
  ],
  plan: null,
  planJustLanded: false,
  offered: false,
  error: null,
  research: null,
  planUpdate: null,
};

/** A session as the trailing `session` event carries it. */
function sessionWith(plan: ChatSession["plan"]): ChatSession {
  return {
    id: "s1",
    title: "Untitled",
    status: "ACTIVE",
    planReady: plan !== null,
    tier: null,
    stack: null,
    plan,
    messageCount: 2,
    createdAt: "2026-09-02T09:00:00.000Z",
    lastMessageAt: null,
    pinnedAt: null,
    modes: { search: false, think: false, research: false },
    planVersion: 1,
    hasReview: false,
    reviewVersion: null,
  };
}

describe("applyChatEvent", () => {
  it("adopts the server's id and timestamp for the optimistic user turn", () => {
    const next = applyChatEvent(
      base,
      {
        type: "user-message",
        message: { id: "real-1", content: "hi", createdAt: "2026-09-02T09:59:30.000Z" },
      },
      IDS,
      NOW,
    );
    expect(next.turns[0].id).toBe("real-1");
    expect(next.turns[0].createdAt).toBe("2026-09-02T09:59:30.000Z");
  });

  /*
   * The smoother owns the visible text, so a delta must not touch state — otherwise the
   * reveal animation and the reducer both write the same bubble and race over it.
   */
  it("leaves state untouched on delta, because the smoother owns the visible text", () => {
    const next = applyChatEvent(base, { type: "delta", text: "hel" }, IDS, NOW);
    expect(next).toBe(base);
  });

  it("settles the streamed bubble onto the authoritative text and persisted id", () => {
    const streaming: ChatTurnsState = {
      ...base,
      turns: [
        ...base.turns,
        { id: "assistant-1", role: "ASSISTANT", content: "hel", createdAt: NOW(), streaming: true },
      ],
    };
    const next = applyChatEvent(
      streaming,
      {
        type: "message-complete",
        id: "real-2",
        content: "hello",
        thinking: null,
        sources: null,
        research: null,
        modes: { search: false, think: false, research: false },
      },
      IDS,
      NOW,
    );
    expect(next.turns[1]).toMatchObject({ id: "real-2", content: "hello", streaming: false });
  });

  /*
   * A reply that produced no deltas at all has no bubble to settle into. Without this branch
   * the founder's question sits there answered by nothing.
   */
  it("creates the assistant turn when message-complete arrives with no deltas before it", () => {
    const next = applyChatEvent(
      base,
      {
        type: "message-complete",
        id: "real-2",
        content: "hello",
        thinking: null,
        sources: null,
        research: null,
        modes: { search: false, think: false, research: false },
      },
      IDS,
      NOW,
    );
    expect(next.turns).toHaveLength(2);
    expect(next.turns[1]).toMatchObject({ id: "real-2", content: "hello", role: "ASSISTANT" });
    expect(next.turns[1].streaming).toBeFalsy();
  });

  it("records an arriving plan and marks the moment", () => {
    const next = applyChatEvent(base, { type: "plan", plan: { title: "x" } }, IDS, NOW);
    expect(next.plan).toEqual({ title: "x" });
    expect(next.planJustLanded).toBe(true);
  });

  it("raises the offer", () => {
    expect(applyChatEvent(base, { type: "plan-offer" }, IDS, NOW).offered).toBe(true);
  });

  /*
   * The trailing catch-up event fires on every turn once a plan exists, so it must not
   * re-announce a plan the founder already watched arrive.
   */
  it("adopts a plan from the session event without marking it as just landed", () => {
    const next = applyChatEvent(
      base,
      { type: "session", session: sessionWith({ title: "y" }) },
      IDS,
      NOW,
    );
    expect(next.plan).toEqual({ title: "y" });
    expect(next.planJustLanded).toBe(false);
  });

  it("ignores a session event carrying no plan", () => {
    const withPlan: ChatTurnsState = { ...base, plan: { title: "keep" } };
    const next = applyChatEvent(
      withPlan,
      { type: "session", session: sessionWith(null) },
      IDS,
      NOW,
    );
    expect(next.plan).toEqual({ title: "keep" });
  });

  it("surfaces an error event", () => {
    expect(applyChatEvent(base, { type: "error", message: "boom" }, IDS, NOW).error).toBe("boom");
  });
});

describe("upsertStreamingTurn", () => {
  it("creates the assistant bubble on the first painted frame", () => {
    const turns = upsertStreamingTurn(base.turns, "assistant-1", "he", NOW);
    expect(turns).toHaveLength(2);
    expect(turns[1]).toMatchObject({ id: "assistant-1", content: "he", streaming: true });
  });

  /*
   * The smoother passes the full visible prefix, so the updater assigns rather than
   * accumulates — which is also what keeps it pure under React StrictMode, where every state
   * updater is invoked twice.
   */
  it("assigns the full visible prefix rather than accumulating it", () => {
    const once = upsertStreamingTurn(base.turns, "assistant-1", "he", NOW);
    const twice = upsertStreamingTurn(once, "assistant-1", "hell", NOW);
    expect(twice).toHaveLength(2);
    expect(twice[1].content).toBe("hell");
  });

  it("keeps the timestamp from when the reply started, not the latest frame", () => {
    const once = upsertStreamingTurn(
      base.turns,
      "assistant-1",
      "he",
      () => "2026-09-02T10:00:00.000Z",
    );
    const twice = upsertStreamingTurn(
      once,
      "assistant-1",
      "hello",
      () => "2026-09-02T10:05:00.000Z",
    );
    expect(twice[1].createdAt).toBe("2026-09-02T10:00:00.000Z");
  });
});

describe("applyChatEvent — intelligence events", () => {
  const ids = IDS;
  const now = NOW;

  /** A state that already holds a streaming assistant turn, so thought/sources land on it. */
  function base(): ChatTurnsState {
    return {
      turns: [
        { id: "pending-1", role: "USER", content: "hi", createdAt: "2026-09-02T09:59:00.000Z" },
        { id: ids.assistantId, role: "ASSISTANT", content: "", createdAt: now(), streaming: true },
      ],
      plan: null,
      planJustLanded: false,
      offered: false,
      error: null,
      research: null,
      planUpdate: null,
    };
  }

  /** A state with no assistant turn at all — the shape a research-only reply starts from. */
  function noAssistantTurn(): ChatTurnsState {
    return {
      turns: [
        { id: "pending-1", role: "USER", content: "hi", createdAt: "2026-09-02T09:59:00.000Z" },
      ],
      plan: null,
      planJustLanded: false,
      offered: false,
      error: null,
      research: null,
      planUpdate: null,
    };
  }

  it("accumulates thought deltas on the streaming turn", () => {
    let state = base();
    state = applyChatEvent(state, { type: "thought", text: "First " }, ids, now);
    state = applyChatEvent(state, { type: "thought", text: "then." }, ids, now);
    const turn = state.turns.find((t) => t.id === ids.assistantId);
    expect(turn?.thinking).toBe("First then.");
    expect(turn?.thinkingDone).toBe(false);
  });

  it("marks thinking done when the first answer delta arrives", () => {
    let state = applyChatEvent(base(), { type: "thought", text: "Hmm" }, ids, now);
    state = applyChatEvent(state, { type: "delta", text: "Answer" }, ids, now);
    expect(state.turns.find((t) => t.id === ids.assistantId)?.thinkingDone).toBe(true);
  });

  /*
   * `thinkingMs` is the exact figure `ThinkingBlock` renders as "Thought for Ns" once it
   * collapses — now, minus the instant the turn was stamped when the first `thought` event
   * created it. Two different clocks here, the way `upsertStreamingTurn`'s own timestamp test
   * does it, so the test can assert an actual elapsed duration rather than always-zero.
   */
  it("records the exact thinking duration in thinkingMs on the delta that ends thinking", () => {
    let state = applyChatEvent(
      base(),
      { type: "thought", text: "Hmm" },
      ids,
      () => "2026-09-02T10:00:00.000Z",
    );
    state = applyChatEvent(
      state,
      { type: "delta", text: "Answer" },
      ids,
      () => "2026-09-02T10:00:04.500Z",
    );
    expect(state.turns.find((t) => t.id === ids.assistantId)?.thinkingMs).toBe(4500);
  });

  it("does not overwrite thinkingMs on a later delta once thinking has already ended", () => {
    let state = applyChatEvent(
      base(),
      { type: "thought", text: "Hmm" },
      ids,
      () => "2026-09-02T10:00:00.000Z",
    );
    state = applyChatEvent(
      state,
      { type: "delta", text: "Ans" },
      ids,
      () => "2026-09-02T10:00:04.500Z",
    );
    // A second delta, much later, must not restamp the duration — thinking already ended.
    state = applyChatEvent(
      state,
      { type: "delta", text: "wer" },
      ids,
      () => "2026-09-02T10:00:30.000Z",
    );
    expect(state.turns.find((t) => t.id === ids.assistantId)?.thinkingMs).toBe(4500);
  });

  it("carries thinkingMs through message-complete onto the settled turn", () => {
    let state = applyChatEvent(
      base(),
      { type: "thought", text: "Hmm" },
      ids,
      () => "2026-09-02T10:00:00.000Z",
    );
    state = applyChatEvent(
      state,
      { type: "delta", text: "Answer" },
      ids,
      () => "2026-09-02T10:00:02.000Z",
    );
    state = applyChatEvent(
      state,
      {
        type: "message-complete",
        id: "m1",
        content: "Answer",
        thinking: "Hmm",
        sources: null,
        research: null,
        modes: { search: false, think: true, research: false },
      },
      ids,
      now,
    );
    const turn = state.turns.at(-1)!;
    expect(turn.id).toBe("m1");
    expect(turn.thinkingMs).toBe(2000);
  });

  it("attaches sources to the streaming turn", () => {
    const sources = [{ n: 1, title: "T", url: "https://a.example", domain: "a.example" }];
    const state = applyChatEvent(base(), { type: "sources", sources, queries: ["q"] }, ids, now);
    expect(state.turns.find((t) => t.id === ids.assistantId)?.sources).toEqual(sources);
  });

  it("message-complete settles thinking, sources and research onto the real turn", () => {
    const sources = [{ n: 1, title: "T", url: "https://a.example", domain: "a.example" }];
    const research = { runId: "r1", goal: "g", queries: [{ q: "a", why: "b", status: "done" as const, sourceCount: 1 }] };
    let state = applyChatEvent(base(), { type: "thought", text: "Hmm" }, ids, now);
    state = applyChatEvent(state, { type: "delta", text: "Answer" }, ids, now);
    state = applyChatEvent(
      state,
      { type: "message-complete", id: "m1", content: "Answer [1]", thinking: "Hmm", sources, research, modes: { search: true, think: true, research: true } },
      ids,
      now,
    );
    const turn = state.turns.at(-1)!;
    expect(turn.id).toBe("m1");
    expect(turn.streaming).toBeFalsy();
    expect(turn.thinking).toBe("Hmm");
    expect(turn.sources).toEqual(sources);
    expect(turn.research).toEqual(research);
  });

  /*
   * A research-only reply: no `thought` or `delta` ever streamed (the model answered from the
   * research notes without narrating), so `message-complete` is the very first event to mention
   * this turn at all. Without the "no deltas arrived" branch carrying `sources`/`research`, a
   * research answer would land with an empty reasoning block and no citations.
   */
  it("settles sources and research onto a freshly appended turn when no deltas ever streamed", () => {
    const sources = [{ n: 1, title: "T", url: "https://a.example", domain: "a.example" }];
    const research = { runId: "r1", goal: "g", queries: [{ q: "a", why: "b", status: "done" as const, sourceCount: 1 }] };
    const state = applyChatEvent(
      noAssistantTurn(),
      {
        type: "message-complete",
        id: "m1",
        content: "Answer [1]",
        thinking: null,
        sources,
        research,
        modes: { search: true, think: false, research: true },
      },
      ids,
      now,
    );
    const turn = state.turns.at(-1)!;
    expect(turn.id).toBe("m1");
    expect(turn.streaming).toBeFalsy();
    expect(turn.thinking).toBeUndefined();
    expect(turn.sources).toEqual(sources);
    expect(turn.research).toEqual(research);
  });

  it("research-plan opens an active run with every query pending", () => {
    const state = applyChatEvent(
      base(),
      { type: "research-plan", runId: "r1", goal: "decide", queries: [{ q: "a", why: "x" }, { q: "b", why: "y" }] },
      ids,
      now,
    );
    expect(state.research).toEqual({
      runId: "r1",
      goal: "decide",
      queries: [
        { q: "a", why: "x", status: "pending", sourceCount: 0 },
        { q: "b", why: "y", status: "pending", sourceCount: 0 },
      ],
      done: false,
    });
  });

  it("research-step settles one query by index and leaves the others", () => {
    let state = applyChatEvent(
      base(),
      { type: "research-plan", runId: "r1", goal: "g", queries: [{ q: "a", why: "x" }, { q: "b", why: "y" }] },
      ids,
      now,
    );
    state = applyChatEvent(state, { type: "research-step", runId: "r1", index: 1, status: "failed", sourceCount: 0 }, ids, now);
    expect(state.research?.queries.map((q) => q.status)).toEqual(["pending", "failed"]);
  });

  it("ignores a research-step for a run that is not the active one", () => {
    let state = applyChatEvent(base(), { type: "research-plan", runId: "r1", goal: "g", queries: [{ q: "a", why: "x" }] }, ids, now);
    state = applyChatEvent(state, { type: "research-step", runId: "other", index: 0, status: "done", sourceCount: 3 }, ids, now);
    expect(state.research?.queries[0]!.status).toBe("pending");
  });

  it("research-done marks the run complete", () => {
    let state = applyChatEvent(base(), { type: "research-plan", runId: "r1", goal: "g", queries: [{ q: "a", why: "x" }] }, ids, now);
    state = applyChatEvent(state, { type: "research-done", runId: "r1", sources: [] }, ids, now);
    expect(state.research?.done).toBe(true);
  });

  /*
   * Found live, in browser verification: a research answer's `message-complete` carries its own
   * `sources` as `[]` — the reply is synthesised from research notes, with no second live
   * grounding call of its own — even though its `[n]` markers index straight into the pool
   * `research-done` already reported. Without this fallback those markers had no source list to
   * resolve against, so `citationHref` returned null for every one of them and every marker
   * rendered as plain, unlinked text.
   */
  it("falls back to the research run's source pool when a research reply's own sources come back empty", () => {
    const researchSources = [
      { n: 1, title: "A", url: "https://a.example", domain: "a.example" },
      { n: 4, title: "B", url: "https://b.example", domain: "b.example" },
    ];
    let state = applyChatEvent(
      base(),
      { type: "research-plan", runId: "r1", goal: "g", queries: [{ q: "a", why: "x" }] },
      ids,
      now,
    );
    state = applyChatEvent(state, { type: "research-done", runId: "r1", sources: researchSources }, ids, now);
    const research = { runId: "r1", goal: "g", queries: [{ q: "a", why: "x", status: "done" as const, sourceCount: 2 }] };
    state = applyChatEvent(
      state,
      {
        type: "message-complete",
        id: "m1",
        content: "Costs average $500/mo [1, 4].",
        thinking: null,
        sources: [], // exactly what the backend actually sends for a research-linked reply
        research,
        modes: { search: true, think: false, research: true },
      },
      ids,
      now,
    );
    expect(state.turns.at(-1)?.sources).toEqual(researchSources);
  });

  it("does not apply the research fallback to a reply with no research summary of its own", () => {
    let state = applyChatEvent(
      base(),
      { type: "research-plan", runId: "r1", goal: "g", queries: [{ q: "a", why: "x" }] },
      ids,
      now,
    );
    state = applyChatEvent(
      state,
      { type: "research-done", runId: "r1", sources: [{ n: 1, title: "A", url: "https://a.example", domain: "a.example" }] },
      ids,
      now,
    );
    // An ordinary (non-research) reply that happens to land while `state.research` is still
    // sitting there from an earlier run must not inherit that run's sources.
    state = applyChatEvent(
      state,
      {
        type: "message-complete",
        id: "m1",
        content: "Plain answer, no citations.",
        thinking: null,
        sources: [],
        research: null,
        modes: { search: false, think: false, research: false },
      },
      ids,
      now,
    );
    expect(state.turns.at(-1)?.sources).toEqual([]);
  });

  it("ignores a research-done for a run that is not the active one", () => {
    let state = applyChatEvent(base(), { type: "research-plan", runId: "r1", goal: "g", queries: [{ q: "a", why: "x" }] }, ids, now);
    state = applyChatEvent(state, { type: "research-done", runId: "other", sources: [] }, ids, now);
    expect(state.research?.done).toBe(false);
  });

  /*
   * Every query failing, or the run faulting outright, ends the stream with `error` instead of
   * `research-done`. `ResearchCard` renders while `research && !research.done`, so without this
   * the card is left "Researching…" forever, underneath the answer that has since arrived.
   */
  it("settles an in-flight research run when the stream ends in error", () => {
    let state = applyChatEvent(
      base(),
      { type: "research-plan", runId: "r1", goal: "g", queries: [{ q: "a", why: "x" }] },
      ids,
      now,
    );
    state = applyChatEvent(state, { type: "error", message: "every query failed" }, ids, now);
    expect(state.research?.done).toBe(true);
    expect(state.error).toBe("every query failed");
  });

  it("leaves an already-settled research run unaffected by a later error", () => {
    let state = applyChatEvent(
      base(),
      { type: "research-plan", runId: "r1", goal: "g", queries: [{ q: "a", why: "x" }] },
      ids,
      now,
    );
    const sources = [{ n: 1, title: "A", url: "https://a.example", domain: "a.example" }];
    state = applyChatEvent(state, { type: "research-done", runId: "r1", sources }, ids, now);
    const settled = state.research;
    state = applyChatEvent(state, { type: "error", message: "boom" }, ids, now);
    expect(state.research).toEqual(settled);
    expect(state.research?.done).toBe(true);
  });

  /*
   * `research` on state can be left over from a PRIOR run once run ids stop lining up — Phase 4
   * introduces a second concurrent producer. `settledSources` must not hand this reply another
   * run's source pool just because both happen to carry a research summary.
   */
  it("does not fall back to a mismatched run's source pool", () => {
    let state = applyChatEvent(
      base(),
      { type: "research-plan", runId: "r1", goal: "g", queries: [{ q: "a", why: "x" }] },
      ids,
      now,
    );
    state = applyChatEvent(
      state,
      { type: "research-done", runId: "r1", sources: [{ n: 1, title: "A", url: "https://a.example", domain: "a.example" }] },
      ids,
      now,
    );
    const research = { runId: "r2", goal: "g2", queries: [{ q: "a", why: "x", status: "done" as const, sourceCount: 0 }] };
    state = applyChatEvent(
      state,
      {
        type: "message-complete",
        id: "m1",
        content: "Answer citing [1].",
        thinking: null,
        sources: [],
        research,
        modes: { search: true, think: false, research: true },
      },
      ids,
      now,
    );
    expect(state.turns.at(-1)?.sources).toEqual([]);
  });

  it("records a plan update and adopts the new plan", () => {
    const state = applyChatEvent(
      base(),
      { type: "plan-updated", plan: { title: "Revised" }, version: 3, reason: "dropped payments from P0" },
      ids,
      now,
    );
    expect(state.plan).toEqual({ title: "Revised" });
    expect(state.planUpdate).toEqual({ version: 3, reason: "dropped payments from P0" });
    // A revision is not the same event as a plan first landing — the banner must not fire again.
    expect(state.planJustLanded).toBe(false);
  });

  it("keeps only the most recent plan update", () => {
    let state = applyChatEvent(base(), { type: "plan-updated", plan: { title: "A" }, version: 2, reason: "first" }, ids, now);
    state = applyChatEvent(state, { type: "plan-updated", plan: { title: "B" }, version: 3, reason: "second" }, ids, now);
    expect(state.planUpdate).toEqual({ version: 3, reason: "second" });
  });
});
