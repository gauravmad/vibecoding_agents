# Phase 4: The Plan as a Living Document — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the plan from a card into a document the founder can read, export and trust: written from grounded analysis, versioned, revised by the conversation itself, and reviewed by an automated CTO pass that cites what it found.

**Architecture:** `PlanRevision` finally gets repository and service code, and every write to `ChatSession.brief` goes through one `writeRevision` seam that bumps `planVersion` and records why. Plan generation gains a grounded analysis step before extraction. After any turn on a session that already has a plan, a cheap classifier decides whether the plan moved; only then does re-extraction run, emitting a new `plan-updated` SSE event. The CTO review reuses the existing research pipeline with `ResearchKind.REVIEW`, split across two requests for the same 60-second reason research is. On the frontend the document lives at its own route, rendered from the backend's `plan.md` through the existing `Markdown` component.

**Tech Stack:** Express 5, Kysely, `@google/genai` (grounded analysis), LangChain (`structured` for the classifier and extraction), zod 4, vitest; Next.js 16, React 19, the vendored `agents/*` primitives, Playwright.

**Spec:** `ai_cto_frontend/docs/specs/2026-09-02-workspace-intelligence-design.md` — §7.1 to §7.5 and the Phase 4 row of §12.

## Global Constraints

- Backend repo `C:\Users\DELL\Desktop\AI CTO\ai_cto_backend`, branch `workspace-intelligence-phase-4` from `master@d5ce15f`. Frontend repo `C:\Users\DELL\Desktop\AI CTO\ai_cto_frontend`, branch `workspace-intelligence-phase-4` from `chat-agents-revamp@0360c41`. Paths below are relative to whichever repo the task names.
- **No schema migration.** `PlanRevision`, `ChatSession.planVersion` and `ChatSession.review` all exist and are typed in `src/core/db/types.ts`. If you believe you need a migration, stop and report — you have misread the task.
- **`PlanRevision.sources` is a jsonb ARRAY column.** Every write goes through `jsonbArray()` from `src/core/db/jsonb.ts`. A bare JS array becomes a Postgres ARRAY literal and throws; an empty `[]` silently becomes `{}`. Objects need nothing. This is the house rule.
- **App Engine caps a request at 60s.** `CHAT_TURN_TIMEOUT_MS` 55s, `RESEARCH_DEADLINE_MS` 50s. The review is two requests for exactly that reason. Every streaming endpoint uses `SseStream`/`streamDeadline` and the "pull the first event before writing headers" rule from `chat.controller.ts`.
- **The `ChatEvent` union is the contract.** `chat.service.ts` and `ai_cto_frontend/src/lib/chat/sse.ts` must stay identical; `applyChatEvent` is an exhaustive switch, so the compiler names every site to touch.
- `src/lib/chat/api.ts` is `server-only`; client files import only TYPES; the browser never holds the backend token.
- Backend: `npm run typecheck`, `npm run lint`, and `node --env-file=.env node_modules/vitest/vitest.mjs run --project unit` (151 tests today) clean before every commit. `npm run test:unit` is broken (no env file) — do not use it.
- Frontend: `npx tsc --noEmit` and `npm test` (110 today) clean; `npm run build` before the phase's last commit.
- `exactOptionalPropertyTypes` is on in the backend; no `any` in either repo; every owner-facing query keeps `userId` in the WHERE clause.
- Ports: backend dev server on **4010** (`PORT=4010 npm run dev`); **never touch port 4000**. Frontend dev servers take 3070+.
- Local timestamps read ~5.5 hours old (naive columns, non-UTC machine). Known, local-only; never assert on absolute times.
- Gemini calls cost money. The review runs up to six grounded searches. Get scripts right by reading before running; one run, not five.
- Commit messages: imperative summary, blank line, then `Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>`.

## Design language

The document is the one surface a founder might print or hand to someone. It reads as a document, not as another dashboard panel.

| Element | Treatment |
| --- | --- |
| Page frame | `mx-auto max-w-3xl px-4 py-8 md:px-6`, inside `ScrollablePage` |
| Document body | the existing `<Markdown>` at its default prose sizes, on `vc-card rounded-2xl border border-border/70 bg-card/70 p-6 md:p-8` |
| Outline rail | sticky `hidden lg:block w-52 shrink-0`, entries `text-[12.5px] text-muted-foreground hover:text-foreground`, active `text-primary` |
| Toolbar | right-aligned row above the card: version `Select`, then Copy / Download / Print as `nexus-btn-glass rounded-full px-3 py-1.5 text-[12.5px]` |
| Version pill | `font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground` |
| Reviewing card | the existing `ResearchCard`, unchanged |
| Review section | rendered inside the document markdown (the backend already emits `## CTO review`); a `Re-review` button sits in the toolbar when the review is stale |
| Plan-updated chip | `inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-[color-mix(in_oklab,var(--nexus-accent)_10%,transparent)] px-2.5 py-1 text-[12px]` with a link to the document |
| Print | `@media print` hides the shell, the toolbar and the rail; the card loses its border, background and shadow |

---

## File structure

**Backend — create**
- `src/modules/chat/chat.revisions.repository.ts` — the only `PlanRevision` SQL.
- `src/modules/chat/chat.revisions.ts` + `chat.revisions.unit.test.ts` — `writeRevision`, `reasonFor`, the version arithmetic.
- `src/modules/chat/chat.review.ts` — the two-step CTO review.
- `scripts/probe-phase4.ts` — end-to-end probe.
- `scripts/backfill-plan-versions.ts` — one-off, for sessions whose plan predates versioning.

**Backend — modify**
- `chat.prompts.ts` — `PLAN_ANALYSIS_PROMPT`, `PLAN_CHANGE_PROMPT`, `REVIEW_PLAN_PROMPT`, `REVIEW_WRITE_PROMPT`.
- `chat.research.ts` — `kind` becomes a parameter.
- `chat.service.ts` — grounded `generatePlan`, `maybeRevisePlan`, `listRevisions`, `getPlanMarkdown(version?)`, the `plan-updated` event.
- `chat.schema.ts`, `chat.controller.ts`, `chat.routes.ts`, `chat.docs.ts`, `chat.types.ts`.
- `chat.repository.ts` — nothing, unless a review write needs it.

**Frontend — create**
- `src/app/dashboard/plan/[sessionId]/document/page.tsx`
- `src/components/chat/document/plan-document.tsx`, `outline-rail.tsx`, `version-picker.tsx`, `document-toolbar.tsx`, `review-runner.tsx`
- `src/lib/chat/outline.ts` + `.test.ts` — heading extraction from markdown.
- `src/app/api/chat/[sessionId]/plan/markdown/route.ts`, `.../revisions/route.ts`, `.../review/route.ts`, `.../review/write/route.ts`

**Frontend — modify**
- `src/lib/chat/api.ts`, `sse.ts`, `turns.ts` (+ test), `use-chat-session.ts`, `routes.ts`
- `src/components/chat/chat-session-view.tsx`, `plan-card.tsx`, `session/transcript.tsx`
- `src/app/globals.css` — the print block.

---

### Task 1: The PlanRevision repository and the version seam

**Files (backend):**
- Create: `src/modules/chat/chat.revisions.repository.ts`, `src/modules/chat/chat.revisions.ts`, `src/modules/chat/chat.revisions.unit.test.ts`

