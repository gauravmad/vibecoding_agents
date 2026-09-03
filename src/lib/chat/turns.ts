import type { BuildPlan, PlannedQuery, ResearchSummary, Source } from "@/lib/chat/api";
import type { ChatEvent } from "@/lib/chat/sse";

/**
 * The conversation's state transitions, as pure functions.
 *
 * Extracted from the `applyEvent` closure inside `ChatSessionView.send()`, where they could not
 * be exercised without rendering a 657-line component against a live stream. The whole
 * behaviour of a turn — which bubble the text lands in, which id survives, which timestamp the
 * founder ends up seeing — was therefore untested.
 *
 * Two entry points, because a turn has two writers. SSE events arrive through
 * `applyChatEvent`; the reveal smoother's animation frames arrive through
 * `upsertStreamingTurn`. Keeping them apart is what stops the two racing over one bubble.
 *
 * `now` is injected rather than called directly, so a test can assert WHICH timestamp survives
 * a multi-frame stream — the one from when the reply started, not the latest frame.
 */

export type Turn = {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  /** ISO instant, rendered as IST. Optimistic turns stamp themselves and keep that stamp. */
  createdAt: string;
  /** True while deltas are still arriving, so the caret renders on this bubble only. */
  streaming?: boolean;
  /** The model's own reasoning, accumulated as `thought` deltas arrive. */
  thinking?: string;
  /** True once the first answer delta has arrived, so the reasoning block can collapse. */
  thinkingDone?: boolean;
  sources?: Source[];
  research?: ResearchSummary;
};

/**
 * A research run in progress, tracked separately from any one turn: the plan and its running
 * query statuses arrive before the turn that will eventually carry the synthesised answer.
 */
export type ActiveResearch = {
  runId: string;
  goal: string;
  queries: (PlannedQuery & { status: "pending" | "done" | "failed"; sourceCount: number })[];
  done: boolean;
};

export type ChatTurnsState = {
  turns: Turn[];
  plan: BuildPlan | null;
  /** Set only when the plan arrives mid-conversation, so the banner marks the moment. */
  planJustLanded: boolean;
  offered: boolean;
  error: string | null;
  research: ActiveResearch | null;
};

/** The two ids one send generates: the optimistic user turn, and the reply it expects. */
export type StreamIds = {
  optimisticId: string;
  assistantId: string;
};

/**
 * Add or update the assistant bubble from the smoother's visible prefix.
 *
 * `visible` is the FULL prefix that should be on screen, not a chunk, so this assigns rather
 * than appends. That is what keeps the updater pure — React StrictMode invokes every state
 * updater twice, and an accumulating updater doubles the reply.
 */
export function upsertStreamingTurn(
  turns: Turn[],
  assistantId: string,
  visible: string,
  now: () => string,
): Turn[] {
  if (turns.some((t) => t.id === assistantId)) {
    return turns.map((t) => (t.id === assistantId ? { ...t, content: visible } : t));
  }

  return [
    ...turns,
    {
      id: assistantId,
      role: "ASSISTANT",
      content: visible,
      // Stamped when the reply STARTS arriving. `message-complete` carries no createdAt of its
      // own, so this is the value that survives — and a long stream would otherwise land a
      // timestamp minutes after the founder watched it begin.
      createdAt: now(),
      streaming: true,
    },
  ];
}

/**
 * Find-or-create the streaming assistant turn and apply a patch to it.
 *
 * `thought` and `sources` both need this: either can arrive before the smoother has painted a
 * first visible character (a model that thinks for a while before saying anything), so neither
 * can assume `upsertStreamingTurn` has already created the bubble.
 */
export function withStreamingTurn(
  turns: Turn[],
  assistantId: string,
  now: () => string,
  patch: (turn: Turn) => Turn,
): Turn[] {
  if (turns.some((t) => t.id === assistantId)) {
    return turns.map((t) => (t.id === assistantId ? patch(t) : t));
  }

  return [
    ...turns,
    patch({
      id: assistantId,
      role: "ASSISTANT",
      content: "",
      createdAt: now(),
      streaming: true,
    }),
  ];
}

