# The Workspace, Made Professional and Smart

**Date:** 2026-09-02
**Status:** approved design, pending implementation plan
**Companion to:** `2026-08-23-workspace-product-design.md` (the product shape),
`2026-09-02-chat-surface-agents-revamp.md` (the chat surface on the agents library)
**Repos touched:** `ai_cto_frontend`, `ai_cto_backend`, `ai_cto_npx` (one small change)

---

## 1. Why this exists

The workspace works, and it looks like a prototype. The sidebar shows a fixed twelve sessions
with no way to reach the thirteenth. The advisor answers from its training data alone, has no
way to check a market or a price, and hides the reasoning that would make its judgement
trustworthy. The plan is a card of JSON fields, not a document a founder can hand to anyone.
And when a founder is stuck — a failed install, a token that expired, a screenshot of an
error — there is nowhere in the product to ask.

This spec makes four things true:

1. **The shell is professional.** A Claude.ai-grade sidebar with grouped, searchable,
   infinitely paginated sessions; a proper sessions table; projects with a detail page.
2. **The advisor is smart on demand.** Three composer toggles — Search, Think, Research —
   backed by Gemini's native grounding and visible thinking, with a research pipeline that
   plans queries, runs them in parallel, and cites what it found.
3. **The plan is a living document.** Rendered as markdown, versioned, refined through the
   conversation, reviewed by an automated research pass, and installed by the CLI from the
   same renderer the browser shows.
4. **Support is an assistant.** A floating help chat that reads the product docs, the
   founder's own state, and the screenshots they paste, and escalates to a human when it
   cannot help.

Everything decided below came from a questionnaire with the founder on 2026-09-02; the
choices are recorded, not re-argued.

## 2. Decisions recorded

| Question | Decision |
| --- | --- |
| Sidebar style | Claude.ai / ChatGPT: rail, search, nav, date-grouped sessions, hover actions |
| Pagination | Infinite scroll in the sidebar (20 per page, keyset cursor) + a searchable table on MVP Plan |
| Session actions | Search by title and content · Pin · Rename inline · Archive and Delete with undo toast |
| Projects | Full: paginated list + `/dashboard/projects/[id]` with install sheet and fresh token |
| Web search | Gemini native Google Search grounding via `@google/genai` |
| Thinking | High reasoning with a visible, streamed thinking panel |
| Depth | Research mode: plan → parallel grounded searches → cited synthesis |
| Toggle persistence | Sticky per session, stored on `ChatSession`; each message records the modes it used |
| Model layer | Native Gemini SDK for the conversation; LangChain kept for structured JSON and embeddings |
| Research orchestration | Explicit pipeline with visible progress |
| Plan integration | Document view with export · Refine through chat · Automated review with research · Plan generation always grounded and thinking |
| Plan refinement | Classifier decides whether a turn changed the plan; re-extract only then; keep `PlanRevision` history |
| Support | An AI assistant, not a ticket form: floating button on every page + `/dashboard/support`; knows docs, the founder's state, web fallback; escalates by email |
| Support history | Saved in separate `SupportThread` / `SupportMessage` tables |
| Images | Paste or drop, up to 5 per message, 10 MB each, PNG/JPEG/WebP, stored in the private GCS bucket, analysed by Gemini |
| Guides | Get-started walkthrough with Playwright screenshots · FAQ · per-repo `docs/IMPLEMENTATION.md` |
| Screenshots | Captured against local dev servers after the build |
| Delivery | Six phases, commit per task, founder approves each phase |

## 3. Constraints that shape everything

- **App Engine Standard caps a request at 60 s.** `CHAT_TURN_TIMEOUT_MS` is 55 s and cannot be
  raised. Any work that might exceed it is split into requests the client chains. This is why
  research is two requests (§6.4) and why the CTO review is two requests (§7.5).
- **One Cloud SQL database.** Migrations are additive and nullable; they deploy with
  `npm run db:deploy`. There is no dev database, so backend verification is unit tests plus a
  throwaway probe script against the running server.
- **SSE only.** Every new streaming endpoint uses `SseStream` and `streamDeadline` from
  `src/core/http/sse.ts`. No WebSockets.