**Interfaces:**
- Consumes: `db`/`Executor`, `jsonbArray`, `Source` from `chat.plan.markdown.ts`, `repo.updateSession`/`SessionPatch` from `chat.repository.ts`.
- Produces:
```ts
// chat.revisions.repository.ts
export type RevisionRow = { id: string; sessionId: string; version: number; brief: unknown; reason: string; sources: unknown; createdAt: Date }
export type NewRevision = { sessionId: string; version: number; brief: unknown; reason: string; sources: Source[] }
export function insertRevision(values: NewRevision, ex?): Promise<RevisionRow>
export function listRevisions(sessionId: string, ex?): Promise<RevisionRow[]>          // version DESC
export function findRevision(sessionId: string, version: number, ex?): Promise<RevisionRow | undefined>
export function highestVersion(sessionId: string, ex?): Promise<number>                 // 0 when none

// chat.revisions.ts
export type RevisionView = { version: number; reason: string; createdAt: string }
export function toRevisionView(row: RevisionRow): RevisionView
export function nextVersion(current: number, highest: number): number
export function reasonFor(kind: 'initial' | 'rewrite' | 'refinement', detail?: string): string
export async function writeRevision(input: {
  userId: string; sessionId: string; brief: Record<string, unknown>; reason: string;
  sources?: Source[]; patch?: SessionPatch
}): Promise<number>
```
`writeRevision` is the ONE seam that writes a plan: it computes the next version, inserts the revision, and calls `repo.updateSession` with `{ ...patch, brief, planVersion }` so the session and its history can never disagree. It returns the new version.

- [ ] **Step 1: Write the failing test**

```ts
// src/modules/chat/chat.revisions.unit.test.ts
import { describe, expect, it } from 'vitest'
import { nextVersion, reasonFor, toRevisionView } from './chat.revisions.js'

/**
 * The pure half. `writeRevision` itself touches the database and is proved by the phase probe;
 * what is worth pinning here is the version arithmetic, because a wrong answer either collides
 * with the unique index or silently overwrites a founder's history.
 */

describe('nextVersion', () => {
  it('starts at one for a session with no plan and no history', () => {
    expect(nextVersion(0, 0)).toBe(1)
  })

  it('continues from the session counter when it agrees with the history', () => {
    expect(nextVersion(3, 3)).toBe(4)
  })

  it('takes the higher of the two when they disagree, so a version is never reused', () => {
    // A plan written before versioning: the session says 0, the history already has rows.
    expect(nextVersion(0, 2)).toBe(3)
    // A backfilled session counter ahead of an empty history.
    expect(nextVersion(5, 0)).toBe(6)
  })
})

describe('reasonFor', () => {
  it('names the three ways a plan comes to exist', () => {
    expect(reasonFor('initial')).toBe('Written from the conversation')
    expect(reasonFor('rewrite')).toBe('Rewritten from the conversation')
    expect(reasonFor('refinement', 'dropped payments from P0')).toBe('dropped payments from P0')
  })

  it('falls back to a generic refinement reason when the classifier gave none', () => {
    expect(reasonFor('refinement')).toBe('Updated from the conversation')
    expect(reasonFor('refinement', '   ')).toBe('Updated from the conversation')
  })

  it('trims and caps a long reason so one row cannot hold an essay', () => {
    const long = 'x'.repeat(300)
    const out = reasonFor('refinement', long)
    expect(out.length).toBe(200)
  })
})

describe('toRevisionView', () => {
  it('exposes only what the picker needs, with an ISO date', () => {
    expect(
      toRevisionView({
        id: 'r1',
        sessionId: 's1',
        version: 2,
        brief: { title: 'X' },
        reason: 'dropped payments',
        sources: [],
        createdAt: new Date('2026-09-04T10:00:00Z'),
      })
    ).toEqual({ version: 2, reason: 'dropped payments', createdAt: '2026-09-04T10:00:00.000Z' })
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `node --env-file=.env node_modules/vitest/vitest.mjs run --project unit src/modules/chat/chat.revisions.unit.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the repository**

```ts
// src/modules/chat/chat.revisions.repository.ts
import { db } from '../../core/db/index.js'
import type { Executor } from '../../core/db/index.js'
import { jsonbArray } from '../../core/db/jsonb.js'
import type { Source } from './chat.plan.markdown.js'

/**
 * The ONLY place PlanRevision SQL lives.
 *
 * Revisions are scoped by session rather than by user at this layer: every caller has already
 * proved ownership of the session, and a revision has no independent existence — the unique
 * index on (sessionId, version) is what makes a version number mean something.
 */

const REVISION_COLUMNS = ['id', 'sessionId', 'version', 'brief', 'reason', 'sources', 'createdAt'] as const

export type RevisionRow = {
  id: string
  sessionId: string
  version: number
  brief: unknown
  reason: string
  sources: unknown
  createdAt: Date
}

export type NewRevision = {
  sessionId: string
  version: number
  brief: unknown
  reason: string
  sources: Source[]
}

export function insertRevision(values: NewRevision, ex: Executor = db) {
  return ex
    .insertInto('PlanRevision')
    // `sources` is a jsonb ARRAY column: pg would otherwise render it as a Postgres array literal.
    .values({ ...values, sources: jsonbArray(values.sources) })
    .returning(REVISION_COLUMNS)
    .executeTakeFirstOrThrow()
}

/** Newest first — the picker lists them in the order a founder thinks about them. */
export function listRevisions(sessionId: string, ex: Executor = db) {
  return ex
    .selectFrom('PlanRevision')
    .select(REVISION_COLUMNS)
    .where('sessionId', '=', sessionId)
    .orderBy('version', 'desc')
    .execute()
}

export function findRevision(sessionId: string, version: number, ex: Executor = db) {
  return ex
    .selectFrom('PlanRevision')
    .select(REVISION_COLUMNS)
    .where('sessionId', '=', sessionId)
    .where('version', '=', version)
    .executeTakeFirst()
}

/**
 * The highest version this session has ever had, or 0.
 *
 * Read separately from `ChatSession.planVersion` on purpose: a plan written before versioning
 * existed leaves the counter at 0 with no rows, and a backfill leaves the counter ahead of the
 * rows. Taking the max of both is what stops a new revision colliding with the unique index.
 */
export async function highestVersion(sessionId: string, ex: Executor = db): Promise<number> {
  const row = await ex
    .selectFrom('PlanRevision')
    .select(eb => eb.fn.max<number>('version').as('version'))
    .where('sessionId', '=', sessionId)
    .executeTakeFirst()
  return Number(row?.version ?? 0)
}
```

- [ ] **Step 4: Write the service seam**

