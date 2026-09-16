import type { ChatEvent } from "@/lib/chat/sse";
import type { ActiveResearch } from "@/lib/chat/turns";

/**
 * The CTO review's state, as pure functions.
 *
 * The review is two requests — searches, then prose — so the button that starts it owns a small
 * machine rather than a boolean. That machine lives here, away from `ReviewRunner`, for the same
 * reason `turns.ts` exists: transitions that can only be exercised by rendering a component
 * against a live SSE stream are transitions nobody ever tests, and a run costs up to six billed
 * searches to watch by hand.
 *
 * Deliberately NOT part of `ChatTurnsState`. The runner is on the document page, which has no
 * transcript, no composer and no reducer to borrow; the two surfaces share the wire format
 * (`ChatEvent`) and nothing else. Threading review phases through the conversation's state would
 * couple a page to a reducer it never otherwise touches.
 */

export type ReviewPhase = "idle" | "researching" | "writing" | "done";

export type ReviewState = {
  phase: ReviewPhase;
  /** The live run, shaped for `ResearchCard` — the same card the conversation uses. */
  research: ActiveResearch | null;
  /** The review's markdown as it streams, shown until the document re-renders carrying it. */
  preview: string;
  error: string | null;
};

export const IDLE_REVIEW: ReviewState = {
  phase: "idle",
  research: null,
  preview: "",
  error: null,
};

/**
 * Is the stored review older than the plan it reviewed?
 *
 * `reviewVersion` is the plan version the review was written against, so anything other than the
 * current one means the plan has moved on and the review is arguing with a document that no
 * longer exists. A review with no version recorded at all is treated the same way: it cannot be
 * shown to be current, and offering a re-review is the recoverable answer.
 */
export function isReviewStale(session: {
  hasReview: boolean;
  reviewVersion: number | null;
  planVersion: number;
}): boolean {
  return session.hasReview && session.reviewVersion !== session.planVersion;
}

/**
 * What the button says, or `null` when it should not be offered at all.
 *
 * A current review gets NO button. The review is already on the page, re-running it spends up to
 * six billed searches to restate what the founder is looking at, and the plan's design language
 * only puts a `Re-review` in the toolbar "when the review is stale". Changing the plan is what
 * brings the button back, which is also the only thing that makes a new review say anything new.
 */
export function reviewCta(
  hasReview: boolean,
  stale: boolean,
): { label: string; title: string } | null {
  if (!hasReview) {
    return {
      label: "Review this plan",
      title: "Research the plan and write a CTO review into this document",
    };
  }
  if (stale) {
    return {
      label: "Re-review",
      title: "The review was written against an earlier version — write a new one",
    };
  }
  return null;
}

/**
 * One SSE event, applied.
 *
 * Both halves of the review stream through here: the research request emits
 * `research-plan`/`research-step`/`research-done`, the write request emits `delta`s and a final
 * `session`. Every other member of `ChatEvent` belongs to the conversation and is ignored — the
 * review shares the wire format, not the whole protocol.
 *
 * Pure, and appends rather than assigns for `delta` because the event carries a chunk. That is
 * still safe under StrictMode's double-invoked updaters: the same `state` and the same `event`
 * produce the same result twice, which is the property that matters.
 */
export function applyReviewEvent(state: ReviewState, event: ChatEvent): ReviewState {
  switch (event.type) {
    case "research-plan":
      return {
        ...state,
        phase: "researching",
        research: {
          runId: event.runId,
          goal: event.goal,
          queries: event.queries.map((q) => ({ ...q, status: "pending" as const, sourceCount: 0 })),
          done: false,
        },
      };

    case "research-step": {
      // The run id must match: a late event from an abandoned run must not tick a query off the
      // run the founder is actually watching.
      const research = state.research;
      if (!research || research.runId !== event.runId) return state;
      return {
        ...state,
        research: {
          ...research,
          queries: research.queries.map((q, i) =>
            i === event.index ? { ...q, status: event.status, sourceCount: event.sourceCount } : q,
          ),
        },
      };
    }

    case "research-done": {
      const research = state.research;
      if (!research || research.runId !== event.runId) return state;
      return { ...state, research: { ...research, done: true, sources: event.sources } };
    }

    case "delta":
      return { ...state, phase: "writing", preview: state.preview + event.text };

    // The review is stored, and the session it is stored on comes back with it. The document
    // itself is the place it belongs, so this only marks the run finished — the runner refreshes
    // the route, and the server re-renders the plan with the review inside it.
    case "session":
      return { ...state, phase: "done" };

    case "error": {
      // A run that faults never emits `research-done`, so settle the card here or it sits at
      // "Researching…" under an error message that has already explained why it stopped. Back to
      // idle: the button is how this is retried, and it cannot be retried while it is disabled.
      const research =
        state.research && !state.research.done ? { ...state.research, done: true } : state.research;
      return { ...state, phase: "idle", error: event.message, research };
    }

    default:
      return state;
  }
}

/**
 * What `ReviewRunner` should do with one event off the research stream: hand it to
 * `applyReviewEvent` at all, and whether it marks the run a genuine failure.
 *
 * Every event type but `error` is unconditional — always applied, never a failure. `error` is the
 * one case that depends on whether `research-done` has already arrived on this same stream:
 *
 *  - Before it: a real failure (every query came back empty, or the stream faulted outright) with
 *    nothing usable to write from. Applied normally — the reducer's own `error` case puts the
 *    message on screen and settles the run back to idle.
 *  - After it: `chat.research.ts` on the backend marks the run DONE in the database and only THEN
 *    yields `research-done`, so by the time this event reaches the client the searches genuinely
 *    finished and are already stored under `runId`. A trailing `error` past that point is the
 *    stream controller's own deadline check firing in the gap before the generator's last
 *    `next()` returns — a plumbing artifact of a run that succeeded, not a failure of it. NOT
 *    applied: doing so would set `state.error` while the caller still proceeds to the write half,
 *    leaving an error banner on screen under "Writing the review…" for a run that worked.
 */
export function researchEventOutcome(
  event: ChatEvent,
  researchSucceeded: boolean,
): { apply: boolean; failed: boolean } {
  if (event.type !== "error") return { apply: true, failed: false };
  if (researchSucceeded) return { apply: false, failed: false };
  return { apply: true, failed: true };
}