- **The fetch-dedupe contract.** `dashboard/layout.tsx` and the pages beneath it must request
  the *same* sessions URL so Next dedupes the call. The first page of sessions keeps that URL.
- **The vendored agents library is not forked.** New chat UI composes `agents/*` components
  through `className` and props, as the revamp spec requires.
- **pgvector thresholds are measured, never copied.** The support bot's doc chunks are a new
  chunk format and get their own calibrated ceiling.

## 4. Data model

All changes are additive. Column names are final.

### 4.1 `ChatSession`

| column | type | purpose |
| --- | --- | --- |
| `pinnedAt` | `DateTime?` | Pinned sessions sort first; null means not pinned |
| `modes` | `Json?` | `{ search: boolean, think: boolean, research: boolean }`, the sticky toggles |
| `planVersion` | `Int @default(0)` | Current plan version; 0 means no plan |
| `review` | `Json?` | The latest CTO review: `{ markdown, sources, planVersion, createdAt }` |

New index: `@@index([userId, pinnedAt])`.

### 4.2 `ChatMessage`

| column | type | purpose |
| --- | --- | --- |
| `modes` | `Json?` | The modes that produced this assistant message |
| `thinking` | `String?` | The streamed thought summary, so a reload shows it |
| `sources` | `Json?` | `Source[]` — `{ n, title, url, domain }` |
| `research` | `Json?` | `{ runId, goal, queries: [{ q, why, status, sourceCount }] }` |

### 4.3 New tables

```
PlanRevision   id, sessionId, version, brief Json, reason String, sources Json?, createdAt
               @@unique([sessionId, version])

ResearchRun    id, sessionId, userId, kind ResearchKind (TURN | REVIEW), query String,
               goal String?, queries Json, notes Json, sources Json,
               status ResearchStatus (RUNNING | DONE | FAILED), error String?,
               createdAt, completedAt?
               @@index([sessionId, createdAt])

SupportThread  id, userId, title, escalatedAt?, createdAt, lastMessageAt?
               @@index([userId, lastMessageAt])

SupportMessage id, threadId, role ChatRole, content, seq Int,
               attachments Json?  -- [{ key, mime, size, width, height }]
               sources Json?, createdAt
               @@unique([threadId, seq])

DocChunk       id, docId String, title String, path String, heading String?,
               content String, tokenCount Int, embedding vector(768), updatedAt
               @@index([docId])
```

`ChatSession.projects` keeps `onDelete: Cascade` for now; the open question in the workspace
spec stays open and is out of scope here.

## 5. The shell

### 5.1 Sessions API

`GET /api/v1/chat/sessions` grows from "limit + includeArchived" to a paginated, searchable
list. The response envelope changes shape, so both callers (layout, MVP Plan page) update
together.

```
query   limit=20 (1..50)  cursor?  q?  status?=ACTIVE|PLANNED|ARCHIVED|ALL  (default: not ARCHIVED)
reply   { data: ChatSession[], meta: { nextCursor: string | null, total: number } }
```

The reply uses the backend's existing `paginated()` envelope. The frontend's server client maps
it to `Page<T> = { items, nextCursor, total }`, which is the shape every component sees.

- **Order** is `pinnedAt DESC NULLS LAST, COALESCE(lastMessageAt, createdAt) DESC, id DESC`.
- **Cursor** is base64url of `{ p: pinnedAt | null, t: activityAt, id }`, and the WHERE clause
  compares the same triple, so a session that receives a message between two page loads moves
  to the top without duplicating or skipping any row.
- **Search** (`q`, 2..80 chars) matches `title ILIKE '%q%'` OR
  `EXISTS (SELECT 1 FROM "ChatMessage" m WHERE m."sessionId" = s.id AND m.content ILIKE '%q%')`.
  At founder scale (tens of sessions, hundreds of messages) this is fast enough without a
  trigram index; one is added later only if a measurement says so.
- **`total`** counts the filtered set, for the table's "1–20 of 47".
- `ChatSession` view gains `pinnedAt`, `modes`, `planVersion`, `messageCount` (already
  batched), and `hasReview`.

`PATCH /sessions/:id` accepts `pinned: boolean` (sets or clears `pinnedAt`) and
`modes: { search, think, research }` alongside the existing `title`.