```ts
// src/modules/chat/chat.revisions.ts
import { logger } from '../../core/logging/index.js'
import * as repo from './chat.repository.js'
import * as revisions from './chat.revisions.repository.js'
import type { RevisionRow } from './chat.revisions.repository.js'
import type { Source } from './chat.plan.markdown.js'

/**
 * Every write to a plan goes through here.
 *
 * Before this, `generatePlan` wrote `ChatSession.brief` directly and `planVersion` sat at 0
 * forever. The problem with two writers is not that one of them is wrong — it is that the
 * session and its history can disagree, and then a version number means nothing. One seam
 * means the row and the counter move together or not at all.
 */

const MAX_REASON = 200

export type RevisionView = { version: number; reason: string; createdAt: string }

export function toRevisionView(row: RevisionRow): RevisionView {
  return { version: row.version, reason: row.reason, createdAt: new Date(row.createdAt).toISOString() }
}

/**
 * The next version number.
 *
 * The max of the two counters, never just one: a plan written before versioning leaves the
 * session at 0 with rows already present, and the unique index on (sessionId, version) turns
 * that disagreement into a 500 rather than a silent overwrite.
 */
export function nextVersion(current: number, highest: number): number {
  return Math.max(current, highest) + 1
}

const REASONS = {
  initial: 'Written from the conversation',
  rewrite: 'Rewritten from the conversation',
  refinement: 'Updated from the conversation',
} as const

/** One line saying why this version exists. It is the whole content of the version picker. */
export function reasonFor(kind: keyof typeof REASONS, detail?: string): string {
  const trimmed = detail?.trim()
  if (kind === 'refinement' && trimmed) return trimmed.slice(0, MAX_REASON)
  return REASONS[kind]
}

/**
 * Write a plan and its history together.
 *
 * Not a transaction, deliberately: the two statements hit different tables and a failure
 * between them leaves a revision row with no session pointing at it, which is inert and
 * visible, rather than a session claiming a version that was never recorded. If the session
 * update fails the caller sees the error and nothing is silently lost.
 */
export async function writeRevision(input: {
  userId: string
  sessionId: string
  brief: Record<string, unknown>
  reason: string
  sources?: Source[]
  patch?: repo.SessionPatch
}): Promise<number> {
  const [session, highest] = await Promise.all([
    repo.findSession(input.sessionId, input.userId),
    revisions.highestVersion(input.sessionId),
  ])
  if (!session) throw new Error('writeRevision called for a session the caller does not own')

  const version = nextVersion(session.planVersion, highest)

  await revisions.insertRevision({
    sessionId: input.sessionId,
    version,
    brief: input.brief,
    reason: input.reason.slice(0, MAX_REASON),
    sources: input.sources ?? [],
  })

  const updated = await repo.updateSession(input.sessionId, input.userId, {
    ...(input.patch ?? {}),
    brief: input.brief,
    planVersion: version,
  })
  if (!updated) throw new Error('writeRevision could not update the session')

  logger.info({ sessionId: input.sessionId, version }, 'chat: plan revision written')
  return version
}
```

`findSession` returns a `SessionRow` which has `planVersion` — confirm against `chat.types.ts`'s `SESSION_COLUMNS` before relying on it.

- [ ] **Step 5: Run the test, then the gates**

Run: `node --env-file=.env node_modules/vitest/vitest.mjs run --project unit src/modules/chat/chat.revisions.unit.test.ts`
Expected: 8 passed. Then `npm run typecheck && npm run lint && node --env-file=.env node_modules/vitest/vitest.mjs run --project unit`.

- [ ] **Step 6: Commit**

```bash
git add src/modules/chat/chat.revisions.repository.ts src/modules/chat/chat.revisions.ts src/modules/chat/chat.revisions.unit.test.ts
git commit -m "Give the plan a version history and one seam that writes it

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 2: The four new prompts

**Files (backend):** Modify `src/modules/chat/chat.prompts.ts`

**Interfaces:**
- Produces: `PLAN_ANALYSIS_PROMPT`, `PLAN_CHANGE_PROMPT`, `REVIEW_PLAN_PROMPT`, `REVIEW_WRITE_PROMPT` (all `string`), and `planContext(brief: unknown): string`.

- [ ] **Step 1: Add them after `RESEARCH_SYNTHESIS_PROMPT` and before `PLAN_PROMPT`**

```ts
/**
 * Check the plan against the world before writing it.
 *
 * The advisor is good at judgement and bad at prices. This is one grounded call whose whole job
 * is to catch the things a founder would discover a week later: that the tool is more expensive
 * than assumed, that the market has three incumbents nobody mentioned, that the timeline is
 * optimistic by a factor. Its output is prose the extraction reads alongside the transcript.
 */
export const PLAN_ANALYSIS_PROMPT = `
You are checking a founder's build plan against current reality, before it is written down.

Search for and report ONLY what would change the plan:
- what comparable products actually charge, and what this one plausibly could
- who is already doing this in their market, and how established they are
- current prices and free tiers for the tools this stack implies
- how long a team this size typically takes to ship something this size
- anything the conversation asserted that a search contradicts

Write it as short prose with numbers and dates. No advice, no plan, no structure — the plan is
written from this, not by it. If something cannot be checked, say so rather than guessing.
`.trim()

/**
 * Did this turn change the plan?
 *
 * Cheap and mechanical, run after every turn once a plan exists. It has to be conservative:
 * a false positive rewrites a plan the founder did not ask to change, and the reason it gives
 * becomes the line in their version history.
 */
export const PLAN_CHANGE_PROMPT = `
A build plan already exists for this conversation. Read the plan and the exchange that just
happened, and decide whether the exchange CHANGED the plan.

It changed the plan only if the founder decided something different about WHAT gets built: a
feature moved between P0, P1 and P2; something was added or cut; the stack, the tier, the form
factor or the timeline changed; the core outcome was restated differently.

It did NOT change the plan if the exchange was a question, a clarification, an explanation, an
aside, or the advisor restating what is already there. Talking about a feature is not deciding
about it.

When it changed, give a `reason` of at most twelve words, phrased as what changed, in the
founder's own terms — "dropped payments from P0", "moved to tier 2 for the worker queue". When
it did not, `reason` is an empty string.

Be conservative. When you are unsure, it did not change.
`.trim()

/**
 * What a CTO would go and check before letting this plan be built.
 *
 * Distinct from the plan analysis: that one runs before the plan exists and shapes it; this one
 * runs against a finished plan and looks for what it got wrong.
 */
export const REVIEW_PLAN_PROMPT = `
You are planning the research for a technical review of a founder's build plan.

Write the searches that would tell an experienced CTO whether this plan is sound. Between three
and six of them, each a different angle:
- who else is already serving this market, and how
- what customers in this market actually pay
- regulation, licensing or compliance this product would touch
- known limits, costs or failure modes of the stack it chose
- what teams building this kind of product usually underestimate

Also write a one-line GOAL: what the founder will be able to decide once these are answered.

Do not review the plan here. Plan the searches only.
`.trim()

/**
 * The review itself.
 *
 * Written to be read by someone who is about to spend a month on this, so it leads with what
 * would change their mind and separates what the sources said from what the reviewer thinks.
 */
export const REVIEW_WRITE_PROMPT = `
Write a short technical review of this build plan, using the research notes below.

Structure it as markdown with these sections, in this order, omitting any section you have
nothing real to say in:

## What holds up
## What to check before you build
## What the plan is missing
## What the research could not settle

Rules:
- cite with [n] immediately after any claim that came from a note
- be specific: name the competitor, the price, the regulation
- keep your own judgement clearly separate from what the sources said
- do not restate the plan back at them, and do not rewrite it — this is a review, not a revision
- if the plan is sound, say so plainly and briefly rather than inventing concerns

Do not include a top-level heading; the document supplies one.
`.trim()

/** The plan, as the analysis and review calls read it. */
export function planContext(brief: unknown): string {
  return brief && typeof brief === 'object' && !Array.isArray(brief)
    ? `The plan:\n${JSON.stringify(brief, null, 2)}`
    : 'No plan has been written yet.'
}
```

- [ ] **Step 2: Gates and commit**

```bash
npm run typecheck && npm run lint && node --env-file=.env node_modules/vitest/vitest.mjs run --project unit
git add src/modules/chat/chat.prompts.ts
git commit -m "Add the plan analysis, change classifier and CTO review prompts

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 3: Grounded plan generation, writing version 1

**Files (backend):** Modify `src/modules/chat/chat.service.ts`; create `scripts/backfill-plan-versions.ts` and add `"backfill:plan-versions"` to `package.json`.

