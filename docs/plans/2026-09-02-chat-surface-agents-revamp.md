# Chat Surface Agents Revamp — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the AI CTO chat surface on the vendored `components/agents` library while keeping the Nexus theme, and extract its SSE state machine into a pure, tested reducer.

**Architecture:** `chat-session-view.tsx` (657 lines) currently holds an SSE state machine and its rendering together. The state transitions move to a pure reducer in `src/lib/chat/turns.ts` (testable under the existing node-only vitest setup), the imperative stream plumbing moves to a `useChatSession` hook, and the view becomes a thin composition over `agents/message-scroller`, `agents/message`, `agents/prompt-input`, `agents/streaming-response` and `agents/approval-card`. No agents component is forked; Nexus identity travels as `className`.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind v4, `motion` 13, vitest (node environment), the vendored beui.dev `components/agents` + `components/motion`.

**Spec:** `docs/specs/2026-09-02-chat-surface-agents-revamp.md`

## Global Constraints

- **Scope is the chat surface only.** Do not modify `app-sidebar`, `topbar`, `workspace-home`, `dashboard-overview`, any route under `src/app/`, or anything in `ai_cto_backend`.
- **No backend change.** `plan-offer` is already emitted and already handled.
- **Do not fork any file under `src/components/agents/` or `src/components/motion/`** — except Task 1, which repairs a broken import. Nexus styling is applied from the outside via `className`.
- **Tests are node-environment and component-free.** `vitest.config.ts` sets `environment: "node"` and `include: ["src/**/*.test.ts"]` — `.test.tsx` is not collected, and neither jsdom nor `@testing-library/*` is installed. Do not add them. Only pure logic in `src/lib/**` gets unit tests; components are verified in a real browser.
- **`npx tsc --noEmit` must be clean** at the end of every task.
- **The existing suite must stay green:** 46 tests across 6 files.
- **Chat column width is `max-w-5xl`** on BOTH the transcript content column and the composer wrapper. They must stay equal or the composer stops lining up under the messages.
- Nexus classes to preserve: `nexus-bubble-user` (user bubble), `nexus-animated-border` (composer wrapper), `nexus-btn-3d` (send button), `nexus-md-streaming` (assistant markdown while streaming).
- Commit after every task.

---

## File Structure

| File | Responsibility |
| --- | --- |
| `src/components/motion/text-shimmer.tsx` | *(fix)* import its constants from `@/lib/text-shimmer` |
| `src/lib/chat/turns.ts` | **new** — `Turn`, `ChatTurnsState`, pure `applyChatEvent`, pure `upsertStreamingTurn` |
| `src/lib/chat/turns.test.ts` | **new** — reducer tests |
| `src/lib/chat/use-chat-session.ts` | **new** — fetch/SSE/smoothing/abort, driving the reducer |
| `src/components/chat/session/transcript.tsx` | **new** — message list on agents primitives |
| `src/components/chat/session/composer.tsx` | **new** — `PromptInput` in the Nexus skin |
| `src/components/chat/session/plan-approval.tsx` | **new** — `ApprovalCard` bound to `plan-offer` |
| `src/components/chat/chat-session-view.tsx` | *(shrinks)* thin composition |
| `src/components/chat/plan-card.tsx` | *(modify)* `PlanCard` gains an `AgentDisclosure`; `PlanOffer` retired |

---

### Task 0: Commit the vendored library as it arrived

Discovered at execution time, not planning time. The whole library is untracked:
`components/agents/`, `components/motion/`, `lib/ease.ts`, `lib/favicon.ts`, `lib/hooks/`,
`lib/text-shimmer.ts`, `lib/touch.ts`, plus the `shiki` dependency and the `@beui` registry
entry in `components.json`.

Without this, Task 1 commits `text-shimmer.tsx` on its own and orphans it from the
`lib/text-shimmer.ts` it imports. Vendoring it first also keeps the history honest: what
arrived, then what was wrong with it.

**Files:**
- Add: all untracked paths above, `components.json`, `package.json`, `package-lock.json`

- [ ] **Step 1: Confirm nothing unrelated is swept in**

Run: `git status --short`
Expected: exactly the paths named above and nothing else. Anything unexpected gets excluded.

- [ ] **Step 2: Commit, broken import and all**

```bash
git add components.json package.json package-lock.json         src/components/agents src/components/motion         src/lib/ease.ts src/lib/favicon.ts src/lib/hooks         src/lib/text-shimmer.ts src/lib/touch.ts
git commit -m "Vendor the beui agents and motion components"
```

The repo does not typecheck at this commit. That is deliberate and Task 1 is the fix — a
vendoring commit should record what was pulled in, not a doctored version of it.

---

### Task 1: Repair the vendored text-shimmer import

