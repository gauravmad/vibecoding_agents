# Phase 3: Chat Intelligence Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the advisor three modes the founder controls — Search, Think, Research — backed by Gemini's native grounding and visible reasoning, with a research pipeline that plans queries, runs them in parallel and cites what it found, all rendered in the transcript and persisted so a reload shows the same thing.

**Architecture:** A new `chat.gemini.ts` on `@google/genai` takes over the conversation and emits a richer event stream (thought deltas, answer deltas, sources); `chat.llm.ts` keeps every structured/mechanical call on LangChain, where `withStructuredOutput` earns its place. Modes live on the session and are stamped on each assistant message. Research is two HTTP requests because App Engine caps one at 60s: the first plans and runs grounded queries into a `ResearchRun` row, the second streams the cited synthesis. The SSE union grows by six events, and TypeScript's exhaustive switch in `turns.ts` is the compiler-enforced checklist for the frontend.

**Tech Stack:** Express 5, Kysely, `@google/genai` 2.21, LangChain (structured calls only), zod 4, vitest; Next.js 16, React 19, the vendored `agents/*` primitives (`AgentActivity`, `Citations`, `AgentDisclosure`, `StreamingResponse`), Playwright.

**Spec:** `ai_cto_frontend/docs/specs/2026-09-02-workspace-intelligence-design.md` — sections 6.1 to 6.6, plus the Phase 3 row of §12. Sections 4.2 (message columns) and 4.3 (`ResearchRun`) describe schema that already exists.

## Global Constraints