**Interfaces:**
- Consumes: `groundedNote` from `chat.gemini.ts`, `writeRevision`/`reasonFor` (Task 1), `PLAN_ANALYSIS_PROMPT`/`planContext` (Task 2).
- Produces: `generatePlan(userId, sessionId)` unchanged in signature but now grounded, writing a revision and bumping `planVersion`; a one-off backfill script.

- [ ] **Step 1: Ground the extraction**

In `generatePlan`, between the readiness check and `extractPlan`:

```ts
  /*
   * One grounded pass before the plan is written.
   *
   * The founder's estimates are the thing most likely to be wrong in a plan they will spend a
   * month on, and they are exactly what a search can check. This is a single call, and it is
   * allowed to fail: a plan written without it is the plan we wrote last week, which is still
   * a plan. A plan that never gets written because a search timed out is not.
   */
  let analysis: { text: string; sources: Source[] } = { text: '', sources: [] }
  try {
    const note = await groundedNote({
      system: PLAN_ANALYSIS_PROMPT,
      prompt: `${planContext(null)}\n\nThe conversation so far:\n${transcriptOf(messages)}`,
      think: true,
    })
    analysis = { text: note.text, sources: note.sources }
  } catch (err) {
    logger.warn({ err, sessionId }, 'chat: plan analysis failed; writing the plan without it')
  }
```

Then pass it into extraction. `extractPlan` currently takes `messages`; give it a second parameter:

```ts
async function extractPlan(
  messages: MessageRow[],
  analysis: string
): Promise<Record<string, unknown> | null> {
  const turns: LlmTurn[] = [
    { role: 'system', content: PLAN_PROMPT },
    { role: 'user', content: transcriptOf(messages) },
  ]
  if (analysis.trim().length > 0) {
    // After the transcript, so the founder's own words lead and the check qualifies them.
    turns.push({
      role: 'system',
      content: `Current market and cost checks, from a grounded search. Prefer these over any figure the conversation assumed:\n${analysis}`,
    })
  }
  return structured(z.record(z.string(), z.unknown()), turns, 'build_plan')
}
```

- [ ] **Step 2: Route the write through the seam**

Replace the tail of `generatePlan` (the `repo.updateSession` + `writeAudit` + return) with:

```ts
  // `brief` and `planVersion` now move together — see chat.revisions.ts for why that matters.
  const { brief, ...rest } = patch
  const version = await writeRevision({
    userId,
    sessionId,
    brief: (brief ?? plan) as Record<string, unknown>,
    reason: reasonFor(session.planVersion > 0 ? 'rewrite' : 'initial'),
    sources: analysis.sources,
    patch: rest,
  })

  await writeAudit({ entityType: 'ChatSession', entityId: sessionId, action: 'PLAN_READY', actorId: userId })
  logger.info({ sessionId, version }, 'chat: plan written on request')
  return (brief ?? plan) as Record<string, unknown>
```

Keep every existing behaviour: the readiness check, the `ConflictError('PLAN_NOT_READY', …, { missing })`, the kit validation and module filtering, and the title write.

- [ ] **Step 3: The backfill**

```ts
// scripts/backfill-plan-versions.ts
import { db } from '../src/core/db/index.js'

/**
 * Give every plan written before versioning a version 1.
 *
 * Phase 1 added the columns; nothing wrote them until Phase 4, so a founder with a plan from
 * last week has `planVersion` 0 and no history. Without this their first refinement becomes
 * "version 1" of a plan they have had for a month, and the document shows no origin.
 *
 * Idempotent: it only touches sessions with a brief, planVersion 0, and no revisions.
 * Run once with `npm run backfill:plan-versions`.
 */
const sessions = await db
  .selectFrom('ChatSession')
  .select(['id', 'brief', 'createdAt'])
  .where('brief', 'is not', null)
  .where('planVersion', '=', 0)
  .execute()

let written = 0
for (const session of sessions) {
  const existing = await db
    .selectFrom('PlanRevision')
    .select('id')
    .where('sessionId', '=', session.id)
    .executeTakeFirst()
  if (existing) continue

  await db
    .insertInto('PlanRevision')
    .values({
      sessionId: session.id,
      version: 1,
      brief: session.brief,
      reason: 'Written from the conversation',
      sources: JSON.stringify([]),
    })
    .execute()
  await db.updateTable('ChatSession').set({ planVersion: 1 }).where('id', '=', session.id).execute()
  written += 1
}

console.log(`backfilled ${written} of ${sessions.length} candidate session(s)`)
await db.destroy()
```

Note the literal `JSON.stringify([])` — an empty array must not go in bare (it would store `{}`). Use `jsonbArray([])` if you prefer the helper; either is correct as long as it is not a bare `[]`.

- [ ] **Step 4: Run the backfill, then the gates**

Run: `npm run backfill:plan-versions`. Record how many sessions it touched. Run it a second time and confirm it reports 0 written — that is the idempotence check. Then `npm run typecheck && npm run lint && node --env-file=.env node_modules/vitest/vitest.mjs run --project unit`.

- [ ] **Step 5: Commit**

```bash
git add src/modules/chat/chat.service.ts scripts/backfill-plan-versions.ts package.json
git commit -m "Ground the plan before writing it, and record it as version one

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 4: Refinement through the conversation

**Files (backend):** Modify `chat.service.ts` (the `ChatEvent` union, `sendMessage`, add `maybeRevisePlan`), `chat.types.ts` (a `planUpdated` payload type if one helps).

**Interfaces:**
- Consumes: `structured`, `PLAN_CHANGE_PROMPT` (Task 2), `writeRevision`/`reasonFor` (Task 1), `extractPlan`.
- Produces: `ChatEvent` gains `{ type: 'plan-updated'; plan: Record<string, unknown>; version: number; reason: string }`; `maybeRevisePlan(userId, sessionId, exchange)` private, returning a `ChatEvent | null`.

- [ ] **Step 1: Extend the union**

Add, next to `plan-offer`:

```ts
  /** The conversation changed the plan, and a new revision was written. */
  | { type: 'plan-updated'; plan: Record<string, unknown>; version: number; reason: string }
```

- [ ] **Step 2: The classifier and the re-extraction**

```ts
const planChangeSchema = z.object({ changed: z.boolean(), reason: z.string() })

/**
 * After a turn, decide whether the plan moved — and only then rewrite it.
 *
 * Two calls, not one, and the cheap one gates the expensive one. Re-extracting after every turn
 * would cost a structured call per message and, worse, would let an unrelated aside quietly
 * reword a plan the founder has already agreed. The classifier is deliberately conservative for
 * the same reason: the cost of missing a change is that the founder asks again, and the cost of
 * inventing one is that their plan changes under them.
 *
 * Never throws. A plan that fails to update is a plan that stayed the same, which is a
 * survivable wrong answer; taking the founder's turn down with it is not.
 */
async function maybeRevisePlan(
  userId: string,
  sessionId: string,
  exchange: { question: string; answer: string }
): Promise<ChatEvent | null> {
  try {
    const session = await repo.findSession(sessionId, userId)
    const current = session?.brief as Record<string, unknown> | null
    if (!session || !current || Object.keys(current).length === 0) return null

    const verdict = await structured(
      planChangeSchema,
      [
        { role: 'system', content: PLAN_CHANGE_PROMPT },
        {
          role: 'user',
          content: `${planContext(current)}\n\nThe exchange that just happened:\nFOUNDER: ${exchange.question}\n\nADVISOR: ${exchange.answer}`,
        },
      ],
      'plan_change'
    )
    if (!verdict?.changed) return null

    const messages = (await repo.listMessages(sessionId)).filter(m => m.role !== 'SYSTEM')
    const revised = await extractPlan(messages, '')
    if (!revised || Object.keys(revised).length === 0) return null

    const version = await writeRevision({
      userId,
      sessionId,
      brief: revised,
      reason: reasonFor('refinement', verdict.reason),
    })

    return { type: 'plan-updated', plan: revised, version, reason: reasonFor('refinement', verdict.reason) }
  } catch (err) {
    logger.warn({ err, sessionId }, 'chat: plan refinement failed')
    return null
  }
}
```

Re-extraction passes an empty analysis on purpose: a refinement is about what the founder just decided, and a second grounded call per turn would be the most expensive thing in the product.

- [ ] **Step 3: Call it in `sendMessage`**

Immediately after the existing `maybePlanOffer` block (which returns null once a plan exists, so the two are mutually exclusive):

```ts
  // Runs only when a plan already exists, which is exactly when `maybePlanOffer` returns null.
  const revised = await maybeRevisePlan(userId, sessionId, { question: content, answer: reply })
  if (revised) yield revised