`POST /sessions/:id/unarchive` restores an archived session to `ACTIVE` (or `PLANNED` if it
has a brief). This is what the undo toast calls.

### 5.2 Projects API

```
GET  /projects                 ?limit=20 &cursor?   → { items: ProjectView[], nextCursor, total }
GET  /projects/:id                                   → ProjectDetail
POST /projects/:id/install-token                     → { token, expiresAt }
```

`ProjectDetail` is `ProjectView` plus `session: { id, title, planVersion }`,
`plan: BuildPlan | null`, `steps` grouped into `journey[]` and `gates[]` (by the step id
namespace), and `reportKeyPrefix`.

**Project-scoped tokens.** `signInstallToken` gains an optional `pid` claim. When
`getPlanForInstall` sees `pid`, it verifies the project belongs to the token's session, rotates
that project's report key, updates `cliVersion` and `lastSeenAt`, and returns the same
`{ plan, planMarkdown, projectId, reportKey }` shape. The CLI does not change; it already
writes whatever `projectId` and `reportKey` it receives.

### 5.3 The sidebar

`src/components/playbook/app-sidebar.tsx` is rebuilt as a composition of small client parts:

```
<Sidebar collapsible="icon" variant="inset">
  <SidebarHeader>   WorkspaceBrand · NewSessionButton (3D, unchanged) · SessionSearch
  <SidebarContent>
    <PrimaryNav />                Dashboard · MVP Plan · Projects · Documentation · Support
    <SessionRail initial={firstPage} />
  <SidebarFooter>   SidebarUserMenu (unchanged)
```

**`SessionRail`** owns the list. It receives the first page from the layout (server-rendered,
same URL as before) and fetches later pages from a new Next route handler
`GET /api/chat/sessions?cursor=…&q=…` that proxies the backend. An `IntersectionObserver` on a
sentinel row loads the next page; a skeleton row shows while loading. Groups are computed
client-side in IST (`src/lib/time.ts`): **Pinned · Today · Yesterday · Previous 7 days ·
Previous 30 days · Older**. A group header renders only when the group has rows.

**Rows** are single-line: title, and on hover or focus a kebab (`SessionMenu`, extended) with
Pin/Unpin · Rename · Archive · Delete. Rename swaps the title for an input in place; Enter
saves, Escape cancels. Pin moves the row to the Pinned group optimistically.

**Undo toast.** Archive and Delete remove the row immediately and show a 5-second toast with
Undo. Archive calls the backend at once and Undo calls `unarchive`. Delete is *deferred*: the
row disappears, the toast counts down, and the DELETE request fires only when the toast
expires or is dismissed — Undo simply cancels it. Navigating away flushes pending deletes.
The toast is `components/ui/toast.tsx`, already present.

**`SessionSearch`** is an input in the header. Typing filters the rail via the `q` param
(debounced 250 ms, replaces the list, keeps grouping). `Cmd/Ctrl+K` opens a `Command` palette
(`components/ui/command.tsx`) with the same search plus the five nav items.

**Active row and refresh.** After every chat turn `useChatSession` already calls
`router.refresh()`; the rail treats a refreshed first page as authoritative and merges it over
what it has, keeping any later pages it already loaded.

### 5.4 The MVP Plan index

`/dashboard/plan` becomes a table on `components/ui/table.tsx` with `pagination.tsx`:

```
[Search…]   Status: All ▾                                          + New session

Title                     Status        Tier · Stack        Messages   Last active   ⋯
Women-only ride hailing   Plan ready    T1 · nextjs-supa…   8          6 days ago    ⋯
…
                                                        1–20 of 47   ‹ 1 2 3 ›
```

The page is server-rendered from URL search params (`?q&status&page`), so it is linkable and
back-button friendly; the table's pagination is page-number over the same keyset endpoint by
walking cursors server-side (cheap at this scale, and it keeps one backend contract). Row
actions reuse `SessionMenu`.

### 5.5 Projects

`/dashboard/projects` keeps its cards, restyled to the rail's density, paginated with a Load
more button (cursor). Each card links to `/dashboard/projects/[id]`.

`/dashboard/projects/[id]`:

