# The Chat Surface, Rebuilt on the Agents Library

**Date:** 2026-09-02
**Status:** approved, pending implementation plan
**Companion to:** `docs/specs/2026-08-23-workspace-product-design.md`

---

## 1. Why this exists

`src/components/agents/` and `src/components/motion/` landed in the repo as a vendored
component library (beui.dev) and nothing imports them. `components/motion/` is used only
by `components/agents/`; `components/agents/` is used by nothing at all.

Meanwhile the live chat surface — `chat-session-view.tsx`, 657 lines — carries an SSE state
machine and its rendering in one file. The two facts are related: the reason to adopt the
library is a better-looking chat, and the reason it is worth doing carefully is that the
file it replaces is the one place the conversation's whole state machine lives.

This spec covers the **chat surface only**. The sidebar, topbar, dashboard home, every
route, and the entire backend are out of scope and unmodified.

## 2. What has data behind it

The decisive constraint, established before any design: most of the agents library has
nothing to render.

`ChatMessage` is `{ id, role, content, createdAt }`. The SSE stream carries seven event
types — `user-message`, `delta`, `message-complete`, `plan`, `plan-offer`, `session`,
`error` — and the frontend already handles all seven. There are no tool calls, no
citations, no file diffs, no todo lists, and no pipeline stages. The three-stage advisor
machine was deliberately removed (`chat.service.ts`: *"the whole point of dropping the
stage machine"*), so there are no stage events to surface and there never will be under
the current design.

**Adopted — every one backed by data that already exists:**

| Component | Backing data |
| --- | --- |
| `message`, `message-bubble`, `message-scroller` | `ChatMessage[]` |
| `prompt-input` | the composer |
| `streaming-response` | `delta` events |
| `loading-states/thinking-shimmer` | awaiting-reply state |
| `code-block` | markdown fences |
| `approval-card` | `plan-offer` → `generatePlan()` |
| `agent-disclosure` | the plan card reveal |

**Left in the repo, unused:** `citations`, `file-diff`, `todo-list`, `agent-activity`,
`tool-result`, `image-generation`, `agent-code`. They are not deleted — the backend may
grow into them — but nothing renders them, because UI for data that does not exist claims
things that are not happening.

**No backend change is required.** `plan-offer` is already emitted and already handled; it
renders today as a bespoke `PlanOffer` and will render as `ApprovalCard` instead.

## 3. Step 0: the library does not compile

`src/components/motion/text-shimmer.tsx` imports `TEXT_SHIMMER_CLASS_NAME`,
`TEXT_SHIMMER_KEYFRAMES` and `textShimmerStyle` from **itself** rather than from
`@/lib/text-shimmer`, which exists and exports all three. Five TypeScript errors; the repo
does not typecheck as it stands.

`loading-states/thinking-shimmer.tsx` depends on it, so this is fixed first regardless of
everything below. One line.

## 4. Shape of the change

**New**

- `src/lib/chat/use-chat-session.ts` — the SSE state machine, lifted out
- `src/components/chat/session/transcript.tsx` — the message list on agents primitives
- `src/components/chat/session/composer.tsx` — `PromptInput` in the Nexus skin
- `src/components/chat/session/plan-approval.tsx` — `ApprovalCard` bound to `plan-offer`

**Changed**

- `src/components/motion/text-shimmer.tsx` — the import fix above
- `src/components/chat/chat-session-view.tsx` — 657 lines to a thin composition
- `src/components/chat/plan-card.tsx` — `PlanOffer` retired; `PlanCard` gains a disclosure

**Unchanged** — `app-sidebar`, `topbar`, `workspace-home`, `dashboard-overview`, every
route under `src/app/`, and `ai_cto_backend` in its entirety.

## 5. The hook

`useChatSession(session)` returns:

```
{ turns, streaming, plan, offered, planBusy, planError, error,
  input, setInput, send, stop, writePlan }
```

This is a **pure move** of roughly lines 52–356 of `chat-session-view.tsx`: the eleven
`useState` calls, the two `useEffect`s, `send()`, `writePlan()`, the abort ref and the
smooth-stream ref. No behaviour changes and no visual changes.

That matters procedurally, not just architecturally. After this step the chat must look
byte-identical to how it looks now. That is the checkpoint that separates "the state
machine still works" from "the new components render correctly" — without it, a bug found
after the rewrite could be in either half.

## 6. The transcript

```
<MessageScroller followOutput smooth busy={streaming} onFollowChange={…}>
  <MessageGroup>
    <Message from="user">
      <MessageContent className="nexus-bubble-user">…</MessageContent>
    <Message from="assistant">
      <MessageContent>
        <StreamingResponse status={…} copyText={…}>
          <Markdown />
        </StreamingResponse>
<Composer />
```

`StreamingResponse` takes rendered children, so the existing `<Markdown>` renderer slots
in unchanged. `sources` is deliberately left undefined — that is the citations affordance,
and there are no citations.

### The ChatApp shell is deliberately not used

`agents/chat-app.tsx` wraps `AnimatedSidebarProvider` and owns a sidebar. The dashboard
layout already mounts `AppSidebar` inside `SidebarProvider`. Using `ChatApp` would nest a
second sidebar inside the first — two providers, two collapse behaviours, two sets of
keyboard shortcuts.

The agents primitives are used directly inside the existing `SidebarInset` instead. This
costs the shell's `ShellFit` width observer, which the dashboard's own sidebar already
provides.

## 7. Plan offer and plan card

`plan-offer` sets `offered`; the offer renders as `ApprovalCard` with `onApprove` calling
`writePlan()`, `status="submitting"` while `planBusy`, and `result` carrying `planError`.
No `questions` array — this is a plain approve/decline, which the card supports directly
through `onApprove`/`onReject`.

The extracted plan then renders inside an `AgentDisclosure`, so a long plan collapses
rather than pushing the composer off-screen.

The existing semantics are preserved exactly: `offered` is not derived from the plan being
absent, and a dismissed offer returns on the next turn if still warranted.

## 8. Theme

`.theme-nexus` is applied to `<html>` by `WorkspaceTheme` for as long as the workspace is
mounted. It overrides `--primary`, `--primary-foreground`, `--ring`, the sidebar tokens and
the chart tokens. It does **not** redefine `--background`, `--foreground`, `--card`,
`--muted`, `--border` or `--destructive`; those come from the base `:root` and `.dark`.

The agents library styles itself entirely from that token set. So it inherits the Nexus
accent and the app's surfaces without any change — "keep my theme" costs nothing here.

The Nexus identity beyond tokens is five plain CSS utility classes:

| Class | Applied to |
| --- | --- |
| `nexus-bubble-user` | the user `MessageContent` |
| `nexus-animated-border` | the composer wrapper |
| `nexus-btn-3d` | the send button (the composer's other control is Stop) |
| `nexus-md-streaming` | the assistant markdown while `turn.streaming` |

`nexus-btn-glass` is **not** a composer class — it styles the empty-state suggestion chips,
`workspace-home` and `topbar`. `chat-empty-state.tsx` is already themed and is not changed
by this work; it is listed here only so the next reader does not go looking for it in the
composer.

Because they are classes, they pass through `className`. **No agents component is forked.**
This is the constraint that keeps the vendored library upgradable.

## 9. Scroller parity

The current scroller is `components/ui/message-scroller.tsx`, wrapping
`@shadcn/react/message-scroller`. The replacement is `agents/message-scroller.tsx`, built on
`motion/react`. The mapping:

| Today | Replacement |
| --- | --- |
| sticky-follow logic | `followOutput`, `followThreshold` |
| `useMessageScrollerScrollable` → scroll-down button | `onFollowChange` |
| manual smooth scroll | `smooth` |
| — | `busy` while streaming |

Behaviour that must survive, and is what "parity" is checked against:

1. Auto-scroll on send
2. Sticky follow during streaming, released when the reader scrolls up
3. The scroll-down button appearing only when detached from the live edge
4. IST day separators between turns, via `MessageMarker`
5. Scroll-to-end when a session first opens

## 10. Testing

Extracting the hook is what makes the conversation testable at all: today the state machine
cannot be exercised without rendering a 657-line component.

- **Reducer tests** over the seven SSE events — `delta` accumulation across chunks,
  `message-complete` replacing the streamed buffer, `plan-offer` setting and clearing,
  `error` surfacing, abort mid-stream leaving no partial turn.
- **Existing suite** — 46 tests currently pass and must continue to.
- **Visual parity** — checked in `npm run dev` after the hook extraction (identical) and
  again after the rewrite (intentionally different).

`npx tsc --noEmit` must be clean, which it is not today (§3).

## 11. Out of scope

The sidebar and topbar; the dashboard home and its analytics; the docs, plan, projects and
settings routes; any backend change; and the seven agents components with no backing data.