```

Place it before `maybeCompact` and before the final `session` event, so the founder sees the update in the same turn and the trailing `session` event carries the new `planVersion`.

- [ ] **Step 4: Gates and commit**

```bash
npm run typecheck && npm run lint && node --env-file=.env node_modules/vitest/vitest.mjs run --project unit
git add src/modules/chat
git commit -m "Let the conversation revise the plan, one version at a time

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 5: The CTO review, in two requests

**Files (backend):** Create `src/modules/chat/chat.review.ts`; modify `chat.research.ts` (parameterise `kind`), `chat.service.ts`, `chat.schema.ts`, `chat.controller.ts`, `chat.routes.ts`, `chat.docs.ts`.

**Interfaces:**
- Consumes: `runResearch`, `findRun`, `notesForPrompt`, `streamAdvisor`, `REVIEW_PLAN_PROMPT`/`REVIEW_WRITE_PROMPT`/`planContext`, `repo.updateSession`.
- Produces:
  - `runResearch` gains `kind: ResearchKind` in its input (default `'TURN'` so existing callers are untouched) and a `promptOverride?: { plan: string; note?: string }` so the review can supply `REVIEW_PLAN_PROMPT` instead of `RESEARCH_PLAN_PROMPT`.
  - `service.reviewPlan(userId, sessionId, signal?)` → `AsyncGenerator<ChatEvent>` — the research half.
  - `service.writeReview(userId, sessionId, runId, signal?)` → `AsyncGenerator<ChatEvent>` — streams the review markdown as `delta` events, then stores it and yields a final `session`.
  - `POST /chat/sessions/:id/plan/review` and `POST /chat/sessions/:id/plan/review/write` (body `{ runId }`), both SSE, both `messageLimit`.
  - `ChatSession.review` is written as `{ markdown, sources, planVersion, createdAt }` — the shape `core/db/types.ts` already documents.

- [ ] **Step 1: Parameterise the research kind**

In `chat.research.ts`, add `kind?: ResearchKind` and `planPrompt?: string` to `runResearch`'s input, defaulting to `'TURN'` and `RESEARCH_PLAN_PROMPT`. Use them at the `insertRun` call and the planner call. Every existing caller is unchanged.

- [ ] **Step 2: `chat.review.ts`**

```ts
// src/modules/chat/chat.review.ts
import { config } from '../../core/config/index.js'
import { logger } from '../../core/logging/index.js'
import { NotFoundError, ConflictError } from '../../core/errors/index.js'
import { streamAdvisor } from './chat.gemini.js'
import { REVIEW_WRITE_PROMPT, planContext } from './chat.prompts.js'
import { notesForPrompt } from './chat.research.pure.js'
import type { ResearchNote } from './chat.research.pure.js'
import { findRun } from './chat.research.repository.js'
import type { Source } from './chat.plan.markdown.js'

/**
 * The review's second half: turn a completed REVIEW run into markdown.
 *
 * Split from the run for the same reason a research turn is — six grounded searches plus a
 * written review does not fit in one App Engine request. The split is also what lets the
 * founder watch the searches land before any prose appears.
 */
export type ReviewResult = { markdown: string; sources: Source[] }

export async function* streamReview(input: {
  sessionId: string
  runId: string
  brief: unknown
  signal?: AbortSignal
}): AsyncGenerator<{ type: 'delta'; text: string }, ReviewResult, unknown> {
  const run = await findRun(input.runId, input.sessionId)
  if (!run) throw new NotFoundError('That review run does not belong to this session')
  if (run.status !== 'DONE') {
    throw new ConflictError('REVIEW_NOT_READY', 'That review run has not finished')
  }

  const notes = (Array.isArray(run.notes) ? run.notes : []) as ResearchNote[]
  const sources = (Array.isArray(run.sources) ? run.sources : []) as Source[]

  let markdown = ''
  for await (const event of streamAdvisor({
    system: REVIEW_WRITE_PROMPT,
    turns: [
      {
        role: 'user',
        content: `${planContext(input.brief)}\n\n${notesForPrompt(run.goal ?? 'review this plan', notes)}`,
      },
    ],
    // Search off: the notes are already grounded, and grounding again would renumber the
    // citations the notes taught the model to use.
    modes: { search: false, think: true, research: false },
    ...(input.signal ? { signal: input.signal } : {}),
  })) {
    if (event.type === 'delta') {
      markdown += event.delta
      yield { type: 'delta', text: event.delta }
    }
  }

  logger.info({ sessionId: input.sessionId, runId: input.runId, chars: markdown.length }, 'chat: review written')
  return { markdown: markdown.trim(), sources }
}
```

`streamAdvisor` accepts a `system` string and a `turns` array; check its exact signature in `chat.gemini.ts` and match it. Its thought events are ignored here on purpose — a review's reasoning is not shown.

- [ ] **Step 3: The two service generators**

In `chat.service.ts`:

```ts
/** The review's first half: plan and run the searches, as a REVIEW-kind run. */
export async function* reviewPlan(
  userId: string,
  sessionId: string,
  signal?: AbortSignal
): AsyncGenerator<ChatEvent, void, unknown> {
  if (!nativeModelReady()) throw new UpstreamError('The chat model is not configured on this server')
  const session = await requireSession(userId, sessionId)
  const plan = session.brief as Record<string, unknown> | null
  if (!plan || Object.keys(plan).length === 0) {
    throw new ConflictError('PLAN_NOT_READY', 'Write the plan before reviewing it')
  }

  for await (const event of runResearch({
    userId,
    sessionId,
    kind: 'REVIEW',
    planPrompt: REVIEW_PLAN_PROMPT,
    question: `Review this build plan: ${typeof plan.title === 'string' ? plan.title : 'untitled'}`,
    brief: plan,
    recent: '',
    ...(signal ? { signal } : {}),
  })) {
    yield event
  }
}

/** The review's second half: write it, store it, and hand back the refreshed session. */
export async function* writeReview(
  userId: string,
  sessionId: string,
  runId: string,
  signal?: AbortSignal
): AsyncGenerator<ChatEvent, void, unknown> {
  const session = await requireSession(userId, sessionId)
  const plan = session.brief as Record<string, unknown> | null
  if (!plan) throw new ConflictError('PLAN_NOT_READY', 'Write the plan before reviewing it')

  const generator = streamReview({
    sessionId,
    runId,
    brief: plan,
    ...(signal ? { signal } : {}),
  })

  let result: ReviewResult | undefined
  while (true) {
    const next = await generator.next()
    if (next.done) {
      result = next.value
      break
    }
    yield next.value
  }

  if (!result || result.markdown.length === 0) {
    yield { type: 'error', message: 'The review came back empty. Try again in a moment.' }
    return
  }

  // An object, not an array, so it needs no jsonbArray — but its `sources` member is an array
  // INSIDE an object, which pg serialises correctly as part of the object.
  await repo.updateSession(sessionId, userId, {
    review: {
      markdown: result.markdown,
      sources: result.sources,
      planVersion: session.planVersion,
      createdAt: new Date().toISOString(),
    },
  })

  const refreshed = await repo.findSession(sessionId, userId)
  if (refreshed) {
    yield { type: 'session', session: toChatSession(refreshed as SessionRow, await repo.countMessages(sessionId)) }
  }
}
```

