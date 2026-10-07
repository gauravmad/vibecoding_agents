"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";

import type { BuildPlan, ChatMessage, ChatSessionDetail, Modes } from "@/lib/chat/api";
import { readSseStream, type ChatEvent } from "@/lib/chat/sse";
import { normalisePlan } from "@/lib/chat/plan-shape";
import { createSmoothStream, type SmoothStream } from "@/lib/chat/smooth";
import {
  applyChatEvent,
  upsertStreamingTurn,
  type ActiveResearch,
  type ChatTurnsState,
  type StreamIds,
  type Turn,
} from "@/lib/chat/turns";
import { routes } from "@/lib/routes";

/**
 * The live conversation's state machine.
 *
 * Lifted out of `ChatSessionView`, which held it and the rendering in one 657-line file. The
 * transitions themselves are pure and live in `@/lib/chat/turns`; what remains here is the
 * imperative half that cannot be — fetch, the SSE loop, the reveal smoother, the abort
 * controller, and the one-shot opening question.
 *
 * It talks to `/api/chat/[sessionId]/*`, never to the Express API directly: the access token
 * lives server-side and must stay there.
 */

export type ChatSessionController = {
  turns: Turn[];
  plan: BuildPlan | null;
  planJustLanded: boolean;
  /** The most recent revision — a plan CHANGING, not first appearing. */
  planUpdate: { version: number; reason: string } | null;
  offered: boolean;
  planBusy: boolean;
  planError: string | null;
  planMissing: string[];
  input: string;
  setInput: (value: string) => void;
  busy: boolean;
  awaitingReply: boolean;
  empty: boolean;
  error: string | null;
  send: (content: string) => Promise<void>;
  stop: () => void;
  writePlan: () => Promise<void>;
  dismissOffer: () => void;
  modes: Modes;
  setMode: (key: keyof Modes, on: boolean) => void;
  research: ActiveResearch | null;
};

const nowIso = () => new Date().toISOString();