- Backend repo: `C:\Users\DELL\Desktop\AI CTO\ai_cto_backend`, branch `workspace-intelligence-phase-3` from `master@ac67f19`… (create it; master's head is the Phase 1 merge). Frontend repo: `C:\Users\DELL\Desktop\AI CTO\ai_cto_frontend`, branch `workspace-intelligence-phase-3` from `chat-agents-revamp`. Paths below are relative to whichever repo the task names.
- **No schema migration.** Every column and table this phase writes already exists (`ChatMessage.modes/thinking/sources/research`, `ResearchRun`, `PlanRevision`). If you believe you need a migration, stop and report — you have misread the task.
- **App Engine caps a request at 60s.** `CHAT_TURN_TIMEOUT_MS` is 55s. Anything that might exceed it is split into requests the client chains. Every streaming endpoint uses `SseStream` + `streamDeadline` from `src/core/http/sse.ts` and follows the "pull the first event before writing headers" rule in `chat.controller.ts:122`.
- **Two SDKs, one job each.** `chat.gemini.ts` owns the conversation and grounded calls. `chat.llm.ts` keeps `complete`, `structured`, `embed`. Do not route structured calls through the native SDK; do not route the conversation through LangChain.
- **The event union is the contract.** `ChatEvent` in `ai_cto_backend/src/modules/chat/chat.service.ts:164` and `ai_cto_frontend/src/lib/chat/sse.ts:12` must stay identical, and `applyChatEvent` in `turns.ts:77` is an exhaustive switch — adding a variant breaks the frontend build until every case is handled. That is intended.
- Backend: `npm run typecheck`, `npm run lint`, and `node --env-file=.env node_modules/vitest/vitest.mjs run --project unit` must all be clean before each commit. The integration suite cannot run (no local database) — never claim it did.
- Frontend: `npx tsc --noEmit` and `npm test` clean; `npm run build` before the final commit of the phase.
- `src/lib/chat/api.ts` stays `server-only`; client files import only TYPES from it; the browser never holds the backend token.
- `exactOptionalPropertyTypes` is on in the backend: build objects key by key, never spread `undefined` into Kysely. No `any` in either repo.
- Every owner-facing query keeps `userId` in the WHERE clause.
- Commit messages: imperative summary, blank line, then `Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>`.
- Ports: the backend dev server runs on **4010** (`PORT=4010 npm run dev`). **Never touch port 4000** — a stale user process lives there. Frontend dev servers take 3050+.
- Local timestamps read ~5.5 hours old because the database columns carry no time zone and this machine is not UTC. That is a known local-only artefact — do not "fix" it and do not let it fail an assertion.

## Design language

The workspace is the Nexus port scoped by `.theme-nexus`. New chat chrome follows what is already there:

| Element | Treatment |
| --- | --- |
| Mode chip (off) | `nexus-btn-glass rounded-full h-7 px-2.5 text-[12px] gap-1.5 text-muted-foreground` with a `size-3.5` lucide icon |
| Mode chip (on) | adds `bg-primary/12 text-primary ring-1 ring-primary/30` |
| Mode chip (locked on) | Search while Research is on: the "on" look plus `opacity-70 cursor-default`, `aria-disabled` |
| Thinking block | `AgentActivity` with `status="working"` while thoughts stream, `"complete"` after; header reads "Thinking…" then "Thought for Ns" |
| Research card | `AgentActivity` with `AgentActivitySearch` items, one per planned query; header "Researching…" then "Researched N sources" |
| Sources | `StreamingResponse`'s own `sources` prop — no new component |
| Inline citation | superscript `[n]` linking to the source, rendered by a remark plugin |
| Plan-updated chip | `rounded-full border border-primary/30 bg-[color-mix(in_oklab,var(--nexus-accent)_10%,transparent)] px-2.5 py-1 text-[12px]` with a link to the session |

---

## File structure

**Backend — create**
- `src/modules/chat/chat.gemini.ts` + `chat.gemini.unit.test.ts` — the native model layer.
- `src/modules/chat/chat.research.ts` + `chat.research.unit.test.ts` — the research pipeline (pure orchestration + the run's shape).
- `src/modules/chat/chat.research.repository.ts` — `ResearchRun` SQL.
- `scripts/probe-phase3.ts` — end-to-end probe.

**Backend — modify**
- `src/core/config/index.ts` (+ `.env.example`) — `GEMINI_NATIVE_MODEL`, research knobs.
- `src/modules/chat/chat.repository.ts` — message columns, message patch.
- `src/modules/chat/chat.types.ts` — `MessageRow`, `chatMessage` view, `toChatMessage`.
- `src/modules/chat/chat.schema.ts` — `sendMessageBody`, `researchBody`.
- `src/modules/chat/chat.prompts.ts` — research planner, note, synthesis prompts.
- `src/modules/chat/chat.service.ts` — `sendMessage` on `streamAdvisor`; the `ChatEvent` union; `createSession` title fix; the duplicated audit fix.
- `src/modules/chat/chat.controller.ts`, `chat.routes.ts`, `chat.docs.ts` — the research endpoint.
- `src/modules/chat/chat.llm.ts` — delete `streamReply` once unused.

**Frontend — create**
- `src/components/chat/session/thinking-block.tsx`
- `src/components/chat/session/research-card.tsx`
- `src/components/chat/session/mode-chips.tsx`
- `src/lib/chat/citations.ts` + `.test.ts` — the `[n]` remark plugin and source mapping.

**Frontend — modify**
- `src/lib/chat/sse.ts` — the union.
- `src/lib/chat/turns.ts` (+ `turns.test.ts`) — `Turn` gains thinking/sources/research; new cases.
- `src/lib/chat/use-chat-session.ts` — modes, the research chain, new events.
- `src/lib/chat/api.ts` — `openMessageStream` gains modes + run id; `openResearchStream`.
- `src/app/api/chat/[sessionId]/messages/route.ts`; create `src/app/api/chat/[sessionId]/research/route.ts`.
- `src/components/chat/session/composer.tsx` — `leadingAction`.
- `src/components/chat/session/transcript.tsx` — render the new turn parts.
- `src/components/chat/chat-session-view.tsx` — wire modes and the research card.
- `src/components/chat/markdown.tsx` — the citation plugin.

---

### Task 1: Config knobs for the native model and research

**Files (backend):**
- Modify: `src/core/config/index.ts`, `.env.example`

**Interfaces:**
- Produces: `config.GEMINI_NATIVE_MODEL` (string, defaults to `config.GEMINI_MODEL`'s value), `config.RESEARCH_MAX_QUERIES` (int 1..8, default 6), `config.RESEARCH_QUERY_TIMEOUT_MS` (int, default 20000), `config.RESEARCH_DEADLINE_MS` (int, default 50000).

- [ ] **Step 1: Add the keys**

In `src/core/config/index.ts`, immediately after the `GEMINI_MODEL` line (115-117 area):

```ts
  /**
   * The model id for the NATIVE Gemini API, when it differs from the OpenAI-compatible one.
   *
   * Both endpoints are served by the same family but they have not always accepted the same
   * ids. Defaulting to GEMINI_MODEL keeps one knob for the common case and leaves an escape
   * hatch for the day they diverge — verified against the native API by scripts/probe-gemini.ts.
   */
  GEMINI_NATIVE_MODEL: z.string().optional(),
```

After `CHAT_TURN_TIMEOUT_MS` (line 168 area):

```ts
  /**
   * Research runs one grounded call per planned query, in parallel.
   *
   * The ceiling is a cost control as much as a latency one: each query is a billed grounded
   * generation, and past half a dozen the answers repeat rather than deepen.
   */
  RESEARCH_MAX_QUERIES: z.coerce.number().int().min(1).max(8).default(6),
  /** One slow query must not spend the whole request budget. */
  RESEARCH_QUERY_TIMEOUT_MS: z.coerce.number().int().positive().default(20_000),
  /**
   * The research request's own deadline, below CHAT_TURN_TIMEOUT_MS: this request answers with
   * a run id rather than prose, so it must finish early enough for the client to chain the
   * synthesis call inside the same founder-perceived wait.
   */
  RESEARCH_DEADLINE_MS: z.coerce.number().int().positive().default(50_000),
```

Below the config object, beside `geminiEnabled` (line 198 area):

```ts
/** The id the native SDK is called with. One knob unless the two endpoints diverge. */
export const geminiNativeModel = config.GEMINI_NATIVE_MODEL ?? config.GEMINI_MODEL
```

Add all four keys to `.env.example` with a one-line comment each, under the existing Gemini block.

- [ ] **Step 2: Typecheck and unit tests**

Run: `npm run typecheck && node --env-file=.env node_modules/vitest/vitest.mjs run --project unit`
Expected: clean; 128 tests still pass.

- [ ] **Step 3: Commit**

```bash
git add src/core/config/index.ts .env.example
git commit -m "Add the native-model id and the research budget knobs

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 2: The native Gemini model layer

**Files (backend):**
- Create: `src/modules/chat/chat.gemini.ts`
- Test: `src/modules/chat/chat.gemini.unit.test.ts`

**Interfaces:**
- Consumes: `@google/genai` `GoogleGenAI`, `config.GEMINI_API_KEY`, `geminiNativeModel` (Task 1), `LlmTurn`/`Usage` from `chat.llm.ts`, `Source` from `chat.plan.markdown.ts`, `Modes` from `chat.modes.ts`.
- Produces:
```ts
export type AdvisorEvent =
  | { type: 'thought'; delta: string }
  | { type: 'delta'; delta: string }
  | { type: 'sources'; sources: Source[]; queries: string[] }
  | { type: 'usage'; usage: Usage }

export type GroundedNote = { text: string; sources: Source[]; queries: string[] }

export function collectSources(metadatas: GroundingLike[]): { sources: Source[]; queries: string[] }
export function toContents(turns: LlmTurn[]): { system: string; contents: GeminiContent[] }
export async function* streamAdvisor(input: {
  system: string; turns: LlmTurn[]; modes: Modes; signal?: AbortSignal
}): AsyncGenerator<AdvisorEvent, void, unknown>
export async function groundedNote(input: {
  system?: string; prompt: string; think?: boolean; signal?: AbortSignal
}): Promise<GroundedNote>
export function nativeModelReady(): boolean
```
`GroundingLike` is the structural shape the reducer accepts: `{ webSearchQueries?: string[]; groundingChunks?: { web?: { title?: string; uri?: string } }[] }`.

- [ ] **Step 1: Write the failing test**

```ts
// src/modules/chat/chat.gemini.unit.test.ts
import { describe, expect, it } from 'vitest'
import { collectSources, toContents } from './chat.gemini.js'

/**
 * The two pure pieces of the native layer. The streaming itself is exercised by the probe
 * (scripts/probe-phase3.ts) against the real API — mocking a Google SDK stream proves only that
 * the mock matches our idea of it.
 */

describe('collectSources', () => {
  const meta = (queries: string[], chunks: [string, string][]) => ({
    webSearchQueries: queries,
    groundingChunks: chunks.map(([title, uri]) => ({ web: { title, uri } })),
  })

  it('numbers sources from one in first-seen order', () => {
    const { sources } = collectSources([meta([], [['Supabase pricing', 'https://vertexaisearch.example/a']])])
    expect(sources).toEqual([
      { n: 1, title: 'Supabase pricing', url: 'https://vertexaisearch.example/a', domain: 'vertexaisearch.example' },
    ])
  })

  it('deduplicates by url across chunks and keeps the first title', () => {
    const { sources } = collectSources([
      meta([], [['A', 'https://x.example/1'], ['B', 'https://y.example/2']]),
      meta([], [['A again', 'https://x.example/1'], ['C', 'https://z.example/3']]),
    ])
    expect(sources.map(s => [s.n, s.title])).toEqual([[1, 'A'], [2, 'B'], [3, 'C']])
  })

  it('unions the queries without repeating them', () => {
    const { queries } = collectSources([meta(['supabase pricing'], []), meta(['supabase pricing', 'supabase free tier'], [])])
    expect(queries).toEqual(['supabase pricing', 'supabase free tier'])
  })

  it('falls back to the host when a title is missing, and skips a chunk with no uri', () => {
    const { sources } = collectSources([
      { groundingChunks: [{ web: { uri: 'https://only-host.example/p' } }, { web: { title: 'no uri' } }, {}] },
    ])
    expect(sources).toEqual([
      { n: 1, title: 'only-host.example', url: 'https://only-host.example/p', domain: 'only-host.example' },
    ])
  })

  it('survives an unparseable url by using the raw string as the domain', () => {
    const { sources } = collectSources([{ groundingChunks: [{ web: { title: 'T', uri: 'not a url' } }] }])
    expect(sources).toEqual([{ n: 1, title: 'T', url: 'not a url', domain: 'not a url' }])
  })

  it('returns empty arrays for no metadata', () => {
    expect(collectSources([])).toEqual({ sources: [], queries: [] })
  })
})

describe('toContents', () => {
  it('lifts system turns into one instruction and maps the rest to roles', () => {
    const { system, contents } = toContents([
      { role: 'system', content: 'You are the advisor.' },
      { role: 'system', content: 'Already established: X.' },
      { role: 'user', content: 'Hello' },
      { role: 'assistant', content: 'Hi' },
      { role: 'user', content: 'Go on' },
    ])
    expect(system).toBe('You are the advisor.\n\nAlready established: X.')
    expect(contents).toEqual([
      { role: 'user', parts: [{ text: 'Hello' }] },
      { role: 'model', parts: [{ text: 'Hi' }] },
      { role: 'user', parts: [{ text: 'Go on' }] },
    ])
  })

  it('drops empty turns rather than sending blank parts', () => {
    const { contents } = toContents([{ role: 'user', content: '  ' }, { role: 'user', content: 'real' }])
    expect(contents).toEqual([{ role: 'user', parts: [{ text: 'real' }] }])
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `node --env-file=.env node_modules/vitest/vitest.mjs run --project unit src/modules/chat/chat.gemini.unit.test.ts`
Expected: FAIL — cannot find module `./chat.gemini.js`.

- [ ] **Step 3: Implement**

```ts
// src/modules/chat/chat.gemini.ts
import { GoogleGenAI } from '@google/genai'

import { config, geminiEnabled, geminiNativeModel } from '../../core/config/index.js'
import { logger } from '../../core/logging/index.js'
import { UpstreamError } from '../../core/errors/index.js'
import type { LlmTurn, Usage } from './chat.llm.js'
import type { Modes } from './chat.modes.js'
import type { Source } from './chat.plan.markdown.js'

/**
 * The conversation, on Gemini's NATIVE API.
 *
 * `chat.llm.ts` stays where it is and keeps every structured call: `withStructuredOutput` is
 * genuinely better than parsing JSON out of prose, and nothing here replaces it. What the
 * OpenAI-compatible endpoint cannot do is the two things this phase is about — stream the
 * model's own reasoning, and ground an answer in Google Search with the sources attached. Both
 * are native-only, so the conversation moves and the machinery stays.
 *
 * Measured behaviour this file relies on (scripts/probe-gemini.ts, 2026-09-03): thought parts
 * arrive BEFORE any answer text and never interleave with it; `groundingMetadata` arrives once,
 * on the final chunk, rather than accumulating; source uris are Google redirect links, so they
 * are opaque identifiers rather than pretty URLs.
 */

export type AdvisorEvent =
  | { type: 'thought'; delta: string }
  | { type: 'delta'; delta: string }
  | { type: 'sources'; sources: Source[]; queries: string[] }
  | { type: 'usage'; usage: Usage }

export type GroundedNote = { text: string; sources: Source[]; queries: string[] }

/** The shape the reducer reads. Structural, so a shifting SDK type cannot break the tests. */
export type GroundingLike = {
  webSearchQueries?: string[]
  groundingChunks?: { web?: { title?: string; uri?: string } }[]
}

type GeminiContent = { role: 'user' | 'model'; parts: { text: string }[] }

let client: GoogleGenAI | null = null

export const nativeModelReady = (): boolean => geminiEnabled

function ai(): GoogleGenAI {
  if (!geminiEnabled || !config.GEMINI_API_KEY) {
    throw new UpstreamError('The chat model is not configured on this server')
  }
  client ??= new GoogleGenAI({ apiKey: config.GEMINI_API_KEY })
  return client
}

/**
 * Fold every chunk's grounding metadata into one numbered source list.
 *
 * Deduplicated by url and renumbered from one, because the citation markers in the answer are
 * only meaningful against a list the reader can count down. The measured behaviour is that
 * metadata arrives once, but this is written to survive it arriving repeatedly — the cost of
 * being wrong the other way is a Sources footer with the same page listed three times.
 */
export function collectSources(metadatas: GroundingLike[]): { sources: Source[]; queries: string[] } {
  const byUrl = new Map<string, Source>()
  const queries: string[] = []

  for (const meta of metadatas) {
    for (const query of meta.webSearchQueries ?? []) {
      if (!queries.includes(query)) queries.push(query)
    }
    for (const chunk of meta.groundingChunks ?? []) {
      const url = chunk.web?.uri
      if (!url || byUrl.has(url)) continue
      byUrl.set(url, {
        n: byUrl.size + 1,
        title: chunk.web?.title ?? domainOf(url),
        url,
        domain: domainOf(url),
      })
    }
  }

  return { sources: [...byUrl.values()], queries }
}

function domainOf(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    // A redirect link that does not parse is still an identifier; showing it beats showing "".
    return url
  }
}

/**
 * Our flat turn list → Gemini's shape.
 *
 * System turns are lifted into a single `systemInstruction` because the native API has no system
 * role in `contents`; the layered prompt (persona, established facts, memory background) is
 * assembled by the caller and joined here in order.
 */
export function toContents(turns: LlmTurn[]): { system: string; contents: GeminiContent[] } {
  const system: string[] = []
  const contents: GeminiContent[] = []

  for (const turn of turns) {
    const text = turn.content.trim()
    if (text.length === 0) continue
    if (turn.role === 'system') system.push(text)
    else contents.push({ role: turn.role === 'assistant' ? 'model' : 'user', parts: [{ text }] })
  }

  return { system: system.join('\n\n'), contents }
}

/** Think on spends real reasoning tokens; think off still reasons, just briefly. */
const thinkingFor = (think: boolean) =>
  think ? { includeThoughts: true, thinkingLevel: 'HIGH' as const } : { thinkingLevel: 'LOW' as const }

/**
 * Stream a reply, with the founder's modes applied.
 *
 * Yields thoughts and answer text as they arrive and one `sources` event at the end when
 * grounding was used. Usage is yielded rather than handed to a callback — unlike the LangChain
 * version, everything here is an event, so the caller has one loop instead of a loop plus a
 * closure.
 */
export async function* streamAdvisor(input: {
  system: string
  turns: LlmTurn[]
  modes: Modes
  signal?: AbortSignal
}): AsyncGenerator<AdvisorEvent, void, unknown> {
  const { contents } = toContents(input.turns)
  const grounding: GroundingLike[] = []

  let stream
  try {
    stream = await ai().models.generateContentStream({
      model: geminiNativeModel,
      contents,
      config: {
        ...(input.system ? { systemInstruction: input.system } : {}),
        ...(input.modes.search ? { tools: [{ googleSearch: {} }] } : {}),
        thinkingConfig: thinkingFor(input.modes.think),
        temperature: 0.7,
        ...(input.signal ? { abortSignal: input.signal } : {}),
      },
    })
  } catch (err) {
    throw upstream(err, 'Could not reach the chat model')
  }

  try {
    for await (const chunk of stream) {
      const candidate = chunk.candidates?.[0]
      for (const part of candidate?.content?.parts ?? []) {
        const text = part.text ?? ''
        if (text.length === 0) continue
        yield part.thought ? { type: 'thought', delta: text } : { type: 'delta', delta: text }
      }
      if (candidate?.groundingMetadata) grounding.push(candidate.groundingMetadata as GroundingLike)

      const usage = chunk.usageMetadata
      if (usage) {
        yield {
          type: 'usage',
          usage: {
            promptTokens: usage.promptTokenCount ?? null,
            // Thoughts are billed as output; counting them keeps the cost honest.
            completionTokens: (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0) || null,
          },
        }
      }
    }
  } catch (err) {
    // The caller has already sent part of the reply, so it decides what to do; this only has to
    // be an error it can recognise.
    throw upstream(err, 'The chat model stopped responding mid-reply')
  }

  if (grounding.length > 0) {
    const { sources, queries } = collectSources(grounding)
    if (sources.length > 0 || queries.length > 0) yield { type: 'sources', sources, queries }
  }
}

/**
 * One grounded, non-streamed call.
 *
 * The unit of the research pipeline: a question in, prose and its sources out. Never throws for
 * an empty answer — a query that found nothing is a result, and the run reports it as such.
 */
export async function groundedNote(input: {
  system?: string
  prompt: string
  think?: boolean
  signal?: AbortSignal
}): Promise<GroundedNote> {
  let response
  try {
    response = await ai().models.generateContent({
      model: geminiNativeModel,
      contents: [{ role: 'user' as const, parts: [{ text: input.prompt }] }],
      config: {
        ...(input.system ? { systemInstruction: input.system } : {}),
        tools: [{ googleSearch: {} }],
        thinkingConfig: thinkingFor(input.think === true),
        temperature: 0.4,
        ...(input.signal ? { abortSignal: input.signal } : {}),
      },
    })
  } catch (err) {
    throw upstream(err, 'Could not reach the research model')
  }

  const candidate = response.candidates?.[0]
  const text = (candidate?.content?.parts ?? [])
    .filter(part => !part.thought)
    .map(part => part.text ?? '')
    .join('')
    .trim()
  const meta = candidate?.groundingMetadata as GroundingLike | undefined
  const { sources, queries } = collectSources(meta ? [meta] : [])
  return { text, sources, queries }
}

function upstream(err: unknown, message: string): UpstreamError {
  logger.error({ err }, message)
  const detail = err instanceof Error ? err.message : 'unknown error'
  return new UpstreamError(`${message}: ${detail}`)
}
```

Two things to verify against the installed SDK rather than assume — read `node_modules/@google/genai/dist/**/*.d.ts` (or the package's types entry): (a) whether `generateContentStream`'s `config` accepts `abortSignal`, and (b) the exact usage field names (`usageMetadata.promptTokenCount` / `candidatesTokenCount` / `thoughtsTokenCount`). If a field name differs, use the real one and say so in your report. If `abortSignal` is not supported on `config`, drop those two spreads and note it — the caller's generator `return()` still stops consumption.

- [ ] **Step 4: Run the test**

Run: `node --env-file=.env node_modules/vitest/vitest.mjs run --project unit src/modules/chat/chat.gemini.unit.test.ts`
Expected: 8 passed.

- [ ] **Step 5: Typecheck, lint, full unit suite**

Run: `npm run typecheck && npm run lint && node --env-file=.env node_modules/vitest/vitest.mjs run --project unit`
Expected: all clean.

- [ ] **Step 6: Commit**

```bash
git add src/modules/chat/chat.gemini.ts src/modules/chat/chat.gemini.unit.test.ts
git commit -m "Add the native Gemini layer: streamed thoughts and grounded sources

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 3: Widen the message read and write path

**Files (backend):**
- Modify: `src/modules/chat/chat.repository.ts` (`insertMessage`, `listMessages`, add `updateMessage`), `src/modules/chat/chat.types.ts` (`MessageRow`, `MESSAGE_COLUMNS`, `chatMessage`, `toChatMessage`)
- Test: `src/modules/chat/chat.types.unit.test.ts` (extend)

**Interfaces:**
- Consumes: the DB columns `ChatMessage.modes/thinking/sources/research`, which already exist.
- Produces: `MESSAGE_COLUMNS` const; `MessageRow` gains `modes: unknown`, `thinking: string | null`, `sources: unknown`, `research: unknown`; `chatMessage` view gains `modes: Modes | null`, `thinking: string | null`, `sources: Source[] | null`, `research: ResearchSummary | null`; `repo.updateMessage(id, patch)`; `NewMessage` accepts the four fields.
- `ResearchSummary` is defined here and reused by the service and the frontend:
```ts
export type ResearchSummary = {
  runId: string
  goal: string
  queries: { q: string; why: string; status: 'done' | 'failed'; sourceCount: number }[]
}
```

- [ ] **Step 1: Write the failing test**

Append to `src/modules/chat/chat.types.unit.test.ts`:

```ts
import { toChatMessage } from './chat.types.js'
import type { MessageRow } from './chat.types.js'

const messageRow: MessageRow = {
  id: '7d0c2a1e-2c3b-4a5d-9e8f-0123456789ab',
  role: 'ASSISTANT',
  content: 'Here is the answer [1].',
  seq: 4,
  createdAt: new Date('2026-09-03T10:00:00Z'),
  modes: { search: true, think: true, research: false },
  thinking: 'First I checked the pricing…',
  sources: [{ n: 1, title: 'Supabase pricing', url: 'https://s.example/p', domain: 's.example' }],
  research: null,
}

describe('toChatMessage', () => {
  it('exposes the intelligence fields on an assistant message', () => {
    const view = toChatMessage(messageRow)
    expect(view.modes).toEqual({ search: true, think: true, research: false })
    expect(view.thinking).toBe('First I checked the pricing…')
    expect(view.sources).toEqual([
      { n: 1, title: 'Supabase pricing', url: 'https://s.example/p', domain: 's.example' },
    ])
    expect(view.research).toBeNull()
  })

  it('renders a pre-feature row as all nulls rather than undefined', () => {
    const view = toChatMessage({ ...messageRow, modes: null, thinking: null, sources: null, research: null })
    expect(view.modes).toBeNull()
    expect(view.thinking).toBeNull()
    expect(view.sources).toBeNull()
    expect(view.research).toBeNull()
  })

  it('drops a sources value that is not an array', () => {
    expect(toChatMessage({ ...messageRow, sources: { nope: true } }).sources).toBeNull()
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `node --env-file=.env node_modules/vitest/vitest.mjs run --project unit src/modules/chat/chat.types.unit.test.ts`
Expected: FAIL — `modes` is not a property of the message view.

- [ ] **Step 3: Implement in `chat.types.ts`**

Add the imports `import type { Modes } from './chat.modes.js'` and `import type { Source } from './chat.plan.markdown.js'` (both type-only), then:

```ts
/**
 * What produced an assistant reply, and what it produced alongside the text.
 *
 * Persisted rather than derived: a founder reloading the page must see the same reasoning block
 * and the same sources they saw while it streamed. Everything is nullable because every message
 * written before this phase has none of it, and because a turn with no modes on has no sources.
 */
export type ResearchSummary = {
  runId: string
  goal: string
  queries: { q: string; why: string; status: 'done' | 'failed'; sourceCount: number }[]
}
```

Extend the `chatMessage` registration (line 48) with:

```ts
    /** The modes that produced this reply. Null on user rows and on anything written earlier. */
    modes: z.object({ search: z.boolean(), think: z.boolean(), research: z.boolean() }).nullable(),
    /** The model's own reasoning, as it streamed. */
    thinking: z.string().nullable(),
    sources: z
      .array(z.object({ n: z.int(), title: z.string(), url: z.string(), domain: z.string() }))
      .nullable(),
    research: z
      .object({
        runId: z.uuid(),
        goal: z.string(),
        queries: z.array(
          z.object({
            q: z.string(),
            why: z.string(),
            status: z.enum(['done', 'failed']),
            sourceCount: z.int(),
          })
        ),
      })
      .nullable(),
```

Add beside `SESSION_COLUMNS`:

```ts
/** The columns that make up a message view. Selected explicitly, everywhere. */
export const MESSAGE_COLUMNS = [
  'id',
  'role',
  'content',
  'seq',
  'createdAt',
  'modes',
  'thinking',
  'sources',
  'research',
] as const
```

Extend `MessageRow` with `modes: unknown`, `thinking: string | null`, `sources: unknown`, `research: unknown`, and rewrite `toChatMessage`:

```ts
/** jsonb comes back as whatever was stored; narrow each field once, here. */
function arrayOf<T>(value: unknown): T[] | null {
  return Array.isArray(value) ? (value as T[]) : null
}

function objectOf<T>(value: unknown): T | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as T) : null
}

export function toChatMessage(row: MessageRow): ChatMessageView {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: new Date(row.createdAt).toISOString(),
    modes: objectOf<Modes>(row.modes),
    thinking: row.thinking,
    sources: arrayOf<Source>(row.sources),
    research: objectOf<ResearchSummary>(row.research),
  }
}
```

- [ ] **Step 4: Implement in `chat.repository.ts`**

Import `MESSAGE_COLUMNS` alongside `SESSION_COLUMNS`. Extend `NewMessage`:

```ts
export type NewMessage = {
  sessionId: string
  role: ChatRole
  content: string
  promptTokens?: number | null
  completionTokens?: number | null
  modes?: unknown
  thinking?: string | null
  sources?: unknown
  research?: unknown
}
```

Change `insertMessage`'s `.returning([...])` to `.returning(MESSAGE_COLUMNS)`, and `listMessages`'s `.select([...])` to `.select(MESSAGE_COLUMNS)`. Add:

```ts
export type MessagePatch = {
  content?: string
  thinking?: string | null
  sources?: unknown
  research?: unknown
  modes?: unknown
  promptTokens?: number | null
  completionTokens?: number | null
}

/**
 * Amend a message after the fact.
 *
 * A streamed reply is persisted once the stream ends, so this exists for the second request in a
 * chained turn: research runs first and the reply that cites it is written afterwards, and the
 * run summary belongs on the message the founder is looking at.
 */
export function updateMessage(id: string, patch: MessagePatch, ex: Executor = db) {
  return ex
    .updateTable('ChatMessage')
    .set(patch as Record<string, never>)
    .where('id', '=', id)
    .returning(MESSAGE_COLUMNS)
    .executeTakeFirst()
}
```

- [ ] **Step 5: Run the tests, typecheck, lint**

Run: `npm run typecheck && npm run lint && node --env-file=.env node_modules/vitest/vitest.mjs run --project unit`
Expected: all clean; the three new type tests pass. `chat.memory.service.ts` consumes `MessageRow` — confirm it still compiles (it reads `seq`/`content`/`role` only).

- [ ] **Step 6: Commit**

```bash
git add src/modules/chat/chat.types.ts src/modules/chat/chat.repository.ts src/modules/chat/chat.types.unit.test.ts
git commit -m "Carry modes, thinking, sources and research on a message

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 4: Research prompts

**Files (backend):**
- Modify: `src/modules/chat/chat.prompts.ts`

**Interfaces:**
- Produces: `RESEARCH_PLAN_PROMPT`, `RESEARCH_NOTE_PROMPT`, `RESEARCH_SYNTHESIS_PROMPT` (all `string`), and `researchContext(brief: unknown, recent: string): string`.

- [ ] **Step 1: Add the prompts**

Insert after `READINESS_PROMPT` (around line 232), before `PLAN_PROMPT`:

```ts
/**
 * Turn a founder's question into the handful of searches a CTO would actually run.
 *
 * The `why` is not decoration. It is shown to the founder while the searches run, and it is what
 * stops the planner emitting six rephrasings of the same question — a reason that reads the same
 * twice is a query that should not have been planned twice.
 */
export const RESEARCH_PLAN_PROMPT = `
You are planning web research for an advisory conversation with a founder.

Given the question and what is already known about their business, write the SEARCHES that would
answer it properly. Between three and six of them.

Each query must:
- be a search engine query, not a question to a person
- pursue a DIFFERENT angle: market size, competitors, pricing norms, regulation, technical
  constraints, what comparable products charge, what typically goes wrong
- be specific about place and time when that changes the answer (a market question about India is
  a different search from the same question about the US)

Also write a one-line GOAL: what the founder will be able to decide once these are answered.

Do not answer anything. Do not speculate. Plan the searches only.
`.trim()

/** One search, answered. Deliberately narrow: the synthesis is a separate call. */
export const RESEARCH_NOTE_PROMPT = `
Answer this single research question from current sources, in at most 120 words.

Report what you found, with numbers and dates where they exist. If the sources disagree, say so.
If you cannot find a real answer, say plainly that you could not — an honest gap is worth more to
the founder than a confident guess.

Do not add advice. Do not pad. Facts only.
`.trim()

/**
 * Write the answer from the notes.
 *
 * The citation rule is what makes the sources footer meaningful: an unnumbered claim reads as
 * the advisor's opinion, and the whole point of a research turn is that it is not.
 */
export const RESEARCH_SYNTHESIS_PROMPT = `
You have just researched the founder's question. The notes below are what the searches found,
each numbered with the sources behind it.

Answer the founder using those notes:
- cite with [n] immediately after any claim that came from a note
- lead with the answer, then what it means for THEIR decision
- name what the research did not settle, if anything material is missing
- keep your own judgement clearly separate from what the sources said

Everything in your persona and conversation rules still applies. You are still their CTO, not a
search results page.
`.trim()

/** What the planner and the synthesiser need to know about the business, compactly. */
export function researchContext(brief: unknown, recent: string): string {
  const known =
    brief && typeof brief === 'object' && !Array.isArray(brief)
      ? `What is already established about this business:\n${JSON.stringify(brief, null, 2)}`
      : 'Nothing has been established about this business yet.'
  return `${known}\n\nThe last few turns of the conversation:\n${recent}`.trim()
}
```

- [ ] **Step 2: Typecheck, lint, unit tests**

Run: `npm run typecheck && npm run lint && node --env-file=.env node_modules/vitest/vitest.mjs run --project unit`
Expected: clean.

- [ ] **Step 3: Commit**

```bash
git add src/modules/chat/chat.prompts.ts
git commit -m "Add the research planner, note and synthesis prompts

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 5: The research pipeline

**Files (backend):**
- Create: `src/modules/chat/chat.research.repository.ts`, `src/modules/chat/chat.research.ts`, `src/modules/chat/chat.research.unit.test.ts`

**Interfaces:**
- Consumes: `groundedNote` (Task 2), `structured` from `chat.llm.ts`, the research prompts (Task 4), `ResearchSummary` (Task 3), `config.RESEARCH_*` (Task 1), the `ResearchRun` table.
- Produces:
```ts
// chat.research.repository.ts
export type NewRun = { sessionId: string; userId: string; kind: ResearchKind; query: string; goal: string | null }
export function insertRun(values: NewRun, ex?): Promise<RunRow>
export function completeRun(id: string, patch: { queries: unknown; notes: unknown; sources: unknown; status: ResearchStatus; error?: string | null }, ex?): Promise<void>
export function findRun(id: string, sessionId: string, ex?): Promise<RunRow | undefined>
export type RunRow = { id, sessionId, userId, kind, query, goal, queries, notes, sources, status, error, createdAt, completedAt }

// chat.research.ts
export type PlannedQuery = { q: string; why: string }
export type ResearchNote = { q: string; why: string; text: string; sources: Source[]; status: 'done' | 'failed' }
export type ResearchEvent =
  | { type: 'research-plan'; runId: string; goal: string; queries: PlannedQuery[] }
  | { type: 'research-step'; runId: string; index: number; status: 'done' | 'failed'; sourceCount: number }
  | { type: 'research-done'; runId: string; sources: Source[] }
  | { type: 'error'; message: string }
export const researchPlanSchema: z.ZodType<{ goal: string; queries: PlannedQuery[] }>
export function renumberNotes(notes: ResearchNote[]): { notes: ResearchNote[]; sources: Source[] }
export function notesForPrompt(goal: string, notes: ResearchNote[]): string
export function summaryOf(runId: string, goal: string, notes: ResearchNote[]): ResearchSummary
export async function* runResearch(input: { userId, sessionId, question, brief, recent, signal? }): AsyncGenerator<ResearchEvent>
```

- [ ] **Step 1: Write the failing test**

```ts
// src/modules/chat/chat.research.unit.test.ts
import { describe, expect, it } from 'vitest'
import { notesForPrompt, renumberNotes, researchPlanSchema, summaryOf } from './chat.research.js'
import type { ResearchNote } from './chat.research.js'

const note = (q: string, text: string, urls: string[], status: 'done' | 'failed' = 'done'): ResearchNote => ({
  q,
  why: `because ${q}`,
  text,
  status,
  sources: urls.map((url, i) => ({ n: i + 1, title: `T ${url}`, url, domain: 'example.com' })),
})

describe('renumberNotes', () => {
  it('renumbers across notes so every citation is unique', () => {
    const { notes, sources } = renumberNotes([
      note('a', 'Alpha', ['https://a.example']),
      note('b', 'Beta', ['https://b.example', 'https://c.example']),
    ])
    expect(sources.map(s => s.n)).toEqual([1, 2, 3])
    expect(notes[0]!.sources.map(s => s.n)).toEqual([1])
    expect(notes[1]!.sources.map(s => s.n)).toEqual([2, 3])
  })

  it('shares one number between notes citing the same url', () => {
    const { notes, sources } = renumberNotes([
      note('a', 'Alpha', ['https://same.example']),
      note('b', 'Beta', ['https://same.example', 'https://other.example']),
    ])
    expect(sources).toHaveLength(2)
    expect(notes[0]!.sources[0]!.n).toBe(1)
    expect(notes[1]!.sources.map(s => s.n)).toEqual([1, 2])
  })

  it('keeps a failed note but contributes none of its sources', () => {
    const { notes, sources } = renumberNotes([note('a', '', [], 'failed'), note('b', 'Beta', ['https://b.example'])])
    expect(notes).toHaveLength(2)
    expect(sources.map(s => s.url)).toEqual(['https://b.example'])
  })
})

describe('notesForPrompt', () => {
  it('renders the goal, each question and its numbered sources', () => {
    const { notes } = renumberNotes([note('pricing in India', 'Between 200 and 400 a month.', ['https://p.example'])])
    const text = notesForPrompt('decide the price', notes)
    expect(text).toContain('GOAL: decide the price')
    expect(text).toContain('pricing in India')
    expect(text).toContain('Between 200 and 400 a month.')
    expect(text).toContain('[1]')
    expect(text).toContain('https://p.example')
  })

  it('marks a failed query so the model does not invent an answer for it', () => {
    const text = notesForPrompt('g', renumberNotes([note('x', '', [], 'failed')]).notes)
    expect(text).toMatch(/no answer|could not/i)
  })
})

describe('summaryOf', () => {
  it('records each query, its outcome and how many sources it found', () => {
    const { notes } = renumberNotes([
      note('a', 'Alpha', ['https://a.example', 'https://b.example']),
      note('b', '', [], 'failed'),
    ])
    expect(summaryOf('run-1', 'the goal', notes)).toEqual({
      runId: 'run-1',
      goal: 'the goal',
      queries: [
        { q: 'a', why: 'because a', status: 'done', sourceCount: 2 },
        { q: 'b', why: 'because b', status: 'failed', sourceCount: 0 },
      ],
    })
  })
})

describe('researchPlanSchema', () => {
  it('accepts a well-formed plan', () => {
    expect(
      researchPlanSchema.parse({ goal: 'decide', queries: [{ q: 'a', why: 'b' }, { q: 'c', why: 'd' }, { q: 'e', why: 'f' }] })
    ).toBeTruthy()
  })

  it('rejects a plan with no queries', () => {
    expect(() => researchPlanSchema.parse({ goal: 'decide', queries: [] })).toThrow()
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `node --env-file=.env node_modules/vitest/vitest.mjs run --project unit src/modules/chat/chat.research.unit.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the repository**

```ts
// src/modules/chat/chat.research.repository.ts
import { db } from '../../core/db/index.js'
import type { Executor } from '../../core/db/index.js'
import type { ResearchKind, ResearchStatus } from '../../core/db/enums.js'

/** The ONLY place research SQL lives. Runs are scoped to their session at read time. */

const RUN_COLUMNS = [
  'id',
  'sessionId',
  'userId',
  'kind',
  'query',
  'goal',
  'queries',
  'notes',
  'sources',
  'status',
  'error',
  'createdAt',
  'completedAt',
] as const

export type RunRow = {
  id: string
  sessionId: string
  userId: string
  kind: ResearchKind
  query: string
  goal: string | null
  queries: unknown
  notes: unknown
  sources: unknown
  status: ResearchStatus
  error: string | null
  createdAt: Date
  completedAt: Date | null
}

export type NewRun = {
  sessionId: string
  userId: string
  kind: ResearchKind
  query: string
  goal: string | null
}

/**
 * Open a run.
 *
 * The row is written BEFORE the searches, with empty arrays, so a run that dies mid-flight is
 * still visible as a RUNNING row rather than vanishing — which is the difference between "the
 * research failed" and "the research never happened".
 */
export function insertRun(values: NewRun, ex: Executor = db) {
  return ex
    .insertInto('ResearchRun')
    .values({ ...values, queries: JSON.stringify([]), notes: JSON.stringify([]), sources: JSON.stringify([]) })
    .returning(RUN_COLUMNS)
    .executeTakeFirstOrThrow()
}

export async function completeRun(
  id: string,
  patch: { queries: unknown; notes: unknown; sources: unknown; status: ResearchStatus; error?: string | null },
  ex: Executor = db
): Promise<void> {
  await ex
    .updateTable('ResearchRun')
    .set({
      queries: JSON.stringify(patch.queries),
      notes: JSON.stringify(patch.notes),
      sources: JSON.stringify(patch.sources),
      status: patch.status,
      completedAt: new Date(),
      ...(patch.error !== undefined ? { error: patch.error } : {}),
    })
    .where('id', '=', id)
    .execute()
}

/**
 * Scoped by session, not by user.
 *
 * The caller has already proved it owns the session; scoping here to the session is what stops a
 * run id from one conversation being cited in another.
 */
export function findRun(id: string, sessionId: string, ex: Executor = db) {
  return ex
    .selectFrom('ResearchRun')
    .select(RUN_COLUMNS)
    .where('id', '=', id)
    .where('sessionId', '=', sessionId)
    .executeTakeFirst()
}
```

Check how the codebase passes jsonb elsewhere before committing to `JSON.stringify` — `chat.service.ts` writes `brief` through `repo.updateSession({ brief: plan })` with no stringify, so Kysely/pg may already serialise objects for a `jsonb` column. Use whichever the existing code does, consistently, and say which in your report.

- [ ] **Step 4: Write the pipeline**

```ts
// src/modules/chat/chat.research.ts
import { z } from 'zod'

import { config } from '../../core/config/index.js'
import { logger } from '../../core/logging/index.js'
import { groundedNote } from './chat.gemini.js'
import { structured } from './chat.llm.js'
import { RESEARCH_NOTE_PROMPT, RESEARCH_PLAN_PROMPT, researchContext } from './chat.prompts.js'
import * as runs from './chat.research.repository.js'
import type { ResearchSummary } from './chat.types.js'
import type { Source } from './chat.plan.markdown.js'

/**
 * Research, as a pipeline the founder can watch.
 *
 * Plan the searches, run them in parallel, then hand the notes to a second request that writes
 * the answer. Two requests because one cannot fit: App Engine kills a request at 60 seconds and
 * six grounded calls plus a synthesis will not finish inside that. Splitting it also makes the
 * waiting legible — the founder sees the plan, then each search landing, instead of a spinner.
 *
 * A failed query is recorded, not fatal. Research that answers four of six questions is still
 * research; only a run where everything failed has nothing to say.
 */

export type PlannedQuery = { q: string; why: string }

export type ResearchNote = {
  q: string
  why: string
  text: string
  sources: Source[]
  status: 'done' | 'failed'
}

export type ResearchEvent =
  | { type: 'research-plan'; runId: string; goal: string; queries: PlannedQuery[] }
  | { type: 'research-step'; runId: string; index: number; status: 'done' | 'failed'; sourceCount: number }
  | { type: 'research-done'; runId: string; sources: Source[] }
  | { type: 'error'; message: string }

export const researchPlanSchema = z.object({
  goal: z.string().min(1),
  queries: z
    .array(z.object({ q: z.string().min(1), why: z.string().min(1) }))
    .min(1)
    .max(8),
})

/**
 * One numbering across the whole run.
 *
 * Each grounded call numbers its own sources from one, so without this three notes all cite [1]
 * at three different pages. Deduplicated by url so a page found twice is cited once.
 */
export function renumberNotes(notes: ResearchNote[]): { notes: ResearchNote[]; sources: Source[] } {
  const byUrl = new Map<string, Source>()

  const renumbered = notes.map(note => ({
    ...note,
    sources: note.sources.map(source => {
      const existing = byUrl.get(source.url)
      if (existing) return existing
      const next: Source = { ...source, n: byUrl.size + 1 }
      byUrl.set(source.url, next)
      return next
    }),
  }))

  return { notes: renumbered, sources: [...byUrl.values()] }
}

/** The notes as the synthesis call reads them. */
export function notesForPrompt(goal: string, notes: ResearchNote[]): string {
  const blocks = notes.map((note, i) => {
    if (note.status === 'failed' || note.text.length === 0) {
      return `${i + 1}. ${note.q}\n   No answer — this search could not be completed. Do not invent one.`
    }
    const cites = note.sources.map(s => `[${s.n}] ${s.title} — ${s.url}`).join('\n      ')
    return `${i + 1}. ${note.q}\n   ${note.text}\n   ${cites ? `sources:\n      ${cites}` : 'sources: none'}`
  })
  return `GOAL: ${goal}\n\n${blocks.join('\n\n')}`
}

/** What is stored on the assistant message, so a reload can redraw the research card. */
export function summaryOf(runId: string, goal: string, notes: ResearchNote[]): ResearchSummary {
  return {
    runId,
    goal,
    queries: notes.map(note => ({
      q: note.q,
      why: note.why,
      status: note.status,
      sourceCount: note.sources.length,
    })),
  }
}

/** A grounded call that resolves to a failed note rather than rejecting the whole run. */
async function runQuery(query: PlannedQuery, signal?: AbortSignal): Promise<ResearchNote> {
  const timeout = AbortSignal.timeout(config.RESEARCH_QUERY_TIMEOUT_MS)
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
  try {
    const note = await groundedNote({ system: RESEARCH_NOTE_PROMPT, prompt: query.q, signal: combined })
    return { ...query, text: note.text, sources: note.sources, status: note.text.length > 0 ? 'done' : 'failed' }
  } catch (err) {
    logger.warn({ err, q: query.q }, 'research: query failed')
    return { ...query, text: '', sources: [], status: 'failed' }
  }
}

export async function* runResearch(input: {
  userId: string
  sessionId: string
  question: string
  brief: unknown
  recent: string
  signal?: AbortSignal
}): AsyncGenerator<ResearchEvent, void, unknown> {
  const plan = await structured(
    researchPlanSchema,
    [
      { role: 'system', content: RESEARCH_PLAN_PROMPT },
      { role: 'user', content: `${researchContext(input.brief, input.recent)}\n\nThe question:\n${input.question}` },
    ],
    'research_plan'
  )

  if (!plan || plan.queries.length === 0) {
    yield { type: 'error', message: 'Could not plan the research for that question. Try sending it without Research on.' }
    return
  }

  const queries = plan.queries.slice(0, config.RESEARCH_MAX_QUERIES)
  const run = await runs.insertRun({
    sessionId: input.sessionId,
    userId: input.userId,
    kind: 'TURN',
    query: input.question,
    goal: plan.goal,
  })

  yield { type: 'research-plan', runId: run.id, goal: plan.goal, queries }

  /*
   * Parallel, not sequential.
   *
   * Six searches at twenty seconds each is two minutes serially and about twenty in parallel —
   * the difference between fitting in the request budget and not. `allSettled` is belt and
   * braces: runQuery already resolves on failure.
   */
  const settled = await Promise.allSettled(queries.map(query => runQuery(query, input.signal)))
  const notes: ResearchNote[] = settled.map((result, i) =>
    result.status === 'fulfilled'
      ? result.value
      : { ...queries[i]!, text: '', sources: [], status: 'failed' as const }
  )

  for (const [index, note] of notes.entries()) {
    yield { type: 'research-step', runId: run.id, index, status: note.status, sourceCount: note.sources.length }
  }

  const { notes: numbered, sources } = renumberNotes(notes)
  const everyQueryFailed = numbered.every(note => note.status === 'failed')

  await runs.completeRun(run.id, {
    queries,
    notes: numbered,
    sources,
    status: everyQueryFailed ? 'FAILED' : 'DONE',
    error: everyQueryFailed ? 'every query failed' : null,
  })

  if (everyQueryFailed) {
    yield { type: 'error', message: 'The research turned up nothing usable. Sending your message without it.' }
    return
  }

  yield { type: 'research-done', runId: run.id, sources }
}
```

`AbortSignal.any` needs Node 20+; the package requires it, so it is available. If lint objects to `AbortSignal.timeout` typing, check `tsconfig.json`'s `lib` and report rather than casting.

- [ ] **Step 5: Run the tests**

Run: `node --env-file=.env node_modules/vitest/vitest.mjs run --project unit src/modules/chat/chat.research.unit.test.ts`
Expected: 8 passed. Note the repository import pulls in the db handle — if the unit project fails to import it, move the four pure functions into `chat.research.pure.ts` (dependency-free) as Phase 1 did for `chat.paging.ts`, import them back into `chat.research.ts`, and point the test at the pure file.

- [ ] **Step 6: Typecheck, lint, full unit suite, commit**

```bash
npm run typecheck && npm run lint && node --env-file=.env node_modules/vitest/vitest.mjs run --project unit
git add src/modules/chat/chat.research.ts src/modules/chat/chat.research.repository.ts src/modules/chat/chat.research.unit.test.ts
git commit -m "Add the research pipeline: plan, search in parallel, number the sources

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 6: The service on the native layer, with modes

**Files (backend):**
- Modify: `src/modules/chat/chat.service.ts`, `src/modules/chat/chat.schema.ts`, `src/modules/chat/chat.llm.ts`

**Interfaces:**
- Consumes: `streamAdvisor` (Task 2), `MESSAGE_COLUMNS`/`ResearchSummary`/`updateMessage` (Task 3), `runResearch`/`notesForPrompt`/`summaryOf` (Task 5), `RESEARCH_SYNTHESIS_PROMPT` (Task 4), `normaliseModes` from `chat.modes.ts`.
- Produces: the extended `ChatEvent` union; `sendMessage(userId, sessionId, content, options?: { modes?: Partial<Modes>; researchRunId?: string })`; `sendMessageBody` accepting `modes` and `researchRunId`; `chat.llm.ts` without `streamReply`.

- [ ] **Step 1: Extend `sendMessageBody`**

```ts
export const sendMessageBody = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Type a message first')
    .max(MAX_MESSAGE_CHARS, `Keep it under ${MAX_MESSAGE_CHARS} characters`),
  /** A per-turn override of the session's sticky modes. Absent means "use what is stored". */
  modes: modesSchema.optional(),
  /**
   * A completed research run to answer from.
   *
   * Research is two requests because it cannot fit in one; this is how the second finds the
   * first. It must belong to this session and be DONE, or the turn is refused.
   */
  researchRunId: z.uuid().optional(),
})
```

Add `export const researchBody = z.object({ content: z.string().trim().min(1).max(MAX_MESSAGE_CHARS) })` and its inferred type beside the others.

- [ ] **Step 2: Extend the `ChatEvent` union** (`chat.service.ts:164`)

```ts
export type ChatEvent =
  | { type: 'user-message'; message: { id: string; content: string; createdAt: string } }
  | { type: 'thought'; text: string }
  | { type: 'delta'; text: string }
  | { type: 'sources'; sources: Source[]; queries: string[] }
  | { type: 'message-complete'; id: string; content: string; thinking: string | null; sources: Source[] | null; research: ResearchSummary | null; modes: Modes }
  | { type: 'research-plan'; runId: string; goal: string; queries: { q: string; why: string }[] }
  | { type: 'research-step'; runId: string; index: number; status: 'done' | 'failed'; sourceCount: number }
  | { type: 'research-done'; runId: string; sources: Source[] }
  | { type: 'plan'; plan: Record<string, unknown> }
  | { type: 'plan-offer' }
  | { type: 'session'; session: ChatSessionView }
  | { type: 'error'; message: string }
```

- [ ] **Step 3: Rewrite the model call inside `sendMessage`**

Change the signature to:

```ts
export async function* sendMessage(
  userId: string,
  sessionId: string,
  content: string,
  options: { modes?: Partial<Modes>; researchRunId?: string } = {}
): AsyncGenerator<ChatEvent, void, unknown> {
```

Replace the readiness guard `chatModelReady()` (line 194) with `nativeModelReady()`. After `requireSession` and the two Conflict guards, resolve the modes and the run:

```ts
  /*
   * The session's stored modes are the default; a per-turn body overrides them.
   *
   * Normalising here rather than trusting either source is what keeps "research implies search"
   * true no matter which way the flags arrived.
   */
  const stored = normaliseModes(session.modes as Partial<Modes> | null)
  const modes = normaliseModes({ ...stored, ...(options.modes ?? {}) })

  /*
   * A research run makes this turn a synthesis rather than a conversation: the notes are already
   * gathered, and thinking is forced on because reading six sets of notes and disagreeing with
   * some of them is exactly the work HIGH thinking is for.
   */
  let research: ResearchSummary | null = null
  let notesBlock: string | null = null
  if (options.researchRunId) {
    const run = await findRun(options.researchRunId, sessionId)
    if (!run || run.status !== 'DONE') {
      throw new ConflictError('RESEARCH_NOT_READY', 'That research run is not available for this session')
    }
    const notes = (run.notes ?? []) as ResearchNote[]
    research = summaryOf(run.id, run.goal ?? '', notes)
    notesBlock = notesForPrompt(run.goal ?? '', notes)
  }
  const effective: Modes = notesBlock ? { ...modes, think: true, search: true, research: true } : modes
```

After `buildTurns` (line 234), append the synthesis layer when there are notes:

```ts
  const turns = buildTurns(session, memory)
  if (notesBlock) {
    // Inserted before the replayed window so the notes read as briefing material rather than as
    // something the founder said.
    turns.splice(1, 0, { role: 'system', content: `${RESEARCH_SYNTHESIS_PROMPT}\n\n${notesBlock}` })
  }
```

Replace the `streamReply` loop (lines 236-259) with:

```ts
  let reply = ''
  let thinking = ''
  let sources: Source[] | null = null
  let usage: Usage = { promptTokens: null, completionTokens: null }

  try {
    for await (const event of streamAdvisor({ system: '', turns, modes: effective })) {
      if (event.type === 'delta') {
        reply += event.delta
        yield { type: 'delta', text: event.delta }
      } else if (event.type === 'thought') {
        thinking += event.delta
        yield { type: 'thought', text: event.delta }
      } else if (event.type === 'sources') {
        sources = event.sources
        yield { type: 'sources', sources: event.sources, queries: event.queries }
      } else {
        usage = event.usage
      }
    }
  } catch (err) {
    // Same contract as before: a partial reply is still the founder's, so it is persisted before
    // the error is surfaced.
    if (reply.trim().length > 0) {
      await repo.insertMessage({
        sessionId,
        role: 'ASSISTANT',
        content: reply,
        ...(thinking ? { thinking } : {}),
        ...(sources ? { sources } : {}),
        modes: effective,
      })
    }
    logger.error({ err, sessionId }, 'chat: model stream failed')
    yield { type: 'error', message: err instanceof AppError ? err.message : 'The advisor stopped mid-reply. Try again.' }
    return
  }
```

`streamAdvisor` takes the system instruction separately, but `buildTurns` already emits system turns and `toContents` lifts them — pass `system: ''` and let `toContents` do it, so there is one assembly path.

Then persist with the new fields (replacing lines 266-272):

```ts
  const assistant = await repo.insertMessage({
    sessionId,
    role: 'ASSISTANT',
    content: reply,
    promptTokens: usage.promptTokens,
    completionTokens: usage.completionTokens,
    modes: effective,
    thinking: thinking.length > 0 ? thinking : null,
    sources,
    research,
  })

  yield {
    type: 'message-complete',
    id: assistant.id,
    content: reply,
    thinking: thinking.length > 0 ? thinking : null,
    sources,
    research,
    modes: effective,
  }
```

Leave `rememberTurn`, `maybePlanOffer`, `maybeCompact` and the final `session` event exactly as they are.

- [ ] **Step 4: Two small fixes in the same file**

`createSession` (line 54) ignores a supplied first message's title intent — verify: it calls `titleFor(firstMessage)` already, so no change is needed unless the probe shows otherwise; if the title genuinely does not stick, fix it and say what was wrong.

`generatePlan` writes the `PLAN_READY` audit and log **twice** (lines 561-565, a duplicated block). Delete the duplicate.

- [ ] **Step 5: Retire `streamReply`**

Once `chat.service.ts` no longer imports it, delete `streamReply` from `chat.llm.ts` (lines 139-174 area) and drop `ChatOpenAI`'s conversational client if nothing else uses it — grep first. Keep `complete`, `structured`, `embed`, and the `LlmTurn`/`Usage` types (both are imported by `chat.gemini.ts`). Update the file's header comment to say the conversation now lives in `chat.gemini.ts` and why this file remains.

- [ ] **Step 6: Typecheck, lint, unit suite, commit**

```bash
npm run typecheck && npm run lint && node --env-file=.env node_modules/vitest/vitest.mjs run --project unit
git add src/modules/chat
git commit -m "Stream the advisor natively, with modes, thoughts and sources

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 7: The research endpoint

**Files (backend):**
- Modify: `src/modules/chat/chat.service.ts` (add `research`), `chat.controller.ts`, `chat.routes.ts`, `chat.docs.ts`

**Interfaces:**
- Consumes: `runResearch` (Task 5), `SseStream`/`streamDeadline`, `config.RESEARCH_DEADLINE_MS`.
- Produces: `service.research(userId, sessionId, content): AsyncGenerator<ChatEvent>`; `POST /api/v1/chat/sessions/:id/research` streaming SSE.

- [ ] **Step 1: The service wrapper**

```ts
/**
 * Research a question, without answering it.
 *
 * The founder's message is NOT persisted here. This request can fail, and a user turn saved
 * against a run that never completed would leave the conversation with a question the advisor
 * never answered. The message is written by the turn that follows.
 */
export async function* research(
  userId: string,
  sessionId: string,
  content: string
): AsyncGenerator<ChatEvent, void, unknown> {
  if (!nativeModelReady()) throw new UpstreamError('The chat model is not configured on this server')
  const session = await requireSession(userId, sessionId)
  if (session.status === 'ARCHIVED') {
    throw new ConflictError('SESSION_ARCHIVED', 'This session is archived. Restore it to keep going.')
  }

  const messages = await repo.listMessages(sessionId)
  const recent = transcriptOf(messages.slice(-6))

  for await (const event of runResearch({
    userId,
    sessionId,
    question: content,
    brief: session.brief,
    recent,
  })) {
    yield event
  }
}
```

`ResearchEvent`'s four variants are all members of `ChatEvent`, so this yields without translation. Confirm that is true after Task 6's union edit; if `error` differs, map it.

- [ ] **Step 2: The controller**

Copy `sendMessage`'s structure exactly (the first-event-before-headers rule matters here too), with `config.RESEARCH_DEADLINE_MS` as the deadline and this timeout message: `'The research took too long and was stopped. Try sending it without Research on.'`

```ts
export async function research(req: Request, res: Response) {
  const { id } = sessionIdParam.parse(req.params)
  const body = researchBody.parse(req.body)

  const deadline = streamDeadline(req, res, config.RESEARCH_DEADLINE_MS)
  const stream = service.research(req.user!.sub, id, body.content)

  let first
  try {
    first = await stream.next()
  } catch (err) {
    deadline.dispose()
    throw err
  }

  const sse = new SseStream(res, req)
  const onAbort = () => void stream.return(undefined)
  deadline.signal.addEventListener('abort', onAbort, { once: true })

  try {
    if (!first.done && first.value) sse.send(first.value)
    while (!sse.isClosed && !deadline.signal.aborted) {
      const next = await stream.next()
      if (next.done) break
      sse.send(next.value)
    }
    if (deadline.timedOut()) {
      sse.send({ type: 'error', message: 'The research took too long and was stopped. Try sending it without Research on.' })
      logger.warn({ sessionId: id }, 'chat: research hit the stream deadline')
    }
  } catch (err) {
    logger.error({ err, sessionId: id }, 'chat: research failed after headers were sent')
    sse.send({ type: 'error', message: err instanceof AppError ? err.message : 'Something went wrong. Please try again.' })
  } finally {
    deadline.signal.removeEventListener('abort', onAbort)
    deadline.dispose()
    sse.event('done')
    sse.close()
  }
}
```

- [ ] **Step 3: Route and docs**

In `chat.routes.ts`, directly under the messages route:

```ts
/*
 * Research costs one structured call plus up to six grounded ones, so it gets the message budget
 * rather than the global one — it is the most expensive thing a founder can trigger by clicking.
 */
chatRouter.post('/sessions/:id/research', requireAuth, messageLimit, controller.research)
```

In `chat.docs.ts`, register `post /chat/sessions/{id}/research` with a `text/event-stream` 200 (`content: { 'text/event-stream': { schema: z.string() } }`), the `researchBody` request body, and errors 401/404/409/429. Update the messages-route registration's body to `sendMessageBody` so the new fields appear.

- [ ] **Step 4: Typecheck, lint, unit suite, commit**

```bash
npm run typecheck && npm run lint && node --env-file=.env node_modules/vitest/vitest.mjs run --project unit
git add src/modules/chat
git commit -m "Stream a research run as its own request

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 8: Backend probe

**Files (backend):**
- Create: `scripts/probe-phase3.ts`; modify `package.json` (`"probe:phase3": "tsx --env-file=.env scripts/probe-phase3.ts"`)

**Interfaces:**
- Consumes: the running server on 4010 and the real Gemini API.

- [ ] **Step 1: Write the probe**

Model it on `scripts/probe-phase1.ts` (same `api()`/`check()`/cleanup shape, same `finally` deleting the probe user through `db`). It must:

1. Register a probe user; create a session; send one ordinary message (all modes off) and assert the SSE stream yields `user-message`, at least one `delta`, then `message-complete` with `thinking: null` and `sources: null`.
2. `PATCH` the session `{ modes: { think: true } }`; send a message; assert at least one `thought` event arrives before the first `delta`, and `message-complete.thinking` is a non-empty string.
3. `PATCH` `{ modes: { search: true, think: false } }`; send a question with a checkable current fact ("What does the Supabase Pro plan cost per month right now?"); assert a `sources` event arrives with at least one source, and `message-complete.sources` is a non-empty array whose entries all have `n`, `title`, `url`, `domain`.
4. `POST /research` with a market question; assert the events arrive in order `research-plan` (3..6 queries, each with a non-empty `why`), then one `research-step` per query, then `research-done` with sources. Capture the `runId`.
5. `POST /messages` with `{ content, researchRunId }`; assert `message-complete.research.runId` matches, `research.queries` has the same length as the plan, and the reply's content contains at least one `[` citation marker.
6. `POST /messages` with a `researchRunId` that belongs to a DIFFERENT session (create a second session, run research there): assert 409.
7. `GET /sessions/:id` and assert the persisted messages carry `modes`, `thinking`, `sources` and `research` — i.e. a reload sees what streamed.

Read the SSE stream with a small helper: `fetch` with `accept: text/event-stream`, then read `response.body` and split on `\n\n`, parsing the `data: ` line — mirror `ai_cto_frontend/src/lib/chat/sse.ts`.

- [ ] **Step 2: Run it**

Terminal 1: `PORT=4010 npm run dev`. Terminal 2: `PROBE_API=http://localhost:4010/api/v1 npm run probe:phase3`.
Expected: every line PASS, the probe user deleted, exit 0. A FAIL is a defect in the code, not the probe — fix the code and re-run. Record the observed shapes in the report: how many thought characters, how many sources, how long the research request took (it must be comfortably under 50s).

- [ ] **Step 3: Commit**

```bash
git add scripts/probe-phase3.ts package.json
git commit -m "Probe the modes, the grounding and the research chain end to end

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 9: The frontend event contract

**Files (frontend):**
- Modify: `src/lib/chat/sse.ts`, `src/lib/chat/turns.ts`, `src/lib/chat/turns.test.ts`, `src/lib/chat/api.ts`, `src/app/api/chat/[sessionId]/messages/route.ts`
- Create: `src/app/api/chat/[sessionId]/research/route.ts`

**Interfaces:**
- Produces (mirroring the backend exactly): `Source`, `Modes`, `ResearchSummary`, `PlannedQuery` types in `api.ts`; the extended `ChatEvent`; `Turn` gains `thinking?: string`, `thinkingDone?: boolean`, `sources?: Source[]`, `research?: ResearchSummary`; `ChatTurnsState` gains `research: ActiveResearch | null` where `ActiveResearch = { runId: string; goal: string; queries: (PlannedQuery & { status: 'pending' | 'done' | 'failed'; sourceCount: number })[]; done: boolean }`; `openMessageStream(sessionId, content, options?: { modes?: Partial<Modes>; researchRunId?: string })`; `openResearchStream(sessionId, content)`.

- [ ] **Step 1: Write the failing reducer tests**

Append to `src/lib/chat/turns.test.ts` (follow the file's existing helper style):

```ts
describe("applyChatEvent — intelligence events", () => {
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
});
```

`base()` must be a helper returning a state that already holds a streaming assistant turn with `ids.assistantId` — add it if the file has no equivalent, following the existing tests' construction.

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/lib/chat/turns.test.ts`
Expected: FAIL — the new event types are not assignable to `ChatEvent`.

- [ ] **Step 3: Extend the types and the reducer**

In `src/lib/chat/api.ts`, add the mirrored types beside `Modes` (line 46):

```ts
/** One grounded source. Mirrors the backend's Source exactly. */
export type Source = { n: number; title: string; url: string; domain: string };

export type PlannedQuery = { q: string; why: string };

export type ResearchSummary = {
  runId: string;
  goal: string;
  queries: { q: string; why: string; status: "done" | "failed"; sourceCount: number }[];
};
```

Extend `ChatMessage` (line 67) with `modes: Modes | null; thinking: string | null; sources: Source[] | null; research: ResearchSummary | null;`.

Extend `openMessageStream` and add `openResearchStream`:

```ts
export async function openMessageStream(
  sessionId: string,
  content: string,
  options: { modes?: Partial<Modes>; researchRunId?: string } = {},
): Promise<Response> {
  const token = await accessToken();
  return fetch(`${apiBaseUrl()}/chat/sessions/${sessionId}/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}`, accept: "text/event-stream" },
    body: JSON.stringify({
      content,
      ...(options.modes ? { modes: options.modes } : {}),
      ...(options.researchRunId ? { researchRunId: options.researchRunId } : {}),
    }),
    cache: "no-store",
  });
}

/** The first half of a research turn. Answers with a run id, not with prose. */
export async function openResearchStream(sessionId: string, content: string): Promise<Response> {
  const token = await accessToken();
  return fetch(`${apiBaseUrl()}/chat/sessions/${sessionId}/research`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}`, accept: "text/event-stream" },
    body: JSON.stringify({ content }),
    cache: "no-store",
  });
}
```

In `src/lib/chat/sse.ts`, extend `ChatEvent` to mirror the backend union from Task 6 exactly (import the new types from `api.ts` as types).

In `src/lib/chat/turns.ts`, extend `Turn` and `ChatTurnsState` as the Interfaces block above says, and add the five new cases to `applyChatEvent`:

```ts
    case "thought": {
      // Thoughts land on the streaming turn, which the smoother has usually created already; if
      // the model thinks before saying anything, this creates it.
      return { ...state, turns: withStreamingTurn(state.turns, ids.assistantId, now, (turn) => ({
        ...turn,
        thinking: (turn.thinking ?? "") + event.text,
        thinkingDone: false,
      })) };
    }
    case "sources": {
      return { ...state, turns: withStreamingTurn(state.turns, ids.assistantId, now, (turn) => ({ ...turn, sources: event.sources })) };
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
      if (state.research?.runId !== event.runId) return state;
      return {
        ...state,
        research: {
          ...state.research,
          queries: state.research.queries.map((q, i) =>
            i === event.index ? { ...q, status: event.status, sourceCount: event.sourceCount } : q,
          ),
        },
      };
    }
    case "research-done": {
      if (state.research?.runId !== event.runId) return state;
      return { ...state, research: { ...state.research, done: true } };
    }
```

The existing `"delta"` case currently returns state unchanged; change it to mark `thinkingDone` on the streaming turn when that turn has thinking and has not yet been marked, and otherwise still return state unchanged (the smoother still owns visible text). Extend `"message-complete"` to carry `thinking`, `sources` and `research` onto the settled turn. Add a `withStreamingTurn(turns, assistantId, now, patch)` helper beside `upsertStreamingTurn` that finds-or-creates the streaming turn and applies a patch function.

- [ ] **Step 4: The route handlers**

`src/app/api/chat/[sessionId]/messages/route.ts` — accept and forward the two new fields, validating them the way `content` is validated: `modes` must be an object whose present keys are booleans; `researchRunId` must be a string. Reject anything else with 422. Pass them into `openMessageStream`.

Create `src/app/api/chat/[sessionId]/research/route.ts` as a near-copy that validates `content` only and calls `openResearchStream`, with the same SSE headers.

- [ ] **Step 5: Run the tests, typecheck**

Run: `npx vitest run src/lib/chat/turns.test.ts && npm test && npx tsc --noEmit`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add src/lib/chat/sse.ts src/lib/chat/turns.ts src/lib/chat/turns.test.ts src/lib/chat/api.ts src/app/api/chat/[sessionId]
git commit -m "Extend the chat event contract for thoughts, sources and research

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 10: Modes in the composer, and the research chain

**Files (frontend):**
- Create: `src/components/chat/session/mode-chips.tsx`
- Modify: `src/lib/chat/use-chat-session.ts`, `src/components/chat/session/composer.tsx`, `src/components/chat/chat-session-view.tsx`

**Interfaces:**
- Consumes: `updateModes` (through a route handler — the client cannot call the server-only module), `openMessageStream`/`openResearchStream` via the route handlers, `readSseStream`, the reducer cases from Task 9.
- Produces: `<ModeChips modes onChange disabled />`; `useChatSession` returns `modes: Modes`, `setMode(key, on): void`, `research: ActiveResearch | null` in addition to what it returns today; `send` chains research when `modes.research` is on.

- [ ] **Step 1: The chips**

```tsx
// src/components/chat/session/mode-chips.tsx
"use client";

import { BrainIcon, GlobeIcon, TelescopeIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Modes } from "@/lib/chat/api";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * The three things the founder can ask for.
 *
 * Chips rather than a menu: the state has to be readable without opening anything, because it
 * changes what the next answer costs and how long it takes. Research implies Search, and rather
 * than silently turning Search on we show it on and locked — a toggle that moves by itself is a
 * toggle nobody trusts.
 */
const CHIPS = [
  { key: "search" as const, icon: GlobeIcon, label: "Search", hint: "Ground the answer in current web sources." },
  { key: "think" as const, icon: BrainIcon, label: "Think", hint: "Reason it through first, and show the reasoning." },
  { key: "research" as const, icon: TelescopeIcon, label: "Research", hint: "Plan several searches, run them, and answer with citations." },
];

export function ModeChips({
  modes,
  onChange,
  disabled = false,
}: {
  modes: Modes;
  onChange: (key: keyof Modes, on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label="Answer modes">
      {CHIPS.map(({ key, icon: Icon, label, hint }) => {
        const on = modes[key];
        const locked = key === "search" && modes.research;
        return (
          <Tooltip key={key}>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  aria-pressed={on}
                  aria-disabled={locked || disabled}
                  disabled={disabled}
                  onClick={() => !locked && onChange(key, !on)}
                  className={cn(
                    "nexus-btn-glass inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium",
                    "text-muted-foreground transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    on && "bg-primary/12 text-primary ring-1 ring-primary/30",
                    locked && "cursor-default opacity-70",
                    disabled && "opacity-50",
                  )}
                />
              }
            >
              <Icon className="size-3.5 shrink-0" />
              {label}
            </TooltipTrigger>
            <TooltipContent>{locked ? "Research always searches." : hint}</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
```

Check `components/ui/tooltip.tsx`'s trigger API — Base UI uses a `render` prop elsewhere in this codebase (`sidebar.tsx`). If it differs, follow what that file does.

- [ ] **Step 2: The hook**

In `use-chat-session.ts`:

- Seed `const [modes, setModes] = React.useState<Modes>(session.modes)` and add `research: ActiveResearch | null` to the state object the reducer already owns.
- `setMode(key, on)`: apply the implication locally (`research: true` forces `search: true`), set state optimistically, and PATCH through `fetch('/api/chat/${session.id}', { method: 'PATCH', body: JSON.stringify({ modes: next }) })`, reverting and setting `error` on failure. Debounce is unnecessary — a click is a click.
- Extract the SSE consumption from `send` into a private `consume(response, controller)` so both requests share it.
- `send(content)`: unchanged up to the fetch. Then:

```ts
    /*
     * Research is two requests, and the founder's message belongs to the second.
     *
     * The first gathers notes and answers with a run id; only then is the turn sent, carrying
     * that id. If the research fails we do not strand the founder — the message still goes,
     * without it, and the error is shown alongside the reply rather than instead of it.
     */
    let researchRunId: string | undefined;
    if (modes.research) {
      const research = await fetch(`/api/chat/${session.id}/research`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: text }),
        signal: controller.signal,
      });
      if (research.ok && research.body) {
        for await (const event of readSseStream(research.body)) {
          setState((prev) => applyChatEvent(prev, event, ids, nowIso));
          if (event.type === "research-done") researchRunId = event.runId;
        }
      }
    }
```

then the existing message fetch, now with `body: JSON.stringify({ content: text, modes, ...(researchRunId ? { researchRunId } : {}) })`. Keep the abort handling, the `finally` with `router.refresh()`, and the input-restore-on-failure behaviour exactly as they are. Return `modes`, `setMode` and `state.research` from the hook.

- [ ] **Step 3: Wire the composer and the view**

`composer.tsx` gains `modes` and `onModeChange` props and passes `leadingAction={<ModeChips modes={modes} onChange={onModeChange} disabled={busy} />}` to `PromptInput`.

`chat-session-view.tsx` passes `modes` and `setMode` down to both composer variants (the hero `ChatComposer` has no toolbar — render `<ModeChips>` beneath it instead, in the empty state, so the founder can choose before their first message).

- [ ] **Step 4: Typecheck, tests, commit**

```bash
npx tsc --noEmit && npm test
git add src/components/chat/session/mode-chips.tsx src/components/chat/session/composer.tsx src/components/chat/chat-session-view.tsx src/lib/chat/use-chat-session.ts
git commit -m "Put the three modes in the composer and chain research before a turn

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 11: The transcript renders thinking, research and sources

**Files (frontend):**
- Create: `src/components/chat/session/thinking-block.tsx`, `src/components/chat/session/research-card.tsx`, `src/lib/chat/citations.ts`, `src/lib/chat/citations.test.ts`
- Modify: `src/components/chat/session/transcript.tsx`, `src/components/chat/markdown.tsx`, `src/components/chat/chat-session-view.tsx`

**Interfaces:**
- Consumes: `AgentActivity` + its item types from `@/components/agents/agent-activity`, `StreamingResponse`'s `sources` prop (`CitationItem[]` = `{ id, title, domain?, url? }`), `Turn`'s new fields, `ActiveResearch`.
- Produces: `<ThinkingBlock text streaming seconds />`; `<ResearchCard research />`; `toCitationItems(sources: Source[]): CitationItem[]`; `remarkCitations` (a unified plugin turning `[n]` into a link node when a matching source exists).

- [ ] **Step 1: Write the failing citation test**

```ts
// src/lib/chat/citations.test.ts
import { describe, expect, it } from "vitest";
import { toCitationItems, citationHref } from "@/lib/chat/citations";

const sources = [
  { n: 1, title: "Supabase pricing", url: "https://a.example/p", domain: "a.example" },
  { n: 2, title: "Vercel pricing", url: "https://b.example/q", domain: "b.example" },
];

describe("toCitationItems", () => {
  it("maps sources onto the citation shape, keyed by url", () => {
    expect(toCitationItems(sources)).toEqual([
      { id: "https://a.example/p", title: "Supabase pricing", domain: "a.example", url: "https://a.example/p" },
      { id: "https://b.example/q", title: "Vercel pricing", domain: "b.example", url: "https://b.example/q" },
    ]);
  });

  it("returns an empty list for no sources", () => {
    expect(toCitationItems([])).toEqual([]);
    expect(toCitationItems(null)).toEqual([]);
  });
});

describe("citationHref", () => {
  it("resolves a marker number to its source url", () => {
    expect(citationHref(sources, 2)).toBe("https://b.example/q");
  });

  it("returns null for a number with no source, so the text stays plain", () => {
    expect(citationHref(sources, 9)).toBeNull();
    expect(citationHref([], 1)).toBeNull();
  });
});
```

- [ ] **Step 2: Run it to verify it fails, then implement `citations.ts`**

```ts
// src/lib/chat/citations.ts
import type { Source } from "@/lib/chat/api";

/**
 * Sources, as the transcript needs them.
 *
 * The vendored citation components key on an opaque `id`; the url is the natural one, because it
 * is what makes two mentions of the same page the same citation.
 */
export type CitationItem = { id: string; title: string; domain?: string; url?: string };

export function toCitationItems(sources: Source[] | null | undefined): CitationItem[] {
  return (sources ?? []).map((source) => ({
    id: source.url,
    title: source.title,
    domain: source.domain,
    url: source.url,
  }));
}

/** Where a `[n]` marker points, or null when the model cited a source it did not have. */
export function citationHref(sources: Source[] | null | undefined, n: number): string | null {
  return (sources ?? []).find((source) => source.n === n)?.url ?? null;
}
```

- [ ] **Step 3: Render `[n]` as a link in `markdown.tsx`**

The existing `Markdown` component sanitises with `rehype-sanitize`. Rather than write a remark plugin (which must then survive sanitisation), do the simpler correct thing: pass `sources` into `Markdown` and override the `p`/`li` text rendering with a small component that splits on `/\[(\d+)\]/` and renders a matching marker as:

```tsx
<a href={href} target="_blank" rel="noreferrer"
   className="ml-0.5 align-super text-[0.7em] font-medium text-primary no-underline hover:underline">
  [{n}]
</a>
```

leaving a non-matching marker as plain text. Put the splitter in `citations.ts` as `splitCitations(text: string): ({ text: string } | { n: number })[]` and unit-test it with: no markers, one marker, two markers, a marker at the very start, and a `[abc]` that is not a citation. Keep `rehype-sanitize`'s allowlist updated if it strips `target`/`rel`.

- [ ] **Step 4: `thinking-block.tsx`**

```tsx
"use client";

import { AgentActivity } from "@/components/agents/agent-activity";

/**
 * The model's reasoning, shown rather than hidden.
 *
 * Collapsed by default once the answer starts: the founder asked a question, not for a essay on
 * how it was answered, and the reasoning earns its place by being available rather than by being
 * in the way. It stays open while it is the only thing happening.
 */
export function ThinkingBlock({
  text,
  streaming,
  seconds,
}: {
  text: string;
  streaming: boolean;
  seconds: number;
}) {
  return (
    <AgentActivity
      items={[{ id: "thought", type: "text", content: text }]}
      contentType="text"
      status={streaming ? "working" : "complete"}
      duration={seconds}
      defaultOpen={streaming}
      collapseOnComplete
      activeLabel="Thinking…"
      summary={`Thought for ${Math.max(1, Math.round(seconds))}s`}
      className="mb-2"
    />
  );
}
```

- [ ] **Step 5: `research-card.tsx`**

```tsx
"use client";

import { AgentActivity } from "@/components/agents/agent-activity";
import type { AgentActivityItem } from "@/components/agents/agent-activity";
import type { ResearchSummary } from "@/lib/chat/api";

type ActiveResearch = {
  runId: string;
  goal: string;
  queries: { q: string; why: string; status: "pending" | "done" | "failed"; sourceCount: number }[];
  done: boolean;
};

/**
 * What the research actually did.
 *
 * One row per planned query, each carrying the reason it was worth running — which is the part
 * that turns a progress bar into an argument. Renders live from the run's events and, after a
 * reload, from the summary stored on the message.
 */
export function ResearchCard({ research }: { research: ActiveResearch | ResearchSummary }) {
  const done = "done" in research ? research.done : true;
  const items: AgentActivityItem[] = research.queries.map((query, i) => ({
    id: `q-${i}`,
    type: "search",
    query: query.q,
    ...(query.sourceCount > 0 ? { moreCount: query.sourceCount } : {}),
  }));
  const found = research.queries.reduce((total, q) => total + q.sourceCount, 0);

  return (
    <AgentActivity
      items={items}
      contentType="search"
      status={done ? "complete" : "working"}
      defaultOpen={!done}
      collapseOnComplete
      activeLabel={research.goal ? `Researching: ${research.goal}` : "Researching…"}
      summary={`Researched ${research.queries.length} question${research.queries.length === 1 ? "" : "s"} · ${found} source${found === 1 ? "" : "s"}`}
      className="mb-2"
    />
  );
}
```

Read `agent-activity/types.ts` and use the real item fields; if `AgentActivitySearch` carries `results`, map each query's sources into it instead of `moreCount` where they are available.

- [ ] **Step 6: Wire the transcript**

In `transcript.tsx`'s assistant branch, before `<StreamingResponse>`:

```tsx
{turn.research && <ResearchCard research={turn.research} />}
{turn.thinking && (
  <ThinkingBlock
    text={turn.thinking}
    streaming={Boolean(turn.streaming) && !turn.thinkingDone}
    seconds={thinkingSeconds(turn)}
  />
)}
```

and pass `sources={toCitationItems(turn.sources)}` plus `sourceIdPrefix={turn.id}` to `<StreamingResponse>`. `thinkingSeconds` can be derived from the turn's `createdAt` against now while streaming, and stored on the turn when `message-complete` settles — add `thinkingMs?: number` to `Turn` and set it in the reducer's `delta` case (the moment thinking ends) if you want it exact; otherwise show the elapsed time since the turn appeared. Choose one, implement it, and say which.

In `chat-session-view.tsx`, render the *active* research card above the composer while a run is in flight (`research && !research.done`), so the founder sees it before any assistant turn exists.

- [ ] **Step 7: Typecheck, tests, browser check**

Run `npx tsc --noEmit && npm test`. Then, with the backend on 4010, start the frontend on 3050 (`API_BASE_URL=http://localhost:4010/api/v1 NEXT_PUBLIC_API_BASE_URL=http://localhost:4010/api/v1 NEXTAUTH_URL=http://localhost:3050 npx next dev -p 3050`), register a throwaway account, and drive it with Playwright: send a plain message; turn Think on and confirm a thinking block appears, streams, and collapses to "Thought for Ns"; turn Search on and confirm a sources footer with real links; turn Research on and confirm the research card lists the planned queries with their reasons, ticks them off, and the answer carries `[n]` markers that link out. Screenshot each into the scratchpad under `phase3/`, look at every one against the design language, and fix anything that reads as unfinished.

- [ ] **Step 8: Commit**

```bash
npx tsc --noEmit && npm test && npm run build
git add src/components/chat src/lib/chat/citations.ts src/lib/chat/citations.test.ts
git commit -m "Render the thinking block, the research card and inline citations

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Self-review

**Spec coverage (§6.1–6.6 and the Phase 3 row of §12):** modes stored and per-turn — Tasks 1, 6, 9, 10; composer chips — Task 10; `chat.gemini.ts` with `streamAdvisor` and `groundedNote` — Task 2; research as two requests with visible progress — Tasks 5, 7, 9, 10; the complete SSE union — Tasks 6, 9; the transcript's thinking block, research card and sources — Task 11; message persistence so a reload redraws — Task 3. `analyseImages` is named in §6.3 but belongs to the support assistant, so it lands in Phase 5, not here. `plan-updated` and the plan document are §7 and stay in Phase 4; the union in Task 6 deliberately does not include them.

**Placeholder scan:** two decisions are explicitly delegated to the implementer with instructions to report which they chose — the jsonb serialisation convention in Task 5 Step 3 and the thinking-duration source in Task 11 Step 6. Both are one-line choices with the alternatives named. Task 2 Step 3 names two SDK facts to verify rather than assume.

**Type consistency:** `Source` is defined once in `chat.plan.markdown.ts` and mirrored in the frontend's `api.ts`; `ResearchSummary` is defined in `chat.types.ts` and mirrored the same way; `Modes` comes from `chat.modes.ts` and `api.ts`; `AdvisorEvent` (Task 2) is internal to the backend and converted to `ChatEvent` in Task 6; `ResearchEvent`'s four variants are literal members of `ChatEvent`, which Task 7 depends on; `PlannedQuery` appears in both repos with the same two fields.

**Risks called out for the executor:** the research request must finish under 50 seconds or the design fails — Task 8 measures it; the native SDK's usage field names and abort support are unverified — Task 2 checks them; and `rehype-sanitize` may strip the citation anchors' attributes — Task 11 Step 3 says to check.