The `review.planVersion` field is what makes a review staleness-checkable: the frontend compares it to the session's current `planVersion`.

- [ ] **Step 4: Schema, controller, routes, docs**

`chat.schema.ts`: `export const reviewWriteBody = z.object({ runId: z.uuid() })`.

`chat.controller.ts`: two controllers, both exact copies of `research`'s SSE structure — `reviewPlan` with `config.RESEARCH_DEADLINE_MS` and the timeout message "The review took too long and was stopped. Try again."; `writeReview` with `config.CHAT_TURN_TIMEOUT_MS` and "That took too long and was stopped. Try again." Both pass `deadline.signal`.

`chat.routes.ts`, after the plan route:

```ts
/*
 * The review is the most expensive button in the product: a planner call, up to six grounded
 * searches, then a long generation. It gets the message budget, and it is two requests because
 * one cannot hold it.
 */
chatRouter.post('/sessions/:id/plan/review', requireAuth, messageLimit, controller.reviewPlan)
chatRouter.post('/sessions/:id/plan/review/write', requireAuth, messageLimit, controller.writeReview)
```

`chat.docs.ts`: register both with `text/event-stream` 200s and errors 401/404/409/429.

- [ ] **Step 5: Gates and commit**

```bash
npm run typecheck && npm run lint && node --env-file=.env node_modules/vitest/vitest.mjs run --project unit
git add src/modules/chat
git commit -m "Review the plan with the research pipeline, in two requests

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 6: Reading the history and a specific version

**Files (backend):** Modify `chat.service.ts`, `chat.types.ts`, `chat.schema.ts`, `chat.controller.ts`, `chat.routes.ts`, `chat.docs.ts`.

**Interfaces:**
- Produces:
  - `GET /chat/sessions/:id/revisions` → `{ data: RevisionView[] }`, newest first.
  - `GET /chat/sessions/:id/plan.md?version=N` → that revision's markdown; omitting `version` keeps today's behaviour (the current plan).
  - `service.listRevisions(userId, sessionId): Promise<RevisionView[]>`
  - `service.getPlanMarkdown(userId, sessionId, version?)` — when `version` is given, renders that revision's `brief` with `{ version }` and the revision's own sources, and WITHOUT the review (a review belongs to the version it reviewed).

- [ ] **Step 1: The service**

```ts
export async function listRevisions(userId: string, sessionId: string): Promise<RevisionView[]> {
  await requireSession(userId, sessionId)
  return (await revisions.listRevisions(sessionId)).map(toRevisionView)
}
```

Extend `getPlanMarkdown`:

```ts
export async function getPlanMarkdown(
  userId: string,
  sessionId: string,
  version?: number
): Promise<string> {
  const session = await requireSession(userId, sessionId)

  if (version !== undefined) {
    const revision = await revisions.findRevision(sessionId, version)
    if (!revision) throw new NotFoundError('That version of the plan does not exist')
    const plan = revision.brief as Record<string, unknown>
    /*
     * An older version renders WITHOUT the review.
     *
     * The review was written against one version of the plan; attaching it to a different one
     * would attribute findings to a document that never had them.
     */
    return renderPlanMarkdown(plan, {
      version: revision.version,
      sources: Array.isArray(revision.sources) ? (revision.sources as Source[]) : [],
    })
  }

  const plan = session.brief as Record<string, unknown> | null
  if (!plan || Object.keys(plan).length === 0) throw new NotFoundError('That session has no plan yet')
  const review = session.review as { markdown: string; sources?: Source[]; planVersion?: number } | null
  return renderPlanMarkdown(plan, {
    version: session.planVersion,
    ...(review && typeof review.markdown === 'string' ? { review } : {}),
  })
}
```

- [ ] **Step 2: Schema, controller, routes, docs**

`chat.schema.ts`: `export const planMarkdownQuery = z.object({ version: z.coerce.number().int().positive().optional() })`.

`chat.controller.ts`: `planMarkdown` parses the query and forwards `version`; add a `revisions` controller returning `ok(res, await service.listRevisions(...))`.

`chat.routes.ts`: `chatRouter.get('/sessions/:id/revisions', requireAuth, controller.revisions)`.

`chat.docs.ts`: register the revisions route and add the `version` query parameter to the existing `plan.md` registration.

Also extend the `chatSession` view in `chat.types.ts` with `reviewVersion: z.int().nullable()` — read from `review.planVersion` — so the frontend can tell a stale review from a current one without a second request. Update `toChatSession` accordingly and add a case to `chat.types.unit.test.ts`.

- [ ] **Step 3: Gates and commit**

```bash
npm run typecheck && npm run lint && node --env-file=.env node_modules/vitest/vitest.mjs run --project unit
git add src/modules/chat
git commit -m "Serve the plan's history and any single version of it

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 7: Backend probe

**Files (backend):** Create `scripts/probe-phase4.ts`; add `"probe:phase4"` to `package.json`.

- [ ] **Step 1: Write it**

Copy `scripts/probe-phase3.ts` lines 1–140 wholesale (the `api`/`status`/`check` helpers, the local SSE type mirror, `parseFrame`, `readSse`, `stream`, `find`, `indicesOf`) and its `finally` cleanup. Then assert, in order:

1. Register; create a session; send enough turns that a plan can be written (three or four substantive messages describing a business). Assert a `plan-offer` arrives.
2. `POST /plan`. Assert it returns a plan object; then `GET /sessions/:id` and assert `planVersion === 1` and `planReady` is true.
3. `GET /sessions/:id/revisions`. Assert exactly one revision, `version: 1`, with a non-empty `reason`.
4. `GET /sessions/:id/plan.md`. Assert it contains the plan title and `_Plan version 1_`.
5. Send a turn that plainly changes scope ("Drop payments entirely for now — we'll take cash."). Assert a `plan-updated` event arrives with `version === 2` and a non-empty `reason`, and that `GET /sessions/:id` now reports `planVersion === 2`.
6. Send a turn that plainly does NOT change scope ("What does P0 mean again?"). Assert NO `plan-updated` event arrives and `planVersion` stays 2.
7. `GET /sessions/:id/revisions` → two revisions, versions 2 then 1. `GET /sessions/:id/plan.md?version=1` renders `_Plan version 1_` and does NOT contain `## CTO review`.
8. `POST /plan/review` → assert `research-plan` (3–6 queries), one `research-step` per query, `research-done`; capture `runId`; assert the whole request took under 45 seconds.
9. `POST /plan/review/write` with that `runId` → assert `delta` events arrive and a final `session` event; then `GET /sessions/:id/plan.md` contains `## CTO review` and `## Sources`, and `GET /sessions/:id` reports `hasReview` true and `reviewVersion === 2`.
10. `POST /plan/review/write` with a `runId` from a DIFFERENT session → 404 or 409.

- [ ] **Step 2: Run it once**