The library does not compile. `src/components/motion/text-shimmer.tsx` imports `TEXT_SHIMMER_CLASS_NAME`, `TEXT_SHIMMER_KEYFRAMES` and `textShimmerStyle` from **itself** instead of from `@/lib/text-shimmer`, which exists and exports all three. Five TypeScript errors. `loading-states/thinking-shimmer.tsx` depends on this file, so nothing else can proceed.

**Files:**
- Modify: `src/components/motion/text-shimmer.tsx:3-7`

**Interfaces:**
- Consumes: `src/lib/text-shimmer.ts` — `TEXT_SHIMMER_KEYFRAMES: string`, `TEXT_SHIMMER_CLASS_NAME: string`, `textShimmerStyle(duration: number): CSSProperties`
- Produces: a compiling `TextShimmer` component; `npx tsc --noEmit` clean

- [ ] **Step 1: Confirm the failure first**

Run: `npx tsc --noEmit`

Expected: 5 errors, all in `src/components/motion/text-shimmer.tsx`, beginning with
`error TS2303: Circular definition of import alias 'TEXT_SHIMMER_CLASS_NAME'`.

- [ ] **Step 2: Fix the import source**

In `src/components/motion/text-shimmer.tsx`, change the import that currently reads
`} from "@/components/motion/text-shimmer";` to point at the library module:

```tsx
import {
  TEXT_SHIMMER_CLASS_NAME,
  TEXT_SHIMMER_KEYFRAMES,
  textShimmerStyle,
} from "@/lib/text-shimmer";
```

Change nothing else in the file.

- [ ] **Step 3: Verify the repo compiles**

Run: `npx tsc --noEmit`
Expected: no output (exit 0).

- [ ] **Step 4: Verify the existing suite is untouched**

Run: `npx vitest run`
Expected: `Test Files 6 passed (6)`, `Tests 46 passed (46)`.

- [ ] **Step 5: Commit**

```bash
git add src/components/motion/text-shimmer.tsx
git commit -m "Fix text-shimmer importing its constants from itself

The vendored component imported TEXT_SHIMMER_CLASS_NAME, TEXT_SHIMMER_KEYFRAMES
and textShimmerStyle from its own path rather than from lib/text-shimmer, so the
repo did not typecheck at all. thinking-shimmer depends on it."
```

---

### Task 2: Extract the turn reducer as pure, tested logic

The SSE state transitions currently live in the `applyEvent` closure inside `send()` (`chat-session-view.tsx:281-342`), where they cannot be tested without rendering a 657-line component. They move to a pure function.

Two functions, because the stream has two writers: SSE events, and the smoother's animation callback.

**Files:**
- Create: `src/lib/chat/turns.ts`
- Test: `src/lib/chat/turns.test.ts`

**Interfaces:**
- Consumes: `ChatEvent` from `@/lib/chat/sse`, `BuildPlan` from `@/lib/chat/api`
- Produces:
  - `type Turn = { id: string; role: "USER" | "ASSISTANT"; content: string; createdAt: string; streaming?: boolean }`
  - `type ChatTurnsState = { turns: Turn[]; plan: BuildPlan | null; planJustLanded: boolean; offered: boolean; error: string | null }`
  - `type StreamIds = { optimisticId: string; assistantId: string }`
  - `applyChatEvent(state: ChatTurnsState, event: ChatEvent, ids: StreamIds, now: () => string): ChatTurnsState`
  - `upsertStreamingTurn(turns: Turn[], assistantId: string, visible: string, now: () => string): Turn[]`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/chat/turns.test.ts`:

```ts
import { describe, expect, it } from "vitest";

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
};