export function applyChatEvent(
  state: ChatTurnsState,
  event: ChatEvent,
  ids: StreamIds,
  now: () => string,
): ChatTurnsState {
  switch (event.type) {
    case "user-message":
      // The server's clock is the one every future reload will show, so adopting it now stops
      // the bubble quietly shifting by a minute the next time the page is opened.
      return {
        ...state,
        turns: state.turns.map((t) =>
          t.id === ids.optimisticId
            ? { ...t, id: event.message.id, createdAt: event.message.createdAt }
            : t,
        ),
      };

    /*
     * Deliberately inert, save for one thing.
     *
     * The smoother owns the visible text and reports it through `upsertStreamingTurn`. Writing
     * it here as well would give one bubble two writers racing at animation-frame cadence. The
     * one exception: the FIRST answer delta is also the signal that thinking has ended, so the
     * reasoning block can collapse instead of waiting for `message-complete`.
     */
    case "delta": {
      const turn = state.turns.find((t) => t.id === ids.assistantId);
      if (!turn?.thinking || turn.thinkingDone) return state;
      return {
        ...state,
        turns: state.turns.map((t) =>
          t.id === ids.assistantId ? { ...t, thinkingDone: true } : t,
        ),
      };
    }

    case "thought": {
      // Thoughts land on the streaming turn, which the smoother has usually created already; if
      // the model thinks before saying anything, this creates it.
      return {
        ...state,
        turns: withStreamingTurn(state.turns, ids.assistantId, now, (turn) => ({
          ...turn,
          thinking: (turn.thinking ?? "") + event.text,
          thinkingDone: false,
        })),
      };
    }

    case "sources": {
      return {
        ...state,
        turns: withStreamingTurn(state.turns, ids.assistantId, now, (turn) => ({
          ...turn,
          sources: event.sources,
        })),
      };
    }

    case "message-complete": {
      const started = state.turns.some((t) => t.id === ids.assistantId);
      return {
        ...state,
        turns: started
          ? state.turns.map((t) =>
              t.id === ids.assistantId
                ? {
                    ...t,
                    id: event.id,
                    content: event.content,
                    streaming: false,
                    // The backend always sends these three, `null` when a mode didn't produce
                    // one for this reply — in which case nothing streamed for it either, so
                    // falling back to what the turn already accumulated is a no-op in practice
                    // and keeps this deliberately null-tolerant rather than incidentally so.
                    thinking: event.thinking ?? t.thinking,
                    sources: event.sources ?? t.sources,
                    research: event.research ?? t.research,
                  }
                : t,
            )
          : // No deltas arrived at all, so there is no bubble to settle into. Without this the
            // founder's question sits there answered by nothing.
            [
              ...state.turns,
              {
                id: event.id,
                role: "ASSISTANT",
                content: event.content,
                createdAt: now(),
                // The backend always sends these three, `null` when a mode didn't produce one.
                // `Turn` keeps them optional, so `null` is coerced to `undefined` on the way in.
                thinking: event.thinking ?? undefined,
                sources: event.sources ?? undefined,
                research: event.research ?? undefined,
              },
            ],
      };
    }

    case "research-plan": {
      return {
        ...state,
        research: {
          runId: event.runId,
          goal: event.goal,
          queries: event.queries.map((q) => ({ ...q, status: "pending" as const, sourceCount: 0 })),
          done: false,
        },
      };
    }

    case "research-step": {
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
      return { ...state, research: { ...research, done: true } };
    }

    case "plan":
      return { ...state, plan: event.plan, planJustLanded: true };

    case "plan-offer":
      return { ...state, offered: true };

    /*
     * The trailing catch-up event, which fires on every turn once a plan exists.
     *
     * It must NOT set `planJustLanded`: that flag drives a banner announcing the plan's
     * arrival, and re-announcing it every turn would make the conversation feel stuck.
     */
    case "session":
      return event.session.plan ? { ...state, plan: event.session.plan } : state;

    case "error":
      return { ...state, error: event.message };
  }
}