```
acme                                        Tier 1 · nextjs-supabase
from "Women-only ride hailing" →            created 12 Aug · last seen 2h ago

Journey            ✓ Scaffolded (verified, 12 Aug)   ✓ Dependencies   ○ Running   ○ Live
Gates              Security 3/7 · Data 1/4 · …        (only when gate steps exist)
Plan               [PlanCard, collapsed]  Open plan document →
Install locally    [button → sheet]
```

The install sheet is the one the workspace spec draws (§5), rendered with `sheet.tsx`, and it
mints a **project-scoped** token on open. The command comes from `install-command.ts`,
extended to accept the project id.

## 6. Chat intelligence

### 6.1 Modes

`Modes = { search: boolean; think: boolean; research: boolean }`. `research` implies `search`
server-side regardless of the flag. Stored on the session; the composer PATCHes on change
(optimistic, 300 ms debounce). `POST /sessions/:id/messages` accepts an optional `modes`
override so a single message can differ, but the UI does not expose that yet.

### 6.2 Composer

`session/composer.tsx` passes `leadingAction` to `PromptInput`: a `ToggleGroup` of three chips
with icon + short label, tooltips, and `aria-pressed`:

```
[ Globe Search ] [ Brain Think ] [ Telescope Research ]        …               [↑]
```

Chips use `nexus-btn-glass`; an active chip fills with `--primary/15` and a `--primary` ring.
Research active also renders Search as active-and-locked. While a turn streams, chips are
disabled.

### 6.3 The model layer

New file `ai_cto_backend/src/modules/chat/chat.gemini.ts` on `@google/genai`:

```ts
export type AdvisorEvent =
  | { type: 'thought'; delta: string }
  | { type: 'delta'; delta: string }
  | { type: 'sources'; sources: Source[]; queries: string[] }
  | { type: 'usage'; usage: Usage }

export async function* streamAdvisor(input: {
  system: string
  turns: LlmTurn[]
  modes: Modes
  signal: AbortSignal
}): AsyncGenerator<AdvisorEvent>
```

- `thinkingConfig`: think on → `{ thinkingLevel: 'HIGH', includeThoughts: true }`; off →
  `{ thinkingLevel: 'LOW' }`. Parts with `thought: true` become `thought` events; other text
  parts become `delta`.
- `tools`: search on → `[{ googleSearch: {} }]`. `groundingMetadata` is read from every chunk
  and reduced; when the stream ends, one `sources` event carries the deduplicated
  `groundingChunks[].web` list (numbered in first-seen order) and `webSearchQueries`.
- Temperature stays 0.7. `maxOutputTokens` is not set (see the thinking-model note in
  `chat.llm.ts`).
- Model: `config.GEMINI_MODEL`. Phase 1 verifies the configured id is accepted by the native
  API; if not, `GEMINI_NATIVE_MODEL` is added and defaults to the same value.
- The same file exposes `groundedNote(prompt)` (one non-streamed grounded call returning
  `{ text, sources }`) and `analyseImages(parts)` for the support bot.

`chat.llm.ts` keeps `complete`, `structured`, `embed`. Its `streamReply` is deleted once
`chat.service.ts` is on `streamAdvisor`.

### 6.4 Research: two requests

**Request 1 — the run.** `POST /chat/sessions/:id/research { content }` streams:

```
research-plan   { runId, goal, queries: [{ q, why }] }
research-step   { runId, index, status: 'done' | 'failed', sourceCount }   (one per query, as they finish)
research-done   { runId, sources: Source[] }
error           { message }
```