describe("applyChatEvent", () => {
  it("adopts the server's id and timestamp for the optimistic user turn", () => {
    const next = applyChatEvent(
      base,
      { type: "user-message", message: { id: "real-1", content: "hi", createdAt: "2026-09-02T09:59:30.000Z" } },
      IDS,
      NOW,
    );
    expect(next.turns[0].id).toBe("real-1");
    expect(next.turns[0].createdAt).toBe("2026-09-02T09:59:30.000Z");
  });

  /*
   * The smoother owns the visible text, so a delta must not touch state — otherwise the
   * reveal animation and the reducer both write the same bubble and race.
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
      { type: "message-complete", id: "real-2", content: "hello" },
      IDS,
      NOW,
    );
    expect(next.turns[1]).toMatchObject({ id: "real-2", content: "hello", streaming: false });
  });

  /*
   * A reply that produced no deltas at all has no bubble to settle into. Without this the
   * founder's question sits there answered by nothing.
   */
  it("creates the assistant turn when message-complete arrives with no deltas before it", () => {
    const next = applyChatEvent(
      base,
      { type: "message-complete", id: "real-2", content: "hello" },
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

  /* The trailing session event must not re-announce a plan the founder already saw. */
  it("adopts a plan from the session event without marking it as just landed", () => {
    const next = applyChatEvent(
      base,
      { type: "session", session: { plan: { title: "y" } } } as never,
      IDS,
      NOW,
    );
    expect(next.plan).toEqual({ title: "y" });
    expect(next.planJustLanded).toBe(false);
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
   * accumulates — which is also what keeps it pure under React StrictMode.
   */
  it("assigns the full visible prefix rather than accumulating it", () => {
    const once = upsertStreamingTurn(base.turns, "assistant-1", "he", NOW);
    const twice = upsertStreamingTurn(once, "assistant-1", "hell", NOW);
    expect(twice).toHaveLength(2);
    expect(twice[1].content).toBe("hell");
  });

  it("keeps the timestamp from when the reply started, not the latest frame", () => {
    const once = upsertStreamingTurn(base.turns, "assistant-1", "he", () => "2026-09-02T10:00:00.000Z");
    const twice = upsertStreamingTurn(once, "assistant-1", "hello", () => "2026-09-02T10:05:00.000Z");
    expect(twice[1].createdAt).toBe("2026-09-02T10:00:00.000Z");
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/lib/chat/turns.test.ts`
Expected: FAIL — `Failed to resolve import "@/lib/chat/turns"`.

- [ ] **Step 3: Write the reducer**

Create `src/lib/chat/turns.ts`:

```ts
import type { BuildPlan } from "@/lib/chat/api";
import type { ChatEvent } from "@/lib/chat/sse";

/**
 * The conversation's state transitions, as pure functions.
 *
 * Extracted from the `applyEvent` closure inside `ChatSessionView.send()`, where they could
 * not be exercised without rendering a 657-line component against a live stream. The whole
 * behaviour of a turn — which bubble the text lands in, which id survives, which timestamp
 * the founder ends up seeing — was therefore untested.
 *
 * Two entry points, because a turn has two writers. SSE events arrive here through
 * `applyChatEvent`; the reveal smoother's animation frames arrive through
 * `upsertStreamingTurn`. Keeping them apart is what stops the two racing over one bubble.
 *
 * `now` is injected rather than called directly so a test can assert which timestamp
 * survives a multi-frame stream.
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

/** The two ids one send generates: the optimistic user turn, and the reply it is expecting. */
export type StreamIds = {
  optimisticId: string;
  assistantId: string;
};

/**
 * Add or update the assistant bubble from the smoother's visible prefix.
 *
 * `visible` is the FULL prefix that should be on screen, not a chunk, so this assigns rather
 * than appends. That is what keeps the updater pure — React StrictMode invokes state updaters
 * twice, and an accumulating updater doubles the reply.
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
      // Stamped when the reply STARTS arriving. `message-complete` carries no createdAt of
      // its own, so this is the value that survives — and a long stream would otherwise land
      // a timestamp minutes after the founder watched it begin.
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

    // Deliberately inert. The smoother owns the visible text and reports it through
    // `upsertStreamingTurn`; writing it here too would make the two race over one bubble.
    case "delta":
      return state;

    case "message-complete": {
      const exists = state.turns.some((t) => t.id === ids.assistantId);
      return {
        ...state,
        turns: exists
          ? state.turns.map((t) =>
              t.id === ids.assistantId
                ? { ...t, id: event.id, content: event.content, streaming: false }
                : t,
            )
          : // No deltas arrived at all, so there is no bubble to settle into.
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
      return { ...state, plan: event.plan as BuildPlan, planJustLanded: true };

    case "plan-offer":
      return { ...state, offered: true };

    // The trailing catch-up event. It must NOT set `planJustLanded`: the banner marks the
    // arrival of a plan, and this fires on every turn once one exists.
    case "session":
      return event.session.plan
        ? { ...state, plan: event.session.plan as BuildPlan }
        : state;

    case "error":
      return { ...state, error: event.message };

    default:
      return state;
  }
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/lib/chat/turns.test.ts`
Expected: PASS, 11 tests.

- [ ] **Step 5: Verify the whole suite and the types**

Run: `npx vitest run && npx tsc --noEmit`
Expected: `Test Files 7 passed (7)`, `Tests 57 passed (57)`; tsc silent.

- [ ] **Step 6: Commit**

```bash
git add src/lib/chat/turns.ts src/lib/chat/turns.test.ts
git commit -m "Extract the chat turn transitions as a pure reducer

The SSE state machine lived in a closure inside send(), so which bubble text
lands in, which id survives and which timestamp the founder sees were all
untestable without rendering a 657-line component against a live stream.

Two entry points because a turn has two writers: SSE events, and the reveal
smoother's animation frames. delta is deliberately inert here — the smoother
owns the visible text, and writing it in both places races over one bubble."
```

---

### Task 3: Move the stream plumbing into `useChatSession`

A pure move of the imperative half out of the component. **No visual change and no behaviour change** — this is the checkpoint that separates "the state machine still works" from "the new components render correctly". If the chat looks any different after this task, stop and fix it before Task 4.

**Files:**
- Create: `src/lib/chat/use-chat-session.ts`
- Modify: `src/components/chat/chat-session-view.tsx:48-356` (replace the state block, effects, `writePlan`, `send`)

**Interfaces:**
- Consumes: `applyChatEvent`, `upsertStreamingTurn`, `Turn`, `ChatTurnsState`, `StreamIds` from `@/lib/chat/turns`; `readSseStream` from `@/lib/chat/sse`; `createSmoothStream` from `@/lib/chat/smooth`; `ChatSessionDetail`, `BuildPlan` from `@/lib/chat/api`; `routes` from `@/lib/routes`
- Produces: `useChatSession(session: ChatSessionDetail): ChatSessionController` where

```ts
export type ChatSessionController = {
  turns: Turn[];
  plan: BuildPlan | null;
  planJustLanded: boolean;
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
};
```

- [ ] **Step 1: Create the hook**

Create `src/lib/chat/use-chat-session.ts`. Move `chat-session-view.tsx` lines 48–356 verbatim except for the changes noted below, wrap them in `useChatSession`, and return the controller above.

Three substitutions while moving, and nothing else:

1. The `applyEvent` switch becomes `setState((prev) => applyChatEvent(prev, event, ids, nowIso))`.
2. The smoother callback body becomes
   `setState((prev) => ({ ...prev, turns: upsertStreamingTurn(prev.turns, assistantId, visible, nowIso) }))`,
   keeping the `setAwaitingReply(false)` call that precedes it.
3. The eleven `useState` calls collapse to one `useState<ChatTurnsState>` plus the five that are not turn state: `planBusy`, `planError`, `planMissing`, `input`, `sending`, `awaitingReply`.

Preserve exactly, with their comments — each documents a bug that was paid for:

- `openedRef` guarding the `?q=` opening question against React's double-effect
- the `window.setTimeout(..., 0)` deferral, and the cleanup that clears the **schedule** rather than aborting the request
- `window.history.replaceState` instead of `router.replace` for stripping `?q=`
- `awaitingReply` as its own flag, never derived from `sending`
- the unmount cleanup aborting `abortRef` and cancelling `smoothRef`
- handing the typed text back via `setInput(text)` when the POST is not ok
- the `finally` block clearing `awaitingReply` and calling `router.refresh()`
- `catch` ignoring `AbortError`

Add this header:

```ts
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
```

- [ ] **Step 2: Consume it from the view**

In `chat-session-view.tsx`, delete lines 48–356 and replace with:

```tsx
export function ChatSessionView({ session }: { session: ChatSessionDetail }) {
  const {
    turns, plan, planJustLanded, offered,
    planBusy, planError, planMissing,
    input, setInput, busy, awaitingReply, empty, error,
    send, stop, writePlan, dismissOffer,
  } = useChatSession(session);

  const composer = (
    <ChatComposer
      value={input}
      onChange={setInput}
      onSend={() => void send(input)}
      onStop={stop}
      busy={busy}
      variant={empty ? "hero" : "docked"}
      autoFocus={empty}
    />
  );
```

Leave the entire `return (...)` block from line 358 onward exactly as it is. Replace the three
inline `setOffered(false); setPlanError(null); setPlanMissing([])` calls in `PlanOffer`'s
`onDismiss` with `dismissOffer`.

- [ ] **Step 3: Verify types and tests**

Run: `npx tsc --noEmit && npx vitest run`
Expected: tsc silent; `Tests 57 passed (57)`.

- [ ] **Step 4: Verify visual parity in the browser**

Run: `npm run dev`, open a session at `/dashboard/plan/<id>`.

Check, and do not proceed until all five hold:
1. Existing transcript renders with day dividers and timestamps
2. Sending a message streams a reply smoothly, THINKING… appears once and does not return
3. The stop button aborts mid-stream without an error toast
4. A plan offer still appears and can be accepted and dismissed
5. **Nothing looks different from before this task**

- [ ] **Step 5: Commit**

```bash
git add src/lib/chat/use-chat-session.ts src/components/chat/chat-session-view.tsx
git commit -m "Move the conversation's stream plumbing into useChatSession

Pure move, no behaviour change: the view keeps its markup exactly and reads the
same state through a hook. Splitting it is what makes the next commit — which
replaces the rendering wholesale — reviewable, because a regression after it can
only be in the new components."
```

---

### Task 4: Rebuild the transcript on the agents primitives

**Files:**
- Create: `src/components/chat/session/transcript.tsx`
- Modify: `src/components/chat/chat-session-view.tsx` (swap the scroller block for `<Transcript>`)

**Interfaces:**
- Consumes: `Turn` from `@/lib/chat/turns`; `MessageScroller` from `@/components/agents/message-scroller`; `Message`, `MessageContent`, `MessageGroup`, `MessageMarker` from `@/components/agents/message`; `StreamingResponse` from `@/components/agents/streaming-response`; `ThinkingShimmer` from `@/components/agents/loading-states/thinking-shimmer`; `Markdown` from `@/components/chat/markdown`; `crossesIstDay`, `istDay`, `istFull`, `istTime` from `@/lib/time`
- Produces: `<Transcript turns busy awaitingReply onFollowChange children />`

- [ ] **Step 1: Read the primitives' actual props before writing**

Run: `sed -n '77,140p' src/components/agents/message-scroller.tsx` and
`sed -n '34,140p' src/components/agents/message.tsx`.

Confirm the prop names used below still match: `followOutput`, `followThreshold`, `smooth`,
`busy`, `onFollowChange` on `MessageScroller`; `from`, `animateIn` on `Message`.

- [ ] **Step 2: Write the transcript**

Create `src/components/chat/session/transcript.tsx`:

```tsx
"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import type { Turn } from "@/lib/chat/turns";
import { MessageScroller } from "@/components/agents/message-scroller";
import { Message, MessageContent, MessageGroup } from "@/components/agents/message";
import { StreamingResponse } from "@/components/agents/streaming-response";
import { ThinkingShimmer } from "@/components/agents/loading-states/thinking-shimmer";
import { Markdown } from "@/components/chat/markdown";
import { ChatMark } from "@/components/chat/chat-mark";
import { crossesIstDay, istDay, istFull, istTime } from "@/lib/time";

/**
 * The transcript, on the agents primitives.
 *
 * The two roles stay deliberately asymmetric, which is the one thing worth carrying over from
 * the hand-rolled version: the founder gets a solid Nexus bubble — their words, bounded and
 * handed over — and the advisor gets no bubble at all, just the mark and text at full measure,
 * so it reads as the page talking rather than a card being handed back.
 *
 * `nexus-bubble-user` and `nexus-md-streaming` are passed in as classes rather than by forking
 * `Message`. The vendored library stays upgradable that way, and the theme still wins.
 */
export function Transcript({
  turns,
  busy,
  awaitingReply,
  onFollowChange,
  children,
}: {
  turns: Turn[];
  busy: boolean;
  awaitingReply: boolean;
  onFollowChange?: (following: boolean) => void;
  /** The plan card and the offer, rendered after the last turn. */
  children?: React.ReactNode;
}) {
  return (
    <MessageScroller
      followOutput
      smooth
      busy={busy}
      onFollowChange={onFollowChange}
      label="Conversation transcript"
      className="min-h-0 flex-1"
      contentClassName="mx-auto w-full max-w-5xl justify-end px-4 py-8 md:px-6"
    >
      <MessageGroup>
        {turns.map((turn, i) => (
          <React.Fragment key={turn.id}>
            {/* A per-message clock only says "4:31 pm"; without this a founder scrolling
                back has no way to tell Tuesday's 4:31 from today's. */}
            {(i === 0 || crossesIstDay(turns[i - 1].createdAt, turn.createdAt)) && (
              <DayDivider iso={turn.createdAt} />
            )}

            {turn.role === "USER" ? (
              <Message from="user" animateIn className="group/turn">
                <MessageContent className="nexus-bubble-user max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 text-[14.5px] leading-relaxed whitespace-pre-wrap">
                  {turn.content}
                </MessageContent>
                <Stamp iso={turn.createdAt} className="pr-1" />
              </Message>
            ) : (
              <Message from="assistant" className="group/turn">
                <ChatMark className="mt-0.5" />
                <MessageContent className="min-w-0 flex-1">
                  <StreamingResponse
                    status={turn.streaming ? "streaming" : "complete"}
                    copyText={turn.content}
                    showActions={!turn.streaming}
                    announce={false}
                  >
                    <div
                      className={cn(
                        "pt-1 text-[14.5px] leading-[1.72] text-foreground/90",
                        turn.streaming && "nexus-md-streaming",
                      )}
                    >
                      <Markdown>{turn.content}</Markdown>
                    </div>
                  </StreamingResponse>
                  {/* Withheld while the reply is still arriving: a time sitting under a
                      half-written paragraph reads as the end of the message. */}
                  {!turn.streaming && <Stamp iso={turn.createdAt} />}
                </MessageContent>
              </Message>
            )}
          </React.Fragment>
        ))}

        {children}

        {/* Only between the send and the first delta — once text flows, the growing bubble
            is its own progress indicator. */}
        {awaitingReply && <ThinkingShimmer />}
      </MessageGroup>
    </MessageScroller>
  );
}

/**
 * The time under a turn. Quiet by default, legible on hover.
 *
 * /70 rather than the /45 this started at: at /45 it measured 2.8:1 against the dark canvas,
 * below AA for text carrying real information.
 */
function Stamp({ iso, className }: { iso: string; className?: string }) {
  return (
    <time
      dateTime={iso}
      title={istFull(iso)}
      className={cn(
        "font-mono text-[10px] tracking-widest text-muted-foreground/70 tabular-nums",
        "transition-colors group-hover/turn:text-muted-foreground",
        className,
      )}
    >
      {istTime(iso)}
    </time>
  );
}

/** The rule between one IST day's messages and the next. */
function DayDivider({ iso }: { iso: string }) {
  return (
    <div className="flex items-center gap-3 py-2 select-none">
      <span className="h-px flex-1 bg-linear-to-r from-transparent to-border" />
      <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground/60 uppercase">
        {istDay(iso)}
      </span>
      <span className="h-px flex-1 bg-linear-to-l from-transparent to-border" />
    </div>
  );
}
```

- [ ] **Step 3: Swap it into the view**

In `chat-session-view.tsx`, replace the whole `<MessageScrollerProvider>…</MessageScrollerProvider>`
block (old lines 368–485) with:

```tsx
<Transcript turns={turns} busy={busy} awaitingReply={awaitingReply}>
  {planBlock}
  {offerBlock}
</Transcript>
```

Lift the existing plan and offer JSX into `planBlock` and `offerBlock` consts above the
`return`, unchanged for now — Tasks 6 and 7 replace their internals. Delete `SettleWhenIdle`,
`TurnBubble`, and the `MessageScroller*` imports from `@/components/ui/message-scroller`;
`agents/message-scroller` manages its own spacer, so the settle workaround has nothing to fix.

- [ ] **Step 4: Verify types and tests**

Run: `npx tsc --noEmit && npx vitest run`
Expected: tsc silent; `Tests 57 passed (57)`.

- [ ] **Step 5: Verify the five scroller behaviours in the browser**

Run: `npm run dev`. Confirm each, since this is where regressions land:
1. Auto-scroll on send
2. Sticky follow during streaming, released when you scroll up
3. Scroll-down affordance appears only when detached from the live edge
4. IST day separators between days
5. Scroll-to-end when a session first opens
6. A short conversation sits just above the composer, not pinned to the top with dead space beneath

- [ ] **Step 6: Commit**

```bash
git add src/components/chat/session/transcript.tsx src/components/chat/chat-session-view.tsx
git commit -m "Rebuild the transcript on the agents primitives

MessageScroller's followOutput/smooth/busy replace the hand-rolled sticky logic,
and with it SettleWhenIdle — that existed only because the shadcn scroller never
shrank its anchor spacer, leaving a finished conversation above a screenful of
nothing.

Nexus styling passes through className rather than by forking Message, so the
vendored library stays upgradable."
```

---

### Task 5: Rebuild the composer on `PromptInput`

**Files:**
- Create: `src/components/chat/session/composer.tsx`
- Modify: `src/components/chat/chat-session-view.tsx` (use it for the docked variant)

**Interfaces:**
- Consumes: `PromptInput` from `@/components/agents/prompt-input`
- Produces: `<Composer value onValueChange onSubmit onStop busy autoFocus />`

- [ ] **Step 1: Confirm the props**

Run: `sed -n '47,69p' src/components/agents/prompt-input.tsx`
Confirm: `value`, `onValueChange`, `onSubmit`, `loading`, `onStop`, `minRows`, `maxRows`, `leadingAction`.

- [ ] **Step 2: Write the composer**

Create `src/components/chat/session/composer.tsx`:

```tsx
"use client";

import { PromptInput } from "@/components/agents/prompt-input";
import { cn } from "@/lib/utils";

/**
 * The docked composer.
 *
 * `nexus-animated-border` is the product's animated conic hairline — the same treatment the
 * landing page uses — applied to PromptInput's own wrapper from the outside. `PromptInput`
 * already renders the send and stop affordances and swaps between them on `loading`, so the
 * hand-rolled pair goes away; `nexus-btn-3d` styles what it renders via the class below.
 */
export function Composer({
  value,
  onValueChange,
  onSubmit,
  onStop,
  busy,
  autoFocus,
}: {
  value: string;
  onValueChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onStop: () => void;
  busy: boolean;
  autoFocus?: boolean;
}) {
  return (
    <PromptInput
      value={value}
      onValueChange={onValueChange}
      onSubmit={(next) => onSubmit(next)}
      loading={busy}
      onStop={onStop}
      autoFocus={autoFocus}
      minRows={1}
      maxRows={8}
      placeholder="Tell me what you're building…"
      className={cn(
        "nexus-animated-border vc-card rounded-2xl border border-border/70 bg-card/80 backdrop-blur",
        "[&_button[type=submit]]:nexus-btn-3d [&_button[type=submit]]:text-white",
      )}
    />
  );
}
```

- [ ] **Step 3: Use it for the docked variant**

In `chat-session-view.tsx`, replace the `composer` const's `<ChatComposer>` with `<Composer>`
for the **docked** case only. `ChatEmptyState` keeps `ChatComposer` in its `hero` variant —
the empty state is out of scope and already themed.

```tsx
const composer = empty ? (
  <ChatComposer
    value={input} onChange={setInput} onSend={() => void send(input)}
    onStop={stop} busy={busy} variant="hero" autoFocus
  />
) : (
  <Composer
    value={input} onValueChange={setInput} onSubmit={(v) => void send(v)}
    onStop={stop} busy={busy}
  />
);
```

- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit && npx vitest run`
Expected: tsc silent; 57 tests pass.

Then `npm run dev` and confirm: Enter sends, Shift+Enter newlines, the textarea grows to 8
rows then scrolls, the button becomes Stop while streaming and aborts, and the animated
hairline is present.

- [ ] **Step 5: Commit**

```bash
git add src/components/chat/session/composer.tsx src/components/chat/chat-session-view.tsx
git commit -m "Rebuild the docked composer on PromptInput

PromptInput already owns the send/stop swap, autosize and keyboard handling, so
the hand-rolled pair goes. The Nexus hairline and the 3D send bevel are applied
from the outside as classes. The empty state keeps ChatComposer's hero variant."
```

---

### Task 6: Bind `plan-offer` to `ApprovalCard`

**Files:**
- Create: `src/components/chat/session/plan-approval.tsx`
- Modify: `src/components/chat/chat-session-view.tsx` (`offerBlock`)
- Modify: `src/components/chat/plan-card.tsx` (delete `PlanOffer`, lines 245+)

**Interfaces:**
- Consumes: `ApprovalCard` from `@/components/agents/approval-card`
- Produces: `<PlanApproval busy error missing onGenerate onDismiss />`

- [ ] **Step 1: Write the approval**

Create `src/components/chat/session/plan-approval.tsx`:

```tsx
"use client";

import { ApprovalCard } from "@/components/agents/approval-card";

/**
 * The offer to write a plan.
 *
 * A plain approve/decline, so no `questions` array — `ApprovalCard` supports that shape
 * directly through `onApprove`/`onReject`.
 *
 * The refusal path is not swallowed. The backend re-reads the transcript and can still say no;
 * a PLAN_NOT_READY comes back with what is outstanding, and showing that turns the refusal
 * into the next thing to talk about rather than a dead end.
 */
export function PlanApproval({
  busy,
  error,
  missing,
  onGenerate,
  onDismiss,
}: {
  busy: boolean;
  error?: string | null;
  missing?: string[];
  onGenerate: () => void;
  onDismiss: () => void;
}) {
  return (
    <ApprovalCard
      title="That is enough to write your build plan."
      description="Check the scope above first — the plan is written from it, and you can keep talking if anything is off."
      status={busy ? "submitting" : "pending"}
      approveLabel="Write the plan"
      onApprove={onGenerate}
      onReject={onDismiss}
      onDismiss={onDismiss}
      result={
        error ? (
          <div role="alert" className="text-[12.5px] text-destructive">
            <p>{error}</p>
            {missing && missing.length > 0 && (
              <ul className="mt-1 list-disc pl-4 text-muted-foreground">
                {missing.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        ) : undefined
      }
    />
  );
}
```

- [ ] **Step 2: Swap it in**

In `chat-session-view.tsx`, `offerBlock` becomes:

```tsx
const offerBlock = !plan && offered && !busy && (
  <div className="pt-2">
    <PlanApproval
      busy={planBusy}
      error={planError}
      missing={planMissing}
      onGenerate={() => void writePlan()}
      onDismiss={dismissOffer}
    />
  </div>
);
```

Preserve the `!plan && offered && !busy` guard exactly — putting the offer under a
half-written reply asks the founder to commit to a scope they have not finished reading.

Then delete `PlanOffer` from `plan-card.tsx` and drop it from the import in
`chat-session-view.tsx`.

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit && npx vitest run`
Expected: tsc silent; 57 tests pass. A leftover `PlanOffer` import will fail tsc — that is the
check that the deletion was complete.

Then `npm run dev`: send enough to trigger an offer; confirm it appears, "Write the plan"
shows the submitting state, dismiss hides it, and the next turn can offer again.

- [ ] **Step 4: Commit**

```bash
git add src/components/chat/session/plan-approval.tsx src/components/chat/plan-card.tsx src/components/chat/chat-session-view.tsx
git commit -m "Render the plan offer as an ApprovalCard

plan-offer was already emitted and already handled — it just rendered as a
bespoke card. No backend change. The PLAN_NOT_READY details still surface, so a
refusal stays the next thing to talk about."
```

---

### Task 7: Collapse the plan into an `AgentDisclosure`

**Files:**
- Modify: `src/components/chat/plan-card.tsx` (wrap `PlanCard`'s body)

**Interfaces:**
- Consumes: `AgentDisclosure` from `@/components/agents/agent-disclosure`
- Produces: `PlanCard` unchanged in signature — `<PlanCard plan sessionId />`

- [ ] **Step 1: Check the props**

Run: `sed -n '1,40p' src/components/agents/agent-disclosure.tsx`
Note the actual prop names for the trigger label and default-open state, and use those rather
than the guesses below if they differ.

- [ ] **Step 2: Wrap the body**

In `plan-card.tsx`, wrap `PlanCard`'s detail sections — not its header — in:

```tsx
<AgentDisclosure title="Build plan" defaultOpen>
  {/* existing plan sections, unchanged */}
</AgentDisclosure>
```

The header and the install command stay outside the disclosure: the command is the thing the
founder came for, and burying it behind a toggle would hide the plan's whole point.

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit && npx vitest run`
Expected: tsc silent; 57 tests pass.

Then `npm run dev`: a plan renders expanded by default, collapses and re-expands, and the
`InstallFab` still floats above the transcript.

- [ ] **Step 4: Commit**

```bash
git add src/components/chat/plan-card.tsx
git commit -m "Collapse the plan body into an AgentDisclosure

A long plan pushed the composer off-screen. The header and install command stay
outside the toggle — the command is what the founder came for."
```

---

### Task 8: Final sweep

**Files:**
- Modify: `src/components/chat/chat-session-view.tsx` (dead imports)
- Possibly delete: `src/components/chat/chat-composer.tsx`, `src/components/chat/thinking-indicator.tsx` if nothing references them

- [ ] **Step 1: Find what is now unreferenced**

```bash
for f in chat-composer thinking-indicator; do
  echo "--- $f ---"
  grep -rn "chat/$f" src/ --include=*.tsx --include=*.ts | grep -v "components/chat/$f.tsx"
done
```

Delete a file only if this prints nothing for it. `chat-composer` is still used by
`ChatEmptyState`'s hero variant, so it is expected to survive.

- [ ] **Step 2: Confirm no agents component was forked**

```bash
git diff --stat main -- src/components/agents src/components/motion
```

Expected: only `src/components/motion/text-shimmer.tsx` (Task 1). Any other file here means
the theme leaked into the vendored library — move it back out to a `className`.

- [ ] **Step 3: Full verification**

```bash
npx tsc --noEmit && npx vitest run && npx next build
```

Expected: tsc silent; 57 tests pass; build succeeds.

- [ ] **Step 4: Confirm the untouched surfaces**

```bash
git diff --name-only main -- src/app src/components/playbook
```

Expected: empty. Anything listed is out of scope per the spec.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Remove what the agents rebuild superseded"
```

---

## Self-Review

**Spec coverage**

| Spec section | Task |
| --- | --- |
| §3 library does not compile | Task 1 |
| §4 file shape | Tasks 2–7, verified in Task 8 |
| §5 the hook | Tasks 2 (pure half) + 3 (imperative half) |
| §6 transcript, ChatApp skipped | Task 4 |
| §7 plan offer and plan card | Tasks 6, 7 |
| §8 theme via className, no forking | Tasks 4, 5; enforced in Task 8 Step 2 |
| §9 scroller parity, 5 behaviours | Task 4 Step 5 |
| §10 testing | Task 2 (reducer), browser checks in 3–7 |
| §11 out of scope | Task 8 Step 4 |

**Deviation from the spec, recorded deliberately.** Spec §10 called for tests over the hook.
`vitest.config.ts` is `environment: "node"` with `include: ["src/**/*.test.ts"]`, and neither
jsdom nor `@testing-library/*` is installed — its comment says component-free is a deliberate
choice. So the testable unit is the pure reducer of Task 2, and the hook is verified in the
browser. This needs no new dependency and does not contradict the project's testing stance.

**Type consistency.** `Turn`, `ChatTurnsState`, `StreamIds`, `applyChatEvent`,
`upsertStreamingTurn` are defined in Task 2 and used with those exact names in Tasks 3 and 4.
`ChatSessionController`'s fields match what Tasks 4–6 destructure. `Transcript`, `Composer`
and `PlanApproval` props match their call sites.

**Known soft spots, flagged rather than papered over.** Task 4's `MessageContent`/`MessageGroup`
usage and Task 7's `AgentDisclosure` props are written from the exported signatures, not from a
running render — each of those tasks opens with a step that re-reads the actual props first.
The composer's `[&_button[type=submit]]` selector assumes `PromptInput` renders a submit
button; Task 5 Step 4 is where that gets confirmed in the browser.