Terminal 1: `PORT=4010 npm run dev`. Terminal 2: `PROBE_API=http://localhost:4010/api/v1 npm run probe:phase4`.
Expected: every line PASS, the probe user deleted, exit 0. Record the review request's wall-clock time and the number of sources it found. A FAIL is a defect in the code, not the probe — fix the code and re-run once.

- [ ] **Step 3: Commit**

```bash
git add scripts/probe-phase4.ts package.json
git commit -m "Probe versioning, refinement and the CTO review end to end

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 8: The frontend contract

**Files (frontend):**
- Modify: `src/lib/chat/api.ts`, `sse.ts`, `turns.ts`, `turns.test.ts`, `use-chat-session.ts`, `routes.ts`
- Create: `src/app/api/chat/[sessionId]/plan/markdown/route.ts`, `.../plan/revisions/route.ts`, `.../plan/review/route.ts`, `.../plan/review/write/route.ts`

**Interfaces:**
- Produces: `type PlanRevisionView = { version: number; reason: string; createdAt: string }`; `ChatSession` gains `reviewVersion: number | null`; `listPlanRevisions(id)`, `getPlanMarkdown(id, version?)`, `openReviewStream(id)`, `openReviewWriteStream(id, runId)`; `ChatEvent` gains `plan-updated`; `ChatTurnsState` gains `planUpdate: { version: number; reason: string } | null`; `routes.planDocument(id)`.

- [ ] **Step 1: Write the failing reducer test**

```ts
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
```

- [ ] **Step 2: Run it to verify it fails, then implement**

`sse.ts`: add the variant, mirroring the backend exactly — `{ type: "plan-updated"; plan: BuildPlan; version: number; reason: string }`.

`turns.ts`: add `planUpdate` to `ChatTurnsState` (initialised `null` wherever the state is seeded — grep for every literal), and the case:

```ts
    case "plan-updated": {
      // Not `planJustLanded`: that banner announces a plan appearing, and this is one changing.
      return { ...state, plan: event.plan, planUpdate: { version: event.version, reason: event.reason } };
    }
```

`api.ts`: add the type and the four calls beside `getPlanMarkdown`, following the existing patterns (`call` for JSON, a raw `fetch` for markdown and for the two streams).

`routes.ts`: `planDocument: (id: string) => \`/dashboard/plan/${id}/document\``.

The four route handlers mirror the existing ones under `[sessionId]/`: JSON for revisions, `text/markdown` passthrough for markdown, and the SSE header set for the two review streams.

`use-chat-session.ts`: return `planUpdate` from the hook, and seed `planUpdate: null` in the initial state.

- [ ] **Step 3: Gates and commit**

```bash
npx vitest run src/lib/chat/turns.test.ts && npm test && npx tsc --noEmit
git add src/lib/chat src/app/api/chat/[sessionId]/plan
git commit -m "Extend the frontend contract for revisions, review and plan updates

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 9: The plan document page

**Files (frontend):**
- Create: `src/lib/chat/outline.ts` + `outline.test.ts`; `src/app/dashboard/plan/[sessionId]/document/page.tsx`; `src/components/chat/document/plan-document.tsx`, `outline-rail.tsx`, `version-picker.tsx`, `document-toolbar.tsx`
- Modify: `src/app/globals.css` (the print block)

**Interfaces:**
- Consumes: `getPlanMarkdown(id, version?)`, `listPlanRevisions(id)`, `getSession(id)` (server-side), the existing `Markdown`, `copyText` from `src/lib/clipboard.ts`.
- Produces: `type Heading = { depth: 2 | 3; text: string; id: string }`; `extractHeadings(markdown: string): Heading[]`; `slugify(text: string): string`; the page and its three client islands.

- [ ] **Step 1: Write the failing outline test**

```ts
import { describe, expect, it } from "vitest";
import { extractHeadings, slugify } from "@/lib/chat/outline";

describe("slugify", () => {
  it("lowercases, strips punctuation and joins with hyphens", () => {
    expect(slugify("Build this — and only this")).toBe("build-this-and-only-this");
    expect(slugify("What's missing?")).toBe("whats-missing");
  });
  it("never returns an empty string", () => {
    expect(slugify("###")).toBe("section");
  });
});

describe("extractHeadings", () => {
  it("takes level two and three headings in document order", () => {
    const md = "# Title\n\nprose\n\n## At a glance\n\n### Stack\n\n## Sources\n";
    expect(extractHeadings(md)).toEqual([
      { depth: 2, text: "At a glance", id: "at-a-glance" },
      { depth: 3, text: "Stack", id: "stack" },
      { depth: 2, text: "Sources", id: "sources" },
    ]);
  });

  it("ignores a hash inside a fenced code block", () => {
    const md = "## Real\n\n```\n## Not a heading\n```\n\n## Also real\n";
    expect(extractHeadings(md).map((h) => h.text)).toEqual(["Real", "Also real"]);
  });

  it("disambiguates repeated headings so anchors stay unique", () => {
    expect(extractHeadings("## Sources\n\n## Sources\n").map((h) => h.id)).toEqual(["sources", "sources-2"]);
  });

  it("returns an empty list for a document with no headings", () => {
    expect(extractHeadings("just prose\n")).toEqual([]);
  });
});
```

- [ ] **Step 2: Implement `outline.ts`**

Parse line by line, tracking fenced code blocks with a ```` ``` ```` toggle, matching `/^(##|###)\s+(.+?)\s*$/`. `slugify` lowercases, strips anything that is not a letter, digit, space or hyphen, collapses whitespace to single hyphens, trims hyphens, and falls back to `"section"`. Track seen ids in a `Map` and append `-2`, `-3` on collision.

- [ ] **Step 3: The page**

```tsx
// src/app/dashboard/plan/[sessionId]/document/page.tsx
export default async function PlanDocumentPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ version?: string }>;
}) {
  const { sessionId } = await params;
  const { version } = await searchParams;
  const requested = Number(version) || undefined;

  try {
    const [session, markdown, revisions] = await Promise.all([
      getSession(sessionId),
      getPlanMarkdown(sessionId, requested),
      listPlanRevisions(sessionId).catch(() => []),
    ]);
    return (
      <ScrollablePage>
        <PlanDocument
          session={session}
          markdown={markdown}
          revisions={revisions}
          version={requested ?? session.planVersion}
        />
      </ScrollablePage>
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}
```

`getPlanMarkdown` throws a 404-shaped `ApiError` when there is no plan, which `notFound()` handles — so a session without a plan gets Next's not-found page rather than an empty document. Add `metadata = { title: "Plan" }`.

- [ ] **Step 4: The components**

`plan-document.tsx` (server component): a two-column layout — `OutlineRail` (client, needs scroll spy) on the left at `lg` and up, the document card on the right containing `<Markdown sources={reviewSources}>{markdown}</Markdown>`. Above the card, `DocumentToolbar` (client). Headings inside the markdown need ids for the rail to link to: pass an `idFor` map into `Markdown`'s `h2`/`h3` overrides, or wrap the rendered output in a container and let `OutlineRail` resolve headings by text at mount. Prefer the former — add an optional `headingIds?: Map<string, string>` prop to `Markdown` that its `h2`/`h3` overrides consult; that keeps the anchor generation in one place with `extractHeadings`.

`outline-rail.tsx` (client): the heading list as anchor links, `depth === 3` indented; an `IntersectionObserver` marks the active one.

`version-picker.tsx` (client): a `Select` of `v{n} · {reason}` with the current version selected; choosing one navigates to `?version=n` (and the current version navigates with no param). A "current" link appears when viewing an older version.

