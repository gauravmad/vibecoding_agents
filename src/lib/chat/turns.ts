import type { BuildPlan } from "@/lib/chat/api";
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
};

export type ChatTurnsState = {
  turns: Turn[];
  plan: BuildPlan | null;
  /** Set only when the plan arrives mid-conversation, so the banner marks the moment. */
  planJustLanded: boolean;
  offered: boolean;
  error: string | null;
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
     * Deliberately inert.
     *
     * The smoother owns the visible text and reports it through `upsertStreamingTurn`. Writing
     * it here as well would give one bubble two writers racing at animation-frame cadence.
     */
    case "delta":
      return state;

    case "message-complete": {
      const started = state.turns.some((t) => t.id === ids.assistantId);
      return {
        ...state,
        turns: started
          ? state.turns.map((t) =>
              t.id === ids.assistantId
                ? { ...t, id: event.id, content: event.content, streaming: false }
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
              },
            ],
      };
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