export function useChatSession(session: ChatSessionDetail): ChatSessionController {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [state, setState] = React.useState<ChatTurnsState>(() => ({
    turns: session.messages
      .filter((m): m is ChatMessage & { role: "USER" | "ASSISTANT" } => m.role !== "SYSTEM")
      .map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        createdAt: m.createdAt,
        // Carried straight from the persisted message, so a reload redraws the thinking block,
        // the sources footer and the research card exactly as they streamed — not just the
        // plain text. `Turn` keeps all three optional, so `null` is coerced to `undefined` here
        // the same way `applyChatEvent` already does for a live turn settling.
        thinking: m.thinking ?? undefined,
        sources: m.sources ?? undefined,
        research: m.research ?? undefined,
      })),
    plan: normalisePlan(session.plan),
    planJustLanded: false,
    offered: false,
    error: null,
    research: null,
    planUpdate: null,
  }));

  const [modes, setModes] = React.useState<Modes>(session.modes);
  const [planBusy, setPlanBusy] = React.useState(false);
  const [planError, setPlanError] = React.useState<string | null>(null);
  const [planMissing, setPlanMissing] = React.useState<string[]>([]);
  const [input, setInput] = React.useState("");
  const [sending, setSending] = React.useState(false);
  /**
   * True only for the gap between the send and the first sign of a reply.
   *
   * Deliberately its own flag rather than a condition derived from `sending` and the turns.
   * The derived version — "sending, and nothing is streaming" — went true a SECOND time the
   * moment `message-complete` cleared the streaming flag, because the request stays open after
   * that for the trailing `plan` and `session` events. The founder watched the finished reply
   * appear, then watched THINKING… come back underneath it for a few seconds and vanish again.
   */
  const [awaitingReply, setAwaitingReply] = React.useState(false);

  const abortRef = React.useRef<AbortController | null>(null);
  const smoothRef = React.useRef<SmoothStream | null>(null);
  /** Guards the opening question against React's double-effect in development. */
  const openedRef = React.useRef(false);

  // Leaving the page must not leave a model stream running and billing, nor an animation frame
  // scheduled against a component that no longer exists.
  React.useEffect(
    () => () => {
      abortRef.current?.abort();
      smoothRef.current?.cancel();
    },
    [],
  );

  const busy = sending;
  const empty = state.turns.length === 0;

  /**
   * Write the plan, because the founder asked for one.
   *
   * The backend re-reads the transcript and can still refuse — that is not a failure path to
   * swallow. A PLAN_NOT_READY comes back with what is outstanding, and showing it turns the
   * refusal into the next thing to talk about.
   */
  const writePlan = React.useCallback(async () => {
    if (planBusy) return;
    setPlanBusy(true);
    setPlanError(null);
    setPlanMissing([]);

    try {
      const response = await fetch(`/api/chat/${session.id}/plan`, { method: "POST" });
      const body = (await response.json().catch(() => null)) as
        | { plan?: BuildPlan; error?: { message?: string; details?: { missing?: string[] } } }
        | null;

      if (!response.ok || !body?.plan) {
        setPlanError(body?.error?.message ?? "Could not write the plan. Please try again.");
        setPlanMissing(body?.error?.details?.missing ?? []);
        return;
      }

      const plan = normalisePlan(body.plan);
      setState((prev) => ({ ...prev, plan, planJustLanded: true, offered: false }));
    } catch {
      setPlanError("Could not reach the server. Please try again.");
    } finally {
      setPlanBusy(false);
    }
  }, [planBusy, session.id]);

  const dismissOffer = React.useCallback(() => {
    setState((prev) => ({ ...prev, offered: false }));
    setPlanError(null);
    setPlanMissing([]);
  }, []);

  const stop = React.useCallback(() => {
    abortRef.current?.abort();
  }, []);

  /**
   * Flip one mode, optimistically, and persist it.
   *
   * Research implies Search: turning Research on forces Search on too, and Search cannot be
   * turned off while Research stays on — `ModeChips` renders that chip locked rather than
   * letting a click silently do nothing unexplained. No debounce: a click is a click, and the
   * PATCH is cheap enough to fire on every one.
   */
  const setMode = React.useCallback(
    (key: keyof Modes, on: boolean) => {
      if (key === "search" && !on && modes.research) return;

      const previous = modes;
      const next: Modes = { ...modes, [key]: on };
      if (key === "research" && on) next.search = true;

      setModes(next);

      fetch(`/api/chat/${session.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ modes: next }),
      })
        .then((response) => {
          if (!response.ok) throw new Error("mode update failed");
        })
        .catch(() => {
          setModes(previous);
          setState((prev) => ({ ...prev, error: "Could not update that setting. Please try again." }));
        });
    },
    [modes, session.id],
  );

  /**
   * The half of both requests that speak SSE.
   *
   * Reading the frames, handing each event to the reducer, and releasing the reader on
   * completion or abort are identical whether the stream in question is the research run or
   * the reply itself — only what a caller DOES with an individual event differs (the message
   * stream also feeds the reveal smoother; the research stream also watches for its run id).
   * `onEvent` is where that difference lives, so the loop itself is written once.
   */
  const consume = React.useCallback(
    async (
      body: ReadableStream<Uint8Array>,
      ids: StreamIds,
      onEvent?: (event: ChatEvent) => void,
    ): Promise<void> => {
      for await (const event of readSseStream(body)) {
        onEvent?.(event);
        setState((prev) => applyChatEvent(prev, event, ids, nowIso));
      }
    },
    [],
  );

  const send = React.useCallback(
    async (content: string) => {
      const text = content.trim();
      if (text.length === 0 || sending) return;

      setState((prev) => ({ ...prev, error: null }));
      setInput("");
      setSending(true);
      setAwaitingReply(true);

      // Optimistic: the founder's own words appear immediately. The id is replaced by the real
      // one when the server echoes it back, so a later re-render cannot duplicate the bubble.
      const optimisticId = `pending-${Date.now()}`;
      // Stamped here rather than left blank and filled in from the server echo: the bubble is
      // on screen for the whole round trip, and a timestamp that appears a second late draws
      // the eye to itself. Client and server clocks are close enough that nobody can tell the
      // difference at minute resolution, which is all this renders.
      const sentAt = nowIso();
      setState((prev) => ({
        ...prev,
        turns: [...prev.turns, { id: optimisticId, role: "USER", content: text, createdAt: sentAt }],
      }));

      const controller = new AbortController();
      abortRef.current = controller;

      // One stable id for the whole reply, so React reconciles a growing bubble rather than
      // remounting it on every chunk.
      const assistantId = `assistant-${Date.now()}`;
      const ids: StreamIds = { optimisticId, assistantId };

      /**
       * The model arrives in two or three coarse chunks after a long think, so deltas are fed
       * through a smoother rather than rendered raw. `visible` is the full prefix that should
       * be on screen, so `upsertStreamingTurn` assigns instead of accumulating — which is also
       * what keeps the updater pure.
       */
      // Distinguishes the two ways an abort can land. Before this flips, Stop has caught the
      // turn mid-research: nothing about it is persisted (the research request deliberately
      // does not save the message), so the founder must not be left staring at their own
      // optimistic bubble with no way to get the text back. Once it flips, the message POST is
      // in flight and the turn IS persisted server-side, so an abort there only needs to stop
      // the reply stream — the existing behaviour below is already correct for that case.
      let messagePosted = false;

      const smooth = createSmoothStream((visible) => {
        // The first painted character is the end of the wait, whatever else the stream is
        // still carrying. Clearing it here rather than on the raw `delta` event means the
        // indicator hands over to actual text rather than to an empty bubble.
        setAwaitingReply(false);
        setState((prev) => ({
          ...prev,
          turns: upsertStreamingTurn(prev.turns, assistantId, visible, nowIso),
        }));
      });
      smoothRef.current = smooth;

      try {
        /*
         * Research is two requests, and the founder's message belongs to the second.
         *
         * The first gathers notes and answers with a run id; only then is the turn sent, carrying
         * that id. If the research fails we do not strand the founder — the message still goes,
         * without it, and the error is shown alongside the reply rather than instead of it.
         */
        let researchRunId: string | undefined;
        if (modes.research) {
          /*
           * A run can take most of a minute, so a dropped connection here is the likeliest
           * failure of the whole turn — far likelier than one on the message request that
           * follows. It must not take the founder's message down with it: an AbortError still
           * has to escape (Stop must still stop the turn), but anything else is swallowed and
           * the send falls through to the message POST exactly as the !research.ok branch below
           * already does, un-researched rather than lost.
           */
          try {
            const research = await fetch(`/api/chat/${session.id}/research`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ content: text }),
              signal: controller.signal,
            });
            if (research.ok && research.body) {
              await consume(research.body, ids, (event) => {
                if (event.type === "research-done") researchRunId = event.runId;
              });
            } else {
              // Not consumed, so release it rather than leaving the connection open.
              await research.body?.cancel();
            }
          } catch (err) {
            if ((err as Error).name === "AbortError") throw err;
          }
        }

        messagePosted = true;
        const response = await fetch(`/api/chat/${session.id}/messages`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            content: text,
            modes,
            ...(researchRunId ? { researchRunId } : {}),
          }),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          const body = (await response.json().catch(() => null)) as
            | { error?: { message?: string } }
            | null;
          setState((prev) => ({
            ...prev,
            turns: prev.turns.filter((t) => t.id !== optimisticId),
            error: body?.error?.message ?? "Could not send that message. Please try again.",
          }));
          setInput(text); // hand the message back rather than losing what they typed
          return;
        }

        await consume(response.body, ids, (event) => {
          // The smoother is the only writer of visible text, so these two events reach it
          // directly; everything else is a pure transition.
          if (event.type === "delta") smooth.push(event.text);
          if (event.type === "message-complete") smooth.finish(event.content);
          // Thinking is also a sign of reply, not just the first visible character. Without
          // this, `awaitingReply` — and the generic "Thinking…" shimmer bubble it renders —
          // stayed true for as long as the model reasoned, stacking a second, contentless
          // "Thinking…" row underneath the real thinking block for the whole reasoning phase.
          if (event.type === "thought") setAwaitingReply(false);
        });
      } catch (err) {
        smooth.cancel();
        if ((err as Error).name === "AbortError") {
          if (!messagePosted) {
            // Stop landed during the research phase, before the message POST was ever issued.
            // Nothing was persisted, so the optimistic bubble is a lie if left on screen — pull
            // it back and hand the founder their words back rather than losing them to Stop.
            setState((prev) => ({
              ...prev,
              turns: prev.turns.filter((t) => t.id !== optimisticId),
            }));
            setInput(text);
          }
          // Once messagePosted, the turn is already persisted server-side; only the reply
          // stream was interrupted, and that needs no error and no restored input.
        } else {
          setState((prev) => ({
            ...prev,
            error: "The connection dropped. Your message was saved — try sending again.",
          }));
        }
      } finally {
        setSending(false);
        // Belt and braces for the paths the smoother never reached: a non-OK response, a
        // dropped connection, an abort. Leaving this set would strand THINKING… on screen.
        setAwaitingReply(false);
        abortRef.current = null;
        smoothRef.current = null;
        // The live research card is scoped to this send. Clearing it here — success, error, or
        // abort alike — is what stops a run that never reached `research-done` (Stop landing
        // mid-research) from leaving `ResearchCard` spinning under a turn that has already
        // settled or moved on.
        setState((prev) => (prev.research ? { ...prev, research: null } : prev));
        // The sidebar shows titles and progress; both may have changed during this turn.
        router.refresh();
      }
    },
    [sending, session.id, router, modes, consume],
  );

  /**
   * The opening question, carried from the workspace home as `?q=`.
   *
   * Sent from here rather than at creation time so it goes through the ordinary send path —
   * the one that persists the message, streams the reply and titles the session from it.
   *
   * `openedRef` is load-bearing: React runs effects twice in development, and without the
   * guard the founder's first question is asked, answered, and billed twice.
   *
   * The `?q=` is stripped with `history.replaceState`, NOT `router.replace`. A router
   * navigation re-renders this route, React remounts the component, and the unmount cleanup
   * aborts the fetch that was just started — the reply dies mid-flight, and because the catch
   * ignores AbortError it dies SILENTLY: the founder's question sits there with no answer and
   * no error. A history swap changes the address bar without telling the router anything.
   */
  React.useEffect(() => {
    const opening = searchParams.get("q");
    if (!opening || openedRef.current || state.turns.length > 0) return;

    /*
     * Deferred by a tick, and the cleanup cancels the SCHEDULE rather than the request.
     *
     * React runs effects twice in development — mount, unmount, mount. Starting the fetch
     * synchronously means the intermediate unmount runs the cleanup above, which aborts the
     * in-flight stream; the second effect run then finds `openedRef` already set and skips.
     *
     * A timeout inverts that: the fake unmount clears a pending timer instead of killing a
     * live request, and the real mount schedules it again.
     */
    const timer = window.setTimeout(() => {
      openedRef.current = true;
      window.history.replaceState(null, "", routes.planSession(session.id));
      void send(opening);
    }, 0);

    return () => window.clearTimeout(timer);
    // Deliberately runs once, on mount: this is an arrival action, not a reaction to state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    turns: state.turns,
    plan: state.plan,
    planJustLanded: state.planJustLanded,
    planUpdate: state.planUpdate,
    offered: state.offered,
    planBusy,
    planError,
    planMissing,
    input,
    setInput,
    busy,
    awaitingReply,
    empty,
    error: state.error,
    send,
    stop,
    writePlan,
    dismissOffer,
    modes,
    setMode,
    research: state.research,
  };
}