`document-toolbar.tsx` (client): the version picker, then Copy (via `copyText(markdown)`), Download (a Blob and an object URL, filename from the plan title slug plus the version), and Print (`window.print()`). Add "Re-review" when `session.hasReview && session.reviewVersion !== session.planVersion`, and "Review this plan" when `!session.hasReview` — both open the review runner from Task 10.

- [ ] **Step 5: Print styles**

Append to `globals.css`:

```css
/*
 * The plan is the one thing in here somebody prints or turns into a PDF, usually to hand to a
 * cofounder or an investor. Everything that is chrome on screen is noise on paper.
 */
@media print {
  [data-slot="sidebar"],
  [data-slot="sidebar-gap"],
  [data-print-hide] {
    display: none !important;
  }
  [data-print-document] {
    border: 0 !important;
    background: transparent !important;
    box-shadow: none !important;
    padding: 0 !important;
    max-width: none !important;
  }
  body {
    background: white !important;
    color: black !important;
  }
}
```

Mark the toolbar, the rail and the topbar with `data-print-hide`, and the document card with `data-print-document`. Verify the sidebar's real `data-slot` values in `components/ui/sidebar.tsx` rather than trusting these.

- [ ] **Step 6: Gates and commit**

```bash
npx vitest run src/lib/chat/outline.test.ts && npm test && npx tsc --noEmit && npm run build
git add src/lib/chat/outline.ts src/lib/chat/outline.test.ts src/app/dashboard/plan src/components/chat/document src/app/globals.css src/components/chat/markdown.tsx
git commit -m "Render the plan as a document with an outline, versions and export

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 10: The review runner and the plan-updated chip

**Files (frontend):**
- Create: `src/components/chat/document/review-runner.tsx`
- Modify: `src/components/chat/chat-session-view.tsx`, `src/components/chat/plan-card.tsx`, `src/components/chat/session/transcript.tsx`

**Interfaces:**
- Consumes: `openReviewStream`/`openReviewWriteStream` through the route handlers, `readSseStream`, `ResearchCard`, `planUpdate` from the hook.
- Produces: `<ReviewRunner sessionId hasReview stale />` — a button that runs both requests in sequence, showing the `ResearchCard` while the searches run and a streaming preview while the markdown writes, then calls `router.refresh()` so the document re-renders with the review in it.

- [ ] **Step 1: The runner**

A client component holding `{ phase: "idle" | "researching" | "writing" | "done"; research: ActiveResearch | null; preview: string; error: string | null }`. On click: POST to the research route, consume its SSE with the same event shapes the chat uses (reuse `applyChatEvent`'s research cases by keeping a tiny local reducer, or track the three fields directly — prefer direct, this state is not shared). Capture `runId` from `research-done`, then POST to the write route with it, appending `delta` text into `preview`. On the final `session` event, `router.refresh()`.

Errors surface inline, and the button returns to idle so it can be retried. Disable it while running.

- [ ] **Step 2: The chip in the transcript**

In `chat-session-view.tsx`, when `planUpdate` is set, render a chip beneath the plan block:

```tsx
{planUpdate && (
  <Link
    href={routes.planDocument(session.id)}
    className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-[color-mix(in_oklab,var(--nexus-accent)_10%,transparent)] px-2.5 py-1 text-[12px] text-primary transition-colors hover:bg-[color-mix(in_oklab,var(--nexus-accent)_16%,transparent)]"
  >
    <FileTextIcon className="size-3.5" />
    Plan updated · {planUpdate.reason} · v{planUpdate.version}
  </Link>
)}
```

- [ ] **Step 3: The link from the card**

In `plan-card.tsx`, add an "Open plan document" link to the footer row beside the install command, pointing at `routes.planDocument(sessionId)`. Keep everything else as it is.

- [ ] **Step 4: Gates and commit**

```bash
npm test && npx tsc --noEmit && npm run build
git add src/components/chat
git commit -m "Run the CTO review from the document, and surface plan updates in the chat

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 11: Browser verification

**Files (frontend):** none necessarily; any defect you find is a fix in the component that owns it.

- [ ] **Step 1: Set up**

Backend on 4010 (`PORT=4010 npm run dev`; never touch 4000). Frontend: `API_BASE_URL=http://localhost:4010/api/v1 NEXT_PUBLIC_API_BASE_URL=http://localhost:4010/api/v1 NEXTAUTH_URL=http://localhost:3070 npx next dev -p 3070`. Register a throwaway account through the backend API and sign in. Reuse the session the Phase 4 probe created if it still exists, or build one: three or four substantive turns, then write the plan.

- [ ] **Step 2: Walk it with Playwright, screenshotting each step into the scratchpad under `phase4/`**

1. The plan card in the chat, with its new "Open plan document" link.
2. The document page: outline rail, the document, the toolbar with the version picker.
3. A turn that changes scope, and the "Plan updated" chip that follows it.
4. The version picker open, showing two versions with their reasons.
5. Version 1 rendered, with the "current" link visible and no review section.
6. The review running: the research card ticking through its queries.
7. The review written: the `## CTO review` section in the document with citations.
8. The toolbar showing "Re-review" after a further plan change makes the review stale.
9. The print preview (`page.emulateMedia({ media: "print" })` then a screenshot) — no sidebar, no toolbar, no rail.
10. The document at a phone width, confirming no horizontal scroll.

- [ ] **Step 3: Look at every screenshot**

Judge each against the design language table. Anything that reads as unfinished — a rail that does not track, a toolbar that wraps badly, a version picker showing raw dates, a print view still carrying chrome — is a defect: fix it in the component and re-shoot. The review costs one billed run; do it once.

- [ ] **Step 4: Commit any fixes**

```bash
npm test && npx tsc --noEmit && npm run build
git add -A src
git commit -m "Fix what the document walkthrough turned up

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

(Skip this commit if the walkthrough found nothing — say so in the report.)

---

## Self-review

**Spec coverage (§7.1–7.5 and the Phase 4 row of §12):** one renderer serving the dashboard and the CLI — already true from Phase 1, now also serving a specific version (Task 6); the document page with outline, version picker, copy, download and print — Task 9; grounded plan generation — Task 3; refinement through chat with a classifier, `PlanRevision` history and a `plan-updated` event — Tasks 1, 4, 8, 10; the CTO review as two requests reusing the research pipeline, stored on the session, with a re-review affordance when stale — Tasks 5, 6, 10. The Phase 1 hazard that every existing plan sits at `planVersion` 0 is closed by Task 3's backfill.

**Placeholder scan:** two decisions are delegated with the alternatives named and a required report line — how heading ids reach `Markdown` (Task 9 Step 4, with a stated preference) and whether the review runner keeps its own small state or borrows the chat reducer (Task 10 Step 1, with a stated preference). Task 9 Step 5 requires verifying the sidebar's real `data-slot` values rather than trusting the CSS as written.

**Type consistency:** `RevisionView` is defined in `chat.revisions.ts` and mirrored as `PlanRevisionView` in the frontend's `api.ts`; `Source` continues to come from `chat.plan.markdown.ts` and its frontend mirror; `plan-updated` is added to both `ChatEvent` unions in the same shape; `runResearch`'s new `kind`/`planPrompt` are optional so Phase 3's callers are untouched; `review` is written as `{ markdown, sources, planVersion, createdAt }`, which is the shape `core/db/types.ts` already documents and `getPlanMarkdown` already reads.

**Risks the executor must verify rather than assume:** that the review's two requests each fit their deadline (Task 7 measures it); that `streamAdvisor`'s signature matches how `chat.review.ts` calls it; that the backfill is genuinely idempotent (Task 3 runs it twice); and that `Markdown`'s heading overrides can carry ids without breaking the sanitiser (Task 9).