Inside: a `structured` planner call (`RESEARCH_PLAN_PROMPT`, 3..6 queries, each with a reason,
using the session's brief and recent window as context) → `Promise.allSettled` over
`groundedNote()` per query, each with a 20 s timeout → notes and sources stored on a
`ResearchRun` row with `status: DONE`. A failed query is recorded and skipped; the run fails
only if every query failed. Deadline 50 s.

**Request 2 — the reply.** `POST /chat/sessions/:id/messages { content, researchRunId }`. The
service loads the run (must belong to this session and be `DONE`), prepends a
`RESEARCH_SYNTHESIS_PROMPT` system message containing the numbered notes and sources, forces
`think: true`, and streams as normal. The assistant message persists `research` (the run
summary) and `sources`. The reply is instructed to cite as `[n]`.

The client chains the two: on send with research on, `useChatSession` shows the research
activity card, runs request 1, then request 2 with the run id. If request 1 fails, the user
message is *not* persisted yet (it is persisted by request 2), so the founder can retry.

### 6.5 SSE events, complete union

Existing: `user-message · delta · message-complete · plan · plan-offer · session · error`.
Added: `thought · sources · research-plan · research-step · research-done · plan-updated`.

`message-complete` now carries `{ id, content, thinking?, sources?, research?, modes }`.
`plan` gains `{ version, reason? }`. `plan-updated` is `{ plan, version, reason }` and is
emitted by the refinement path (§7.4).

### 6.6 Transcript

Composed on the vendored primitives, no forks:

- **Thinking block** — above the assistant text: a collapsible built on `agent-disclosure`
  with a `thinking-shimmer` header ("Thinking…") while thought deltas stream; it auto-collapses
  to one line ("Thought for 12 s") when the first answer delta arrives; click expands. Persisted
  `thinking` renders the same block collapsed.
- **Research card** — `agents/agent-activity` listing the goal and each query with a status
  dot; live during request 1, collapsed to "Researched 5 sources" afterwards.
- **Sources** — `StreamingResponse`'s `sources` prop (the citations affordance the revamp spec
  left undefined) now receives `Source[]`; inline `[n]` in markdown is rendered as a
  superscript link by a small remark plugin in `chat/markdown.tsx`.
- Reducer (`lib/chat/turns.ts`) gains the new events; `turns.test.ts` grows to cover thought
  accumulation, sources landing before and after `message-complete`, research step ordering,
  and `plan-updated`.

## 7. The plan as a document

### 7.1 One renderer

`renderPlanMarkdown` moves from `ai_cto_npx/packages/mesa-ai-cto/src/lib/plan.ts` to
`ai_cto_backend/src/modules/chat/chat.plan.markdown.ts`, extended with a **Review** section when
`review` exists and a **Sources** footer when the revision has sources.

- `GET /chat/sessions/:id/plan.md` → `text/markdown`, `Content-Disposition: inline`.
- `getPlanForInstall` adds `planMarkdown` to its reply. The CLI (`commands/init.ts`) writes
  `planMarkdown` when present and falls back to its local renderer otherwise, so an old CLI
  against a new API and a new CLI against an old API both still work. That is the only CLI
  change.

### 7.2 The document page

`/dashboard/plan/[id]/plan`:

```
┌ outline ──────┐  ┌ document ──────────────────────────────────────┐  v3 ▾  Copy  Download  Print
│ Summary       │  │ # Women-only ride hailing                       │
│ What to sort  │  │ Tier 1 · Next.js + Supabase · ~18 days          │
│ P0 / P1 / P2  │  │ …                                               │
│ Stack         │  │ ## CTO review        [Re-review]                │
│ Review        │  │ …                                               │
│ Sources       │  └─────────────────────────────────────────────────┘
```

Rendered with the existing sanitised `Markdown`; the outline is built from the headings. The
version picker lists `PlanRevision` rows with their reasons and dates; choosing one renders that
revision read-only with a "current" link. Print uses a `@media print` stylesheet that hides the
shell. The chat's `PlanCard` gains an "Open plan document" action.

### 7.3 Grounded plan generation

`generatePlan` becomes two steps:

1. `groundedNote(PLAN_ANALYSIS_PROMPT(transcript, brief))` at thinking HIGH with search: a
   prose CTO analysis checking current stack versions, typical build times and costs, and
   anything the conversation asserted that a search would contradict. Returns text + sources.
2. The existing mechanical `extractPlan` over the transcript **plus** that analysis.

Validation against the kit catalogue is unchanged. The revision stores the analysis sources.
Readiness checking is unchanged.

### 7.4 Refinement through chat

After a turn completes and `brief` exists, `maybeRevisePlan()` runs a mechanical
`structured(PLAN_CHANGE_SCHEMA)` call over the last user/assistant pair with the current plan:
`{ changed: boolean, reason: string }`. On `changed`, `extractPlan` re-runs with the current
brief injected as the baseline ("update this plan; keep everything not discussed"), the result
is validated, saved as `PlanRevision` version `n+1` with `reason`, `ChatSession.brief` and
`planVersion` update, and `plan-updated` is emitted. On `!changed` nothing is written. Failures
are logged and swallowed, like `maybePlanOffer`.

The chat shows a "Plan updated · dropped payments from P0 · v3" chip under the turn, linking to
the document.

### 7.5 The CTO review: two requests

1. `POST /chat/sessions/:id/plan/review` → a `ResearchRun` of kind `REVIEW`, same SSE shape as
   §6.4, with `REVIEW_PLAN_PROMPT` generating queries about competitors, pricing norms,
   regulation in the founder's market, stack risk, and what a P0 like this usually forgets.
2. `POST /chat/sessions/:id/plan/review/write { runId }` streams the review markdown
   (`REVIEW_WRITE_PROMPT`, thinking HIGH) and stores `ChatSession.review`.

The frontend starts both automatically when a plan lands (a "Reviewing your plan…" card in
the chat with the research activity inside it) and offers "Re-review" on the document when
`review.planVersion < planVersion`.

## 8. The support assistant

### 8.1 Module

`ai_cto_backend/src/modules/support/` — the standard slice: routes, controller, service,
repository, schema, prompts, plus `support.knowledge.ts` (retrieval) and `support.uploads.ts`.

```
GET    /support/threads                ?limit&cursor          → { items, nextCursor }
POST   /support/threads                { }                    → { id }
GET    /support/threads/:id                                    → thread + messages (attachments carry signed URLs)
POST   /support/threads/:id/messages   { content, attachments: key[] }   → SSE
POST   /support/threads/:id/escalate                            → 202
POST   /support/uploads                multipart, ≤10 MB, ≤5 files, png/jpeg/webp → [{ key, url, width, height, mime, size }]
```

Uploads are scoped `support/{userId}/{uuid}.{ext}` in the private bucket; only the key is
stored (the avatar rule). `GET thread` signs each key for 1 hour. Messages reference keys the
same user uploaded; anything else is rejected.

### 8.2 Knowledge

The system prompt is assembled per message from:

1. **Docs** — `embed(query)` → top 6 `DocChunk` by cosine distance under
   `SUPPORT_RECALL_MAX_DISTANCE` (calibrated in Phase 5, its own env var). Each chunk carries
   `title` and `path` so the answer can link `/dashboard/docs/…`.
2. **The founder's state** — built server-side, no LLM: session count, the latest three
   sessions with status and plan version, projects with their journey step states and last
   seen time, and whether a review exists. Plain text, ~300 tokens.
3. **Grounding** — `googleSearch` is always attached, with the instruction to prefer the docs
   and to search only when the docs do not answer.

Images are fetched from GCS and passed as inline parts. Thinking level LOW, no thought stream —
support answers should be fast.

The docs source is markdown: `ai_cto_frontend/content/docs/{install,get-started,faq}.md` plus
`catalogue.json` module summaries. `ai_cto_backend/scripts/index-docs.ts` (run as
`npm run docs:index`, `DOCS_SOURCE_DIR` pointing at the frontend content folder) splits by
heading into ~400-token chunks and upserts `DocChunk` rows keyed by `docId + heading`,
deleting chunks for headings that disappeared.

### 8.3 Escalation

`POST /escalate` renders the thread as text, signs the attachment keys for 72 hours, and sends
one email to `SUPPORT_EMAIL` (default `admissions@mesaschool.co`) via a new
`src/core/email/ses.ts` (the `@aws-sdk/client-ses` dependency already exists, unused). The
thread's `escalatedAt` is set and the assistant posts a system-styled message: "Sent to the
team. You'll hear back at {email}." When SES is not configured the endpoint returns 503 with a
message that names the email address so the founder can write directly.

### 8.4 UI

- **`SupportLauncher`** — a floating `?` button, bottom-right, on every dashboard page (mounted
  in `dashboard/layout.tsx`), opening a `Sheet` from the right with the current thread. Hidden
  on `/dashboard/support` itself.
- **`/dashboard/support`** — thread list on the left (cursor-paginated), the conversation on
  the right. Same `PromptInput`-based composer as the chat, with paste/drop image handling,
  thumbnails with remove buttons, per-file upload progress, and a "Send to a human" action in
  the composer's action menu.
- Sidebar gets a **Support** nav item (`LifeBuoyIcon`).
- Messages render with the same `Markdown`; doc links open in the docs section; sources use the
  same citations strip as the chat.

## 9. Guides

### 9.1 Content

Three markdown files in `ai_cto_frontend/content/docs/`, rendered by
`/dashboard/docs/install`, `/dashboard/docs/get-started`, `/dashboard/docs/faq` through one
`DocPage` component (react-markdown with a custom `copy` fence that renders `CopyLine`, so the
install page keeps its copy buttons). The docs rail lists all three above the module groups.

`get-started.md` walks: sign in → new session → the three toggles → the plan offer → the plan
document → install locally → projects and progress → support. One screenshot per step from
`public/docs/get-started/NN-step.png`.

### 9.2 Screenshots

`ai_cto_frontend/scripts/screenshots.mjs` (Playwright, Chromium, 1440×900, dark theme) signs
in with `SCREENSHOT_EMAIL` / `SCREENSHOT_PASSWORD` against `http://localhost:3000`, performs
each step, and writes the PNGs. It is run once at the end of Phase 6 and whenever the UI
changes; the account is a throwaway registered for the purpose.

### 9.3 Implementation guides

`docs/IMPLEMENTATION.md` in each repo: how to run locally, env vars with meaning, migrations,
where each feature lives, how the SSE contracts look, and how to run the indexer and the
screenshot script. Written for developers, not founders.

## 10. Error handling

- Every new endpoint returns the existing error envelope; SSE endpoints follow the
  "pull the first event before writing headers" rule so pre-stream errors are JSON.
- A grounded call that returns no `groundingMetadata` is not an error; the message simply has
  no sources.
- Research: per-query timeouts, partial success allowed, total failure → `error` event and no
  run id; the client shows "Research failed, sending without it?" with a one-click fallback.
- Mode toggles that fail to save show a toast and revert.
- Uploads: reject on size, type, count, or a magic-byte mismatch; the client shows the reason
  under the thumbnail.
- The refinement classifier and the review never block a turn; both log and skip on failure.

## 11. Testing

- **Backend unit** (vitest): cursor encode/decode round-trip and ordering invariants; research
  planner schema; grounding-metadata reduction (fixtures); plan markdown renderer golden file;
  chunker for the doc indexer; support upload validation; project-scoped token claims.
- **Frontend unit**: `turns.test.ts` extended for every new event; grouping-by-date in IST;
  undo-toast deferral logic; cursor merge on refresh.
- **Probe scripts** against the running server and Cloud SQL (not committed as tests): create a
  probe user, paginate, pin, archive/unarchive, research run, plan revision, support upload +
  message, then delete the user.
- **Playwright smoke**: the screenshot script doubles as the walkthrough smoke test; it fails if
  any step's selector is missing.
- `npx tsc --noEmit`, lint, and the existing suites stay green in all three repos.

## 12. Phases

| Phase | Scope | Gate |
| --- | --- | --- |
| 1 | Migrations; sessions pagination/search/pin/unarchive; projects list/detail/token; plan markdown endpoint; CLI `planMarkdown`; native-model verification probe | founder review |
| 2 | Sidebar, session rail, search palette, undo toasts, MVP Plan table, projects pages, install sheet | founder review |
| 3 | `chat.gemini.ts`; modes; research runs; SSE union; composer chips; thinking block, research card, sources | founder review |
| 4 | Plan document page; grounded generation; refinement + revisions; CTO review | founder review |
| 5 | Support module, uploads, SES core, doc indexer + calibration, launcher + page | founder review |
| 6 | Markdown docs, screenshot script, implementation guides, memory notes | done |

## 13. Out of scope

Rate limiting stays off until launch. Token revocation UI, project revocation, module
checklist gates (M3), cross-session memory, a model picker, and public marketing screenshots
are not in this spec. Deleting a session still cascades to its projects.
