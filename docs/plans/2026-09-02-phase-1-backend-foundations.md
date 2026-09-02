# Phase 1: Backend Foundations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put every schema change, paginated/searchable endpoint, project-scoped install token, and the plan markdown renderer in place, so Phases 2–5 build UI and intelligence on a stable API.

**Architecture:** Additive Prisma migration deployed to the single Cloud SQL instance; keyset cursor pagination shared through a generic codec in `core/http/cursor.ts`; the chat and projects slices gain endpoints in the existing routes → controller → service → repository shape; the plan markdown renderer is ported from the CLI into the backend and returned to the CLI so there is one renderer. The frontend's server-only API client is updated in the same phase so the app keeps working under the new envelope.

**Tech Stack:** Express 5, Kysely 0.29, Prisma 7 (migrations only), zod 4, vitest, jose, `@google/genai` (probe only in this phase), Next.js 16 server client.

**Spec:** `ai_cto_frontend/docs/specs/2026-09-02-workspace-intelligence-design.md` (sections 3, 4, 5.1, 5.2, 7.1, 12)

## Global Constraints

- Repos are separate git repositories: `C:\Users\DELL\Desktop\AI CTO\ai_cto_backend`, `...\ai_cto_frontend`, `...\ai_cto_npx`. Commit in the repo the files belong to.
- Backend paths in this plan are relative to `ai_cto_backend/`; frontend paths to `ai_cto_frontend/`; CLI paths to `ai_cto_npx/packages/mesa-ai-cto/`.
- **One database.** Migrations are additive and nullable. Apply with `npm run db:deploy` (never `db:migrate`). Regenerate Kysely types with `npm run db:generate`.
- **Unit tests only** run locally: `npm run test:unit` (files named `*.unit.test.ts`). The integration suite cannot run; never claim it passed.
- Every session lookup keeps `userId` in the WHERE clause. `findSessionById` (unscoped) is used only by the install-token path.
- Success envelopes are `{ data }` or `{ data, meta }` via `ok()` / `paginated()` from `src/core/http/response.ts`. Errors come only from the central handler.
- `exactOptionalPropertyTypes` is on in the backend: build patch objects key by key, never spread `undefined`.
- Backend: `npm run typecheck` and `npm run lint` must be clean before each commit. Frontend: `npx tsc --noEmit` and `npm test`. CLI: `npm test`.
- Commit messages: imperative summary line, blank line, then `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.
- Rate limiting is globally disabled until launch; still declare limits on new routes as the existing ones do.

---

## File structure

**Backend (create)**
- `prisma/migrations/20260902120000_workspace_intelligence/migration.sql` — every schema change in this spec, hand-written like the previous migrations.
- `src/core/http/cursor.ts` + `cursor.unit.test.ts` — generic base64url keyset cursor codec validated by a zod schema.
- `src/modules/chat/chat.modes.ts` + `chat.modes.unit.test.ts` — `Modes` type, schema, `normaliseModes`.
- `src/modules/chat/chat.plan.markdown.ts` + `chat.plan.markdown.unit.test.ts` — the renderer ported from the CLI.
- `src/modules/projects/projects.steps.ts` + `projects.steps.unit.test.ts` — `groupSteps` (journey vs gates).
- `src/modules/projects/projects.docs.ts` — OpenAPI registration for the projects slice (does not exist today).
- `scripts/probe-gemini.ts` — native SDK verification (search grounding + thoughts).
- `scripts/probe-phase1.ts` — end-to-end probe of the new endpoints against the running server.

**Backend (modify)**
- `prisma/schema.prisma` — new columns, enums, tables.
- `src/modules/chat/chat.schema.ts`, `chat.types.ts`, `chat.repository.ts`, `chat.service.ts`, `chat.controller.ts`, `chat.routes.ts`, `chat.docs.ts`.
- `src/modules/projects/projects.schema.ts`, `projects.repository.ts`, `projects.service.ts`, `projects.controller.ts`, `projects.routes.ts`.
- `src/core/auth/jwt.ts` — `pid` claim on install tokens.
- `src/modules/router.ts` — import `projects.docs.js`.
- `package.json` — `@google/genai` dependency, `probe:*` scripts.

**CLI (modify)**
- `src/lib/plan.ts` — `planMarkdown` in `PlanFetch`.
- `src/commands/init.ts` — prefer `planMarkdown`.
- `test/plan.test.ts` (create).

**Frontend (modify)**
- `src/lib/chat/api.ts` — `Page<T>`, paged calls, new endpoints, new session fields.
- `src/app/dashboard/layout.tsx`, `src/app/dashboard/page.tsx`, `src/app/dashboard/plan/page.tsx`, `src/app/dashboard/projects/page.tsx` — read `.items`.
- `src/app/api/chat/sessions/route.ts` — add `GET`.

---

### Task 1: Schema and migration

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20260902120000_workspace_intelligence/migration.sql`
- Regenerates: `src/core/db/types.ts`, `src/core/db/enums.ts`

**Interfaces:**
- Produces: DB columns `ChatSession.pinnedAt/modes/planVersion/review`, `ChatMessage.modes/thinking/sources/research`; tables `PlanRevision`, `ResearchRun`, `SupportThread`, `SupportMessage`, `DocChunk`; enums `ResearchKind`, `ResearchStatus`. Kysely `DB` type gains them all.

- [ ] **Step 1: Add the columns and tables to `prisma/schema.prisma`**

Inside `model ChatSession`, after `lastMessageAt DateTime?`:

```prisma
  /// Pinned sessions sort above everything else. Null means not pinned.
  pinnedAt DateTime?
  /// The sticky composer toggles: { search, think, research }. Null means all off.
  modes Json?
  /// Current plan version; 0 until a plan exists. Each revision is a PlanRevision row.
  planVersion Int @default(0)
  /// The latest automated CTO review: { markdown, sources, planVersion, createdAt }.
  review Json?
```

Add to the same model's relation block: `revisions PlanRevision[]` and `research ResearchRun[]`, and a second index line `@@index([userId, pinnedAt])`.

Inside `model ChatMessage`, after `completionTokens Int?`:

```prisma
  /// Which modes produced this assistant reply; null on user rows and pre-feature rows.
  modes Json?
  /// The model's streamed thought summary, kept so a reload shows the same block.
  thinking String?
  /// Source[]: { n, title, url, domain } from Google grounding.
  sources Json?
  /// The research run summary behind this reply, if research mode produced it.
  research Json?
```

Append after `model ProjectStep`:

```prisma
enum ResearchKind {
  TURN
  REVIEW
}

enum ResearchStatus {
  RUNNING
  DONE
  FAILED
}

/// Every version of a session's plan. The current one is also on ChatSession.brief.
model PlanRevision {
  id        String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  sessionId String   @db.Uuid
  version   Int
  brief     Json
  /// One line: why this revision exists ("initial plan", "dropped payments from P0").
  reason    String
  /// Sources consulted by the grounded analysis that produced it.
  sources   Json?
  createdAt DateTime @default(now())

  session ChatSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)

  @@unique([sessionId, version])
}

/// One research pipeline execution: the planned queries, their notes and sources.
model ResearchRun {
  id          String         @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  sessionId   String         @db.Uuid
  userId      String         @db.Uuid
  kind        ResearchKind
  query       String
  goal        String?
  queries     Json
  notes       Json
  sources     Json
  status      ResearchStatus @default(RUNNING)
  error       String?
  createdAt   DateTime       @default(now())
  completedAt DateTime?

  session ChatSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)

  @@index([sessionId, createdAt])
}

/// A support conversation. Separate from ChatSession so it never enters the advisor's memory.
model SupportThread {
  id            String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userId        String    @db.Uuid
  title         String
  escalatedAt   DateTime?
  createdAt     DateTime  @default(now())
  lastMessageAt DateTime?

  user     User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  messages SupportMessage[]

  @@index([userId, lastMessageAt])
}

model SupportMessage {
  id          String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  threadId    String   @db.Uuid
  role        ChatRole
  content     String
  seq         Int
  /// [{ key, mime, size, width, height }] — GCS object keys, signed on read.
  attachments Json?
  sources     Json?
  createdAt   DateTime @default(now())

  thread SupportThread @relation(fields: [threadId], references: [id], onDelete: Cascade)

  @@unique([threadId, seq])
}

/// Product documentation, chunked and embedded for the support assistant.
model DocChunk {
  id         String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  docId      String
  title      String
  path       String
  heading    String?
  content    String
  tokenCount Int      @default(0)
  embedding  Unsupported("vector(768)")
  updatedAt  DateTime @default(now())

  @@index([docId])
}
```

Add `supportThreads SupportThread[]` to `model User`'s relation list.

- [ ] **Step 2: Write the migration by hand**

`prisma/migrations/20260902120000_workspace_intelligence/migration.sql`:

```sql
-- Workspace intelligence (spec 2026-09-02): pinning, composer modes, plan revisions,
-- research runs, the support assistant, and the docs index.
--
-- Purely additive. Every new column is nullable or defaulted, so the currently deployed
-- backend keeps working against this schema.
--
-- Hand-written, like project_progress: `migrate dev` needs a shadow database and this
-- project deploys straight to the single managed instance. Keep the HNSW index on
-- ChatMemoryChunk — a generated diff would propose dropping it.

-- ChatSession
ALTER TABLE "ChatSession"
  ADD COLUMN "pinnedAt" TIMESTAMP(3),
  ADD COLUMN "modes" JSONB,
  ADD COLUMN "planVersion" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "review" JSONB;

CREATE INDEX "ChatSession_userId_pinnedAt_idx" ON "ChatSession"("userId", "pinnedAt");

-- ChatMessage
ALTER TABLE "ChatMessage"
  ADD COLUMN "modes" JSONB,
  ADD COLUMN "thinking" TEXT,
  ADD COLUMN "sources" JSONB,
  ADD COLUMN "research" JSONB;

-- Enums
CREATE TYPE "ResearchKind" AS ENUM ('TURN', 'REVIEW');
CREATE TYPE "ResearchStatus" AS ENUM ('RUNNING', 'DONE', 'FAILED');

-- PlanRevision
CREATE TABLE "PlanRevision" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sessionId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "brief" JSONB NOT NULL,
    "reason" TEXT NOT NULL,
    "sources" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlanRevision_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PlanRevision_sessionId_version_key" ON "PlanRevision"("sessionId", "version");
ALTER TABLE "PlanRevision" ADD CONSTRAINT "PlanRevision_sessionId_fkey"
  FOREIGN KEY ("sessionId") REFERENCES "ChatSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ResearchRun
CREATE TABLE "ResearchRun" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sessionId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" "ResearchKind" NOT NULL,
    "query" TEXT NOT NULL,
    "goal" TEXT,
    "queries" JSONB NOT NULL,
    "notes" JSONB NOT NULL,
    "sources" JSONB NOT NULL,
    "status" "ResearchStatus" NOT NULL DEFAULT 'RUNNING',
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "ResearchRun_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ResearchRun_sessionId_createdAt_idx" ON "ResearchRun"("sessionId", "createdAt");
ALTER TABLE "ResearchRun" ADD CONSTRAINT "ResearchRun_sessionId_fkey"
  FOREIGN KEY ("sessionId") REFERENCES "ChatSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- SupportThread
CREATE TABLE "SupportThread" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "escalatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastMessageAt" TIMESTAMP(3),

    CONSTRAINT "SupportThread_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SupportThread_userId_lastMessageAt_idx" ON "SupportThread"("userId", "lastMessageAt");
ALTER TABLE "SupportThread" ADD CONSTRAINT "SupportThread_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- SupportMessage
CREATE TABLE "SupportMessage" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "threadId" UUID NOT NULL,
    "role" "ChatRole" NOT NULL,
    "content" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "attachments" JSONB,
    "sources" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportMessage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SupportMessage_threadId_seq_key" ON "SupportMessage"("threadId", "seq");
ALTER TABLE "SupportMessage" ADD CONSTRAINT "SupportMessage_threadId_fkey"
  FOREIGN KEY ("threadId") REFERENCES "SupportThread"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- DocChunk (pgvector; the extension already exists from chat_memory)
CREATE TABLE "DocChunk" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "docId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "heading" TEXT,
    "content" TEXT NOT NULL,
    "tokenCount" INTEGER NOT NULL DEFAULT 0,
    "embedding" vector(768) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocChunk_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DocChunk_docId_idx" ON "DocChunk"("docId");
-- Cosine, to match the `<=>` operator used at query time (same as ChatMemoryChunk).
CREATE INDEX IF NOT EXISTS "DocChunk_embedding_hnsw_idx"
  ON "DocChunk" USING hnsw ("embedding" vector_cosine_ops);
```

- [ ] **Step 3: Regenerate the Kysely types and typecheck**

Run: `npm run db:generate && npm run typecheck`
Expected: `src/core/db/types.ts` now contains `PlanRevision`, `ResearchRun`, `SupportThread`, `SupportMessage`, `DocChunk`; `enums.ts` contains `ResearchKind`, `ResearchStatus`. Typecheck clean (nothing reads the new columns yet).

- [ ] **Step 4: Deploy the migration to Cloud SQL**

Run: `npm run db:deploy`
Expected output ends with `1 migration found ... applied migration 20260902120000_workspace_intelligence`. If it reports the migration already applied, stop and check `_prisma_migrations` before doing anything else.

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/20260902120000_workspace_intelligence src/core/db/types.ts src/core/db/enums.ts
git commit -m "Add the workspace-intelligence schema: pins, modes, revisions, research, support, docs

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 2: Generic keyset cursor codec

**Files:**
- Create: `src/core/http/cursor.ts`
- Test: `src/core/http/cursor.unit.test.ts`

**Interfaces:**
- Produces: `encodeCursor(value: object): string`, `decodeCursor<T>(raw: string | undefined, schema: z.ZodType<T>): T | null`. Throws `ValidationError('That page cursor is not valid')` on a malformed non-empty cursor; returns `null` for `undefined` or `''`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { decodeCursor, encodeCursor } from './cursor.js'

const schema = z.object({ t: z.iso.datetime(), id: z.uuid() })
const sample = { t: '2026-09-02T10:00:00.000Z', id: '5d0c2a1e-2c3b-4a5d-9e8f-0123456789ab' }

describe('cursor codec', () => {
  it('round-trips a value', () => {
    expect(decodeCursor(encodeCursor(sample), schema)).toEqual(sample)
  })

  it('produces url-safe output with no padding', () => {
    expect(encodeCursor(sample)).toMatch(/^[A-Za-z0-9_-]+$/)
  })

  it('treats a missing cursor as the first page', () => {
    expect(decodeCursor(undefined, schema)).toBeNull()
    expect(decodeCursor('', schema)).toBeNull()
  })

  it('rejects garbage and values that fail the schema', () => {
    expect(() => decodeCursor('not-base64!!', schema)).toThrow(/cursor/i)
    expect(() => decodeCursor(encodeCursor({ t: 'yesterday', id: 'x' }), schema)).toThrow(/cursor/i)
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run --project unit src/core/http/cursor.unit.test.ts`
Expected: FAIL — cannot find module `./cursor.js`.

- [ ] **Step 3: Implement**

```ts
import type { z } from 'zod'
import { ValidationError } from '../errors/index.js'

/**
 * Opaque keyset cursors.
 *
 * A cursor is the sort key of the last row on a page, base64url-encoded so it survives a query
 * string untouched. Opaque to clients on purpose: the shape is the server's, and a client that
 * built one by hand would be depending on a detail that changes with the sort order.
 *
 * Decoding validates against the caller's schema rather than trusting the payload: the value
 * comes off the wire and goes straight into a WHERE clause.
 */
export function encodeCursor(value: object): string {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url')
}

export function decodeCursor<T>(raw: string | undefined, schema: z.ZodType<T>): T | null {
  if (raw === undefined || raw === '') return null
  let parsed: unknown
  try {
    parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'))
  } catch {
    throw new ValidationError('That page cursor is not valid')
  }
  const result = schema.safeParse(parsed)
  if (!result.success) throw new ValidationError('That page cursor is not valid')
  return result.data
}
```

Check `ValidationError`'s constructor signature in `src/core/errors/index.ts` (line 23) and match it; if it takes `(message, details?)`, the call above is right.

- [ ] **Step 4: Run the test**

Run: `npx vitest run --project unit src/core/http/cursor.unit.test.ts`
Expected: 4 passed.

- [ ] **Step 5: Commit**

```bash
git add src/core/http/cursor.ts src/core/http/cursor.unit.test.ts
git commit -m "Add an opaque keyset cursor codec

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 3: Composer modes

**Files:**
- Create: `src/modules/chat/chat.modes.ts`
- Test: `src/modules/chat/chat.modes.unit.test.ts`

**Interfaces:**
- Produces: `type Modes = { search: boolean; think: boolean; research: boolean }`, `modesSchema` (zod), `DEFAULT_MODES`, `normaliseModes(input: Partial<Modes> | null | undefined): Modes` (research forces search).

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest'
import { DEFAULT_MODES, modesSchema, normaliseModes } from './chat.modes.js'

describe('normaliseModes', () => {
  it('defaults everything off', () => {
    expect(normaliseModes(null)).toEqual({ search: false, think: false, research: false })
    expect(normaliseModes(undefined)).toEqual(DEFAULT_MODES)
  })

  it('fills missing keys from the defaults', () => {
    expect(normaliseModes({ think: true })).toEqual({ search: false, think: true, research: false })
  })

  it('research implies search', () => {
    expect(normaliseModes({ research: true })).toEqual({ search: true, think: false, research: true })
  })

  it('ignores a stored value that is not an object', () => {
    expect(normaliseModes('nope' as unknown as Partial<Modes>)).toEqual(DEFAULT_MODES)
  })
})

describe('modesSchema', () => {
  it('accepts partial objects and rejects non-booleans', () => {
    expect(modesSchema.parse({ search: true })).toEqual({ search: true })
    expect(() => modesSchema.parse({ search: 'yes' })).toThrow()
  })
})
```

Add `import type { Modes } from './chat.modes.js'` at the top of the test.

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run --project unit src/modules/chat/chat.modes.unit.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

```ts
import { z } from 'zod'

/**
 * The composer's three toggles.
 *
 * Stored on the session so they survive a reload, and stamped on every assistant message so
 * the transcript can say which modes produced a reply. `research` implies `search` — a research
 * turn is grounded by definition — and that rule lives here, once, rather than in each caller.
 */
export type Modes = { search: boolean; think: boolean; research: boolean }

export const DEFAULT_MODES: Modes = { search: false, think: false, research: false }

/** Partial on the wire: a client may PATCH one toggle at a time. */
export const modesSchema = z
  .object({
    search: z.boolean().optional(),
    think: z.boolean().optional(),
    research: z.boolean().optional(),
  })
  .strict()

export function normaliseModes(input: Partial<Modes> | null | undefined): Modes {
  const value = input && typeof input === 'object' && !Array.isArray(input) ? input : {}
  const research = value.research === true
  return {
    search: research || value.search === true,
    think: value.think === true,
    research,
  }
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run --project unit src/modules/chat/chat.modes.unit.test.ts`
Expected: 5 passed.

- [ ] **Step 5: Commit**

```bash
git add src/modules/chat/chat.modes.ts src/modules/chat/chat.modes.unit.test.ts
git commit -m "Define the composer modes and the research-implies-search rule

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 4: Session view gains the new fields

**Files:**
- Modify: `src/modules/chat/chat.types.ts`
- Test: `src/modules/chat/chat.types.unit.test.ts` (create)

**Interfaces:**
- Produces: `SESSION_COLUMNS` includes `pinnedAt`, `modes`, `planVersion`, `review`; `SessionRow` has the four fields; `chatSession` view has `pinnedAt: string | null`, `modes: Modes`, `planVersion: number`, `hasReview: boolean`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest'
import { toChatSession } from './chat.types.js'
import type { SessionRow } from './chat.types.js'

const row: SessionRow = {
  id: '5d0c2a1e-2c3b-4a5d-9e8f-0123456789ab',
  userId: '6d0c2a1e-2c3b-4a5d-9e8f-0123456789ab',
  title: 'Tutor marketplace',
  status: 'PLANNED',
  tier: 1,
  stack: 'nextjs-supabase',
  brief: { title: 'Tutor marketplace' },
  createdAt: new Date('2026-09-01T10:00:00Z'),
  lastMessageAt: new Date('2026-09-02T10:00:00Z'),
  pinnedAt: new Date('2026-09-02T11:00:00Z'),
  modes: { research: true },
  planVersion: 2,
  review: { markdown: '# Review', sources: [], planVersion: 2, createdAt: '2026-09-02T12:00:00Z' },
}

describe('toChatSession', () => {
  it('exposes pin, normalised modes, plan version and review presence', () => {
    const view = toChatSession(row, 8)
    expect(view.pinnedAt).toBe('2026-09-02T11:00:00.000Z')
    expect(view.modes).toEqual({ search: true, think: false, research: true })
    expect(view.planVersion).toBe(2)
    expect(view.hasReview).toBe(true)
    expect(view.messageCount).toBe(8)
  })

  it('handles rows from before the feature', () => {
    const view = toChatSession({ ...row, pinnedAt: null, modes: null, planVersion: 0, review: null }, 0)
    expect(view.pinnedAt).toBeNull()
    expect(view.modes).toEqual({ search: false, think: false, research: false })
    expect(view.hasReview).toBe(false)
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run --project unit src/modules/chat/chat.types.unit.test.ts`
Expected: FAIL — type errors / `pinnedAt` undefined on the view.

- [ ] **Step 3: Implement in `chat.types.ts`**

Add the import: `import { normaliseModes } from './chat.modes.js'` and `import type { Modes } from './chat.modes.js'`.

In `chatSession`'s zod object, after `messageCount: z.int(),` add:

```ts
    /** ISO time the founder pinned it, or null. Pinned sessions sort first. */
    pinnedAt: z.iso.datetime().nullable(),
    /** The sticky composer toggles, always fully populated. */
    modes: z.object({ search: z.boolean(), think: z.boolean(), research: z.boolean() }),
    /** 0 until a plan exists. */
    planVersion: z.int(),
    /** True once an automated CTO review has been written for the current plan. */
    hasReview: z.boolean(),
```

Extend `SESSION_COLUMNS` with `'pinnedAt', 'modes', 'planVersion', 'review'` and `SessionRow` with:

```ts
  pinnedAt: Date | null
  modes: unknown
  planVersion: number
  review: unknown
```

In `toChatSession`, after `messageCount,` add:

```ts
    pinnedAt: row.pinnedAt ? new Date(row.pinnedAt).toISOString() : null,
    modes: normaliseModes(row.modes as Partial<Modes> | null),
    planVersion: row.planVersion,
    hasReview: briefOf(row.review) !== null,
```

- [ ] **Step 4: Run the test and the typecheck**

Run: `npx vitest run --project unit src/modules/chat/chat.types.unit.test.ts && npm run typecheck`
Expected: 2 passed; typecheck clean (the repository selects `SESSION_COLUMNS`, which now exist in the generated `DB` type from Task 1).

- [ ] **Step 5: Commit**

```bash
git add src/modules/chat/chat.types.ts src/modules/chat/chat.types.unit.test.ts
git commit -m "Carry pin, modes, plan version and review on the session view

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5: Paginated, searchable session list

**Files:**
- Modify: `src/modules/chat/chat.schema.ts` (replace `listSessionsQuery`)
- Modify: `src/modules/chat/chat.repository.ts` (replace `listSessions`, add `countSessions`, `escapeLike`)
- Modify: `src/modules/chat/chat.service.ts:53-59` (`listSessions`)
- Modify: `src/modules/chat/chat.controller.ts:29-32` (`listSessions`)
- Modify: `src/modules/chat/chat.docs.ts` (the `/chat/sessions` GET registration)
- Test: `src/modules/chat/chat.repository.unit.test.ts` (create, for `escapeLike` and `sessionCursorOf`)

**Interfaces:**
- Consumes: `encodeCursor`/`decodeCursor` (Task 2), `SessionRow` with `pinnedAt` (Task 4).
- Produces: `GET /chat/sessions?limit&cursor&q&status` → `{ data: ChatSessionView[], meta: { nextCursor, total } }`. Service `listSessions(userId, query): Promise<{ items: ChatSessionView[]; nextCursor: string | null; total: number }>`. Repository `listSessionsPage(userId, opts)`, `countSessions(userId, opts)`, `sessionCursorSchema`, `sessionCursorOf(row)`.

- [ ] **Step 1: Write the failing unit test**

```ts
import { describe, expect, it } from 'vitest'
import { escapeLike, sessionCursorOf } from './chat.repository.js'

describe('escapeLike', () => {
  it('escapes the three LIKE metacharacters and wraps in wildcards', () => {
    expect(escapeLike('50%_off\\')).toBe('%50\\%\\_off\\\\%')
  })
})

describe('sessionCursorOf', () => {
  it('uses lastMessageAt when present, createdAt otherwise, and carries the pin', () => {
    const base = {
      id: '5d0c2a1e-2c3b-4a5d-9e8f-0123456789ab',
      createdAt: new Date('2026-09-01T00:00:00Z'),
      lastMessageAt: new Date('2026-09-02T00:00:00Z'),
      pinnedAt: null,
    }
    expect(sessionCursorOf(base)).toEqual({ p: null, t: '2026-09-02T00:00:00.000Z', id: base.id })
    expect(sessionCursorOf({ ...base, lastMessageAt: null, pinnedAt: new Date('2026-09-03T00:00:00Z') })).toEqual({
      p: '2026-09-03T00:00:00.000Z',
      t: '2026-09-01T00:00:00.000Z',
      id: base.id,
    })
  })
})
```

Note: importing `chat.repository.js` pulls in `core/db/index.js`, which builds a `pg.Pool` from `config` at import time. Check whether `src/modules/chat/chat.memory.unit.test.ts` already imports a repository; if importing the repository fails in the unit project because `DATABASE_URL` is missing, move `escapeLike` and `sessionCursorOf` into a new dependency-free file `src/modules/chat/chat.paging.ts` and import from there in both the repository and the test. Prefer that split from the start — it is cleaner.

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run --project unit src/modules/chat/chat.paging.unit.test.ts` (rename the test file to match the split)
Expected: FAIL — module not found.

- [ ] **Step 3: Create `src/modules/chat/chat.paging.ts`**

```ts
import { z } from 'zod'

/**
 * Paging helpers for the session list. Dependency-free so they can be unit tested without a
 * database handle being constructed at import time.
 */

/** The sort key of one row: pin time (or null), activity time, id. Base64url'd by the codec. */
export const sessionCursorSchema = z.object({
  p: z.iso.datetime().nullable(),
  t: z.iso.datetime(),
  id: z.uuid(),
})

export type SessionCursor = z.infer<typeof sessionCursorSchema>

export function sessionCursorOf(row: {
  id: string
  createdAt: Date
  lastMessageAt: Date | null
  pinnedAt: Date | null
}): SessionCursor {
  return {
    p: row.pinnedAt ? new Date(row.pinnedAt).toISOString() : null,
    t: new Date(row.lastMessageAt ?? row.createdAt).toISOString(),
    id: row.id,
  }
}

/**
 * A user-typed search term as a LIKE pattern.
 *
 * `%`, `_` and the escape character itself are literal in what a founder types, so they are
 * escaped; the wildcards wrap the whole term. Postgres's default ESCAPE is backslash.
 */
export function escapeLike(term: string): string {
  return `%${term.replace(/[\\%_]/g, m => `\\${m}`)}%`
}
```

- [ ] **Step 4: Run the unit test**

Run: `npx vitest run --project unit src/modules/chat/chat.paging.unit.test.ts`
Expected: 2 passed.

- [ ] **Step 5: Replace `listSessionsQuery` in `chat.schema.ts`**

```ts
/**
 * Keyset page params for the session list.
 *
 * `cursor` is the opaque sort key of the last row seen (see chat.paging.ts). `q` matches the
 * title or any message. `status` narrows to one state; the default hides ARCHIVED and `ALL`
 * shows everything, which is what the sessions table's filter needs.
 */
export const listSessionsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().max(400).optional(),
  q: z.string().trim().min(2).max(80).optional(),
  status: z.enum(['ACTIVE', 'PLANNED', 'ARCHIVED', 'ALL']).optional(),
})
```

Remove the old `includeArchived` field and its comment.

- [ ] **Step 6: Replace `listSessions` in `chat.repository.ts` and add `countSessions`**

Add imports at the top: `import { escapeLike } from './chat.paging.js'` and `import type { SessionCursor } from './chat.paging.js'`. Add `import type { SelectQueryBuilder } from 'kysely'` only if needed for the helper's type; otherwise let the helper take and return `typeof query` via a generic.

```ts
export type SessionListOptions = {
  limit: number
  cursor: SessionCursor | null
  q: string | null
  status: ChatSessionStatus | 'ALL' | null
}

/** The activity time every ordering and cursor comparison uses. One definition. */
const ACTIVITY = sql`COALESCE("ChatSession"."lastMessageAt", "ChatSession"."createdAt")`

/**
 * Filters shared by the page query and the count query, so `total` counts exactly the set the
 * pages walk. Cursor conditions are NOT filters — the count must ignore them.
 */
function applySessionFilters<Q extends { where: (...args: never[]) => Q }>(
  query: Q,
  userId: string,
  options: Pick<SessionListOptions, 'q' | 'status'>
): Q {
  let q = (query as unknown as ReturnType<typeof db.selectFrom<'ChatSession'>>).where('userId', '=', userId)

  if (options.status === null || options.status === undefined) {
    q = q.where('status', '!=', 'ARCHIVED')
  } else if (options.status !== 'ALL') {
    q = q.where('status', '=', options.status)
  }

  if (options.q) {
    const pattern = escapeLike(options.q)
    q = q.where(eb =>
      eb.or([
        eb('title', 'ilike', pattern),
        eb.exists(
          eb
            .selectFrom('ChatMessage')
            .select('ChatMessage.id')
            .whereRef('ChatMessage.sessionId', '=', 'ChatSession.id')
            .where('ChatMessage.content', 'ilike', pattern)
        ),
      ])
    )
  }

  return q as unknown as Q
}

/**
 * One page of sessions: pinned first, then most recent activity, id as the tie-break.
 *
 * Keyset rather than offset: a session that receives a message between two page loads moves
 * to the top, and an offset would then show one row twice and skip another. Comparing against
 * the last row's own sort key cannot do either.
 *
 * Fetches limit+1 so the caller knows whether a next page exists without a second query.
 */
export function listSessionsPage(userId: string, options: SessionListOptions, ex: Executor = db) {
  let query = applySessionFilters(ex.selectFrom('ChatSession').select(SESSION_COLUMNS), userId, options)

  const c = options.cursor
  if (c) {
    const t = new Date(c.t)
    if (c.p !== null) {
      const p = new Date(c.p)
      // Still inside the pinned block: later pins, then the same pin with older activity,
      // then everything unpinned.
      query = query.where(
        sql<boolean>`("ChatSession"."pinnedAt" IS NULL
          OR "ChatSession"."pinnedAt" < ${p}
          OR ("ChatSession"."pinnedAt" = ${p} AND (${ACTIVITY}, "ChatSession"."id") < (${t}, ${c.id}::uuid)))`
      )
    } else {
      query = query.where(
        sql<boolean>`("ChatSession"."pinnedAt" IS NULL
          AND (${ACTIVITY}, "ChatSession"."id") < (${t}, ${c.id}::uuid))`
      )
    }
  }

  return query
    .orderBy(sql`"ChatSession"."pinnedAt" DESC NULLS LAST`)
    .orderBy(ACTIVITY, 'desc')
    .orderBy('id', 'desc')
    .limit(options.limit + 1)
    .execute()
}

export async function countSessions(
  userId: string,
  options: Pick<SessionListOptions, 'q' | 'status'>,
  ex: Executor = db
): Promise<number> {
  const row = await applySessionFilters(
    ex.selectFrom('ChatSession').select(eb => eb.fn.countAll<string>().as('count')),
    userId,
    options
  ).executeTakeFirst()
  return Number(row?.count ?? 0)
}
```

If the generic `applySessionFilters` fights the type checker, write it twice (once for the select query, once for the count query) rather than casting; correctness beats cleverness here. Delete the old `listSessions`.

Also add to `SessionPatch`: `pinnedAt?: Date | null`, `modes?: unknown`, `planVersion?: number`, `review?: unknown`.

- [ ] **Step 7: Update the service and controller**

`chat.service.ts` — replace `listSessions`:

```ts
export type SessionPage = { items: ChatSessionView[]; nextCursor: string | null; total: number }

export async function listSessions(userId: string, query: ListSessionsQuery): Promise<SessionPage> {
  const options: repo.SessionListOptions = {
    limit: query.limit,
    cursor: decodeCursor(query.cursor, sessionCursorSchema),
    q: query.q ?? null,
    status: query.status ?? null,
  }
  const [rows, total] = await Promise.all([
    repo.listSessionsPage(userId, options),
    repo.countSessions(userId, options),
  ])

  const page = rows.slice(0, query.limit) as SessionRow[]
  const last = rows.length > query.limit ? page[page.length - 1] : null
  const counts = await repo.countMessagesBySession(page.map(r => r.id))

  return {
    items: page.map(row => toChatSession(row, counts.get(row.id) ?? 0)),
    nextCursor: last ? encodeCursor(sessionCursorOf(last)) : null,
    total,
  }
}
```

Add the imports: `import { decodeCursor, encodeCursor } from '../../core/http/cursor.js'` and `import { sessionCursorOf, sessionCursorSchema } from './chat.paging.js'`.

`chat.controller.ts` — replace `listSessions`:

```ts
export async function listSessions(req: Request, res: Response) {
  const query = listSessionsQuery.parse(req.query)
  const page = await service.listSessions(req.user!.sub, query)
  paginated(res, page.items, { nextCursor: page.nextCursor, total: page.total })
}
```

Import `paginated` from `../../core/http/response.js`.

`chat.docs.ts` — replace the `/chat/sessions` GET registration's `request.query` with `listSessionsQuery` (import it) and the 200 response with:

```ts
    200: jsonResponse(
      'One page of sessions: pinned first, then most recent activity. `meta.nextCursor` is null on the last page.',
      z.object({
        data: z.array(chatSession),
        meta: z.object({ nextCursor: z.string().nullable(), total: z.int() }),
      })
    ),
```

- [ ] **Step 8: Typecheck, lint, unit tests**

Run: `npm run typecheck && npm run lint && npm run test:unit`
Expected: all clean; every existing unit test still passes.

- [ ] **Step 9: Commit**

```bash
git add src/modules/chat/chat.paging.ts src/modules/chat/chat.paging.unit.test.ts src/modules/chat/chat.schema.ts src/modules/chat/chat.repository.ts src/modules/chat/chat.service.ts src/modules/chat/chat.controller.ts src/modules/chat/chat.docs.ts
git commit -m "Paginate and search the session list with a keyset cursor

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 6: Pin, modes and unarchive

**Files:**
- Modify: `src/modules/chat/chat.schema.ts` (`updateSessionBody`)
- Modify: `src/modules/chat/chat.repository.ts` (add `unarchiveSession`)
- Modify: `src/modules/chat/chat.service.ts` (`updateSession`, add `unarchiveSession`)
- Modify: `src/modules/chat/chat.controller.ts` (add `unarchiveSession`)
- Modify: `src/modules/chat/chat.routes.ts`, `chat.docs.ts`

**Interfaces:**
- Consumes: `modesSchema`, `normaliseModes` (Task 3); `SessionPatch.pinnedAt/modes` (Task 5).
- Produces: `PATCH /chat/sessions/:id { title?, pinned?, modes? }` → `ChatSessionView`; `POST /chat/sessions/:id/unarchive` → 204.

- [ ] **Step 1: Extend `updateSessionBody`**

```ts
export const updateSessionBody = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    /** true pins (sets pinnedAt to now), false unpins. */
    pinned: z.boolean().optional(),
    /** Partial: the composer PATCHes one toggle at a time. Merged over the stored value. */
    modes: modesSchema.optional(),
  })
  .refine(b => Object.values(b).some(v => v !== undefined), 'Nothing to update')
```

Import `modesSchema` from `./chat.modes.js`.

- [ ] **Step 2: Service `updateSession` merges modes and sets the pin**

Replace the body of `updateSession` after `await requireSession(...)`:

```ts
  const current = await requireSession(userId, sessionId)
  const patch: repo.SessionPatch = {}
  if (input.title !== undefined) patch.title = input.title
  if (input.pinned !== undefined) patch.pinnedAt = input.pinned ? new Date() : null
  if (input.modes !== undefined) {
    // Merge over what is stored, then normalise: a PATCH of { research: true } must also turn
    // search on, and a PATCH of { search: false } while research is on must not turn it off.
    const stored = normaliseModes(current.modes as Partial<Modes> | null)
    patch.modes = normaliseModes({ ...stored, ...input.modes })
  }

  const updated = await repo.updateSession(sessionId, userId, patch)
  if (!updated) throw new NotFoundError('Session not found')
  return toChatSession(updated as SessionRow, await repo.countMessages(sessionId))
```

Remove the now-duplicate first `await requireSession(userId, sessionId)` line. Import `normaliseModes` and `type Modes` from `./chat.modes.js`.

- [ ] **Step 3: Repository and service `unarchiveSession`**

Repository:

```ts
/**
 * Undo an archive. Returns to PLANNED when a plan exists, ACTIVE otherwise, so the status
 * keeps meaning what it meant before the founder archived it.
 */
export async function unarchiveSession(id: string, userId: string, ex: Executor = db): Promise<boolean> {
  const result = await ex
    .updateTable('ChatSession')
    .set({
      status: sql<ChatSessionStatus>`CASE WHEN "brief" IS NOT NULL THEN 'PLANNED'::"ChatSessionStatus" ELSE 'ACTIVE'::"ChatSessionStatus" END`,
      updatedAt: new Date(),
    })
    .where('id', '=', id)
    .where('userId', '=', userId)
    .where('status', '=', 'ARCHIVED')
    .executeTakeFirst()
  return Number(result.numUpdatedRows) === 1
}
```

Service:

```ts
export async function unarchiveSession(userId: string, sessionId: string): Promise<void> {
  const restored = await repo.unarchiveSession(sessionId, userId)
  if (!restored) throw new NotFoundError('Session not found')
}
```

Controller:

```ts
export async function unarchiveSession(req: Request, res: Response) {
  const { id } = sessionIdParam.parse(req.params)
  await service.unarchiveSession(req.user!.sub, id)
  noContent(res)
}
```

Route, directly under the archive line: `chatRouter.post('/sessions/:id/unarchive', requireAuth, controller.unarchiveSession)`.

Docs: register `post /chat/sessions/{id}/unarchive` (204, errors 401/404) next to the archive registration, and make sure the PATCH registration's body uses `updateSessionBody` so the new fields appear.

- [ ] **Step 4: Typecheck, lint, unit tests**

Run: `npm run typecheck && npm run lint && npm run test:unit`
Expected: clean.

- [ ] **Step 5: Commit**

```bash
git add src/modules/chat
git commit -m "Pin, persist composer modes, and unarchive a session

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 7: Step grouping for projects

**Files:**
- Create: `src/modules/projects/projects.steps.ts`
- Test: `src/modules/projects/projects.steps.unit.test.ts`

**Interfaces:**
- Produces: `type StepView = { stepId, state, source, detail, updatedAt: string }`, `JOURNEY_ORDER`, `groupSteps(steps: StepView[]): { journey: StepView[]; gates: { gate: string; steps: StepView[] }[] }`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest'
import { groupSteps } from './projects.steps.js'
import type { StepView } from './projects.steps.js'

const step = (stepId: string): StepView => ({
  stepId,
  state: 'DONE',
  source: 'VERIFIED',
  detail: null,
  updatedAt: '2026-09-02T00:00:00.000Z',
})

describe('groupSteps', () => {
  it('orders the journey canonically regardless of input order', () => {
    const { journey } = groupSteps([step('journey.localhost'), step('journey.installed')])
    expect(journey.map(s => s.stepId)).toEqual(['journey.installed', 'journey.localhost'])
  })

  it('groups gate steps by their gate segment and sorts within', () => {
    const { gates } = groupSteps([step('t1sb.sec.rls.03'), step('t1sb.data.01'), step('t1sb.sec.auth.01')])
    expect(gates.map(g => g.gate)).toEqual(['data', 'sec'])
    expect(gates[1]!.steps.map(s => s.stepId)).toEqual(['t1sb.sec.auth.01', 't1sb.sec.rls.03'])
  })

  it('puts a step with no namespace in an "other" gate', () => {
    expect(groupSteps([step('custom')]).gates).toEqual([{ gate: 'other', steps: [step('custom')] }])
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run --project unit src/modules/projects/projects.steps.unit.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

```ts
/**
 * How the dashboard reads a project's steps.
 *
 * Step ids are namespaced by the CLI: `journey.*` is the four-step install-to-live path every
 * project walks, and `<kit>.<gate>.<check>` are the per-module checklist gates. The backend
 * accepts any id (the CLI owns the vocabulary), so grouping happens at read time.
 */
export type StepView = {
  stepId: string
  state: string
  source: string
  detail: string | null
  updatedAt: string
}

/** The journey in the order a founder walks it. Mirrors the CLI and the dashboard. */
export const JOURNEY_ORDER = [
  'journey.installed',
  'journey.dependencies',
  'journey.localhost',
  'journey.deployed',
] as const

export function groupSteps(steps: StepView[]): {
  journey: StepView[]
  gates: { gate: string; steps: StepView[] }[]
} {
  const journey = steps
    .filter(s => s.stepId.startsWith('journey.'))
    .sort((a, b) => rank(a.stepId) - rank(b.stepId))

  const byGate = new Map<string, StepView[]>()
  for (const s of steps) {
    if (s.stepId.startsWith('journey.')) continue
    const parts = s.stepId.split('.')
    const gate = parts.length >= 3 ? parts[1]! : 'other'
    const list = byGate.get(gate) ?? []
    list.push(s)
    byGate.set(gate, list)
  }

  const gates = [...byGate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([gate, list]) => ({ gate, steps: list.sort((a, b) => a.stepId.localeCompare(b.stepId)) }))

  return { journey, gates }
}

function rank(stepId: string): number {
  const i = (JOURNEY_ORDER as readonly string[]).indexOf(stepId)
  return i === -1 ? JOURNEY_ORDER.length : i
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run --project unit src/modules/projects/projects.steps.unit.test.ts`
Expected: 3 passed.

- [ ] **Step 5: Commit**

```bash
git add src/modules/projects/projects.steps.ts src/modules/projects/projects.steps.unit.test.ts
git commit -m "Group project steps into the journey and the gates

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 8: Projects list pagination, detail, and project-scoped install tokens

**Files:**
- Modify: `src/core/auth/jwt.ts:44-76` (`InstallClaims`, `signInstallToken`, `verifyInstallToken`)
- Modify: `src/modules/projects/projects.schema.ts` (add `listProjectsQuery`, `projectIdParam`, `projectCursorSchema`)
- Modify: `src/modules/projects/projects.repository.ts` (add `listProjectsPage`, `countProjects`, `findProjectOwned`, `findProjectById`, `replaceReportKey`)
- Modify: `src/modules/projects/projects.service.ts` (paged list, `getProject`, `issueProjectInstallToken`, `rotateReportKey`)
- Modify: `src/modules/projects/projects.controller.ts`, `projects.routes.ts`
- Create: `src/modules/projects/projects.docs.ts`; modify `src/modules/router.ts` to import it
- Modify: `src/modules/chat/chat.service.ts:340-372` (`getPlanForInstall` honours `pid`)

**Interfaces:**
- Consumes: cursor codec (Task 2), `groupSteps` (Task 7), `SESSION_COLUMNS` (Task 4).
- Produces: `GET /projects?limit&cursor` → `{ data: ProjectView[], meta }`; `GET /projects/:id` → `ProjectDetailView`; `POST /projects/:id/install-token` → `{ token, expiresAt }`; `InstallClaims = { sub: string; pid?: string }`.

- [ ] **Step 1: `jwt.ts` — the `pid` claim**

Replace `InstallClaims`, `signInstallToken`, `verifyInstallToken`:

```ts
export type InstallClaims = {
  /** The chat session whose plan this token may read. */
  sub: string
  /**
   * The project to reinstall into, when the token was minted from a project rather than a
   * session. The plan read then reuses that Project row (rotating its report key) instead of
   * registering a new one, so a second machine continues the same progress history.
   */
  pid?: string
}

export function signInstallToken(claims: InstallClaims): Promise<string> {
  const jwt = new SignJWT(claims.pid ? { typ: 'install', pid: claims.pid } : { typ: 'install' })
    .setProtectedHeader({ alg: ALG })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime('24h')
  return jwt.sign(refreshSecret)
}

export async function verifyInstallToken(token: string): Promise<InstallClaims> {
  try {
    const { payload } = await jwtVerify(token, refreshSecret, { algorithms: [ALG] })
    if (payload.typ !== 'install' || typeof payload.sub !== 'string') {
      throw new UnauthorizedError('Invalid install token')
    }
    return typeof payload.pid === 'string' ? { sub: payload.sub, pid: payload.pid } : { sub: payload.sub }
  } catch {
    throw new UnauthorizedError('This install link has expired. Copy the command again.')
  }
}
```

Keep the existing doc comments above the type and the function.

- [ ] **Step 2: Schema additions**

```ts
export const projectIdParam = z.object({ id: z.uuid('That is not a valid project id') })

export const listProjectsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().max(400).optional(),
})

/** Sort key of one project row: createdAt desc, id desc. */
export const projectCursorSchema = z.object({ t: z.iso.datetime(), id: z.uuid() })
export type ProjectCursor = z.infer<typeof projectCursorSchema>
```

- [ ] **Step 3: Repository additions**

```ts
export function listProjectsPage(
  userId: string,
  options: { limit: number; cursor: ProjectCursor | null },
  ex: Executor = db
) {
  let query = ex
    .selectFrom('Project')
    .select(PROJECT_COLUMNS)
    .where('userId', '=', userId)
    .where('revokedAt', 'is', null)

  if (options.cursor) {
    const t = new Date(options.cursor.t)
    query = query.where(sql<boolean>`("Project"."createdAt", "Project"."id") < (${t}, ${options.cursor.id}::uuid)`)
  }

  return query.orderBy('createdAt', 'desc').orderBy('id', 'desc').limit(options.limit + 1).execute()
}

export async function countProjects(userId: string, ex: Executor = db): Promise<number> {
  const row = await ex
    .selectFrom('Project')
    .select(eb => eb.fn.countAll<string>().as('count'))
    .where('userId', '=', userId)
    .where('revokedAt', 'is', null)
    .executeTakeFirst()
  return Number(row?.count ?? 0)
}

/** Owner-scoped single lookup. */
export function findProjectOwned(id: string, userId: string, ex: Executor = db) {
  return ex
    .selectFrom('Project')
    .select(PROJECT_COLUMNS)
    .where('id', '=', id)
    .where('userId', '=', userId)
    .where('revokedAt', 'is', null)
    .executeTakeFirst()
}

/**
 * Unscoped lookup for the ONE caller that has already proved its right: the install-token plan
 * read, where the token names the project. Named apart from `findProjectOwned` on purpose.
 */
export function findProjectById(id: string, ex: Executor = db) {
  return ex.selectFrom('Project').select(PROJECT_COLUMNS).where('id', '=', id).where('revokedAt', 'is', null).executeTakeFirst()
}

/** Swap the report key. The old plaintext stops working the moment this commits. */
export function replaceReportKey(
  id: string,
  next: { reportKeyHash: string; reportKeyPrefix: string; cliVersion: string | null },
  ex: Executor = db
) {
  return ex
    .updateTable('Project')
    .set({
      reportKeyHash: next.reportKeyHash,
      reportKeyPrefix: next.reportKeyPrefix,
      lastSeenAt: new Date(),
      ...(next.cliVersion !== null ? { cliVersion: next.cliVersion } : {}),
    })
    .where('id', '=', id)
    .execute()
}
```

Import `sql` from `kysely` and `type ProjectCursor` from `./projects.schema.js`.

- [ ] **Step 4: Service additions and changes**

Add imports: `decodeCursor`, `encodeCursor` from `../../core/http/cursor.js`; `projectCursorSchema` from `./projects.schema.js`; `groupSteps`, `type StepView` from `./projects.steps.js`; `signInstallToken` from `../../core/auth/jwt.js`; `findSession as findChatSession` from `../chat/chat.repository.js`; `NotFoundError` from errors.

Replace `listProjects` with a paged version and add the rest:

```ts
export type ProjectPage = { items: ProjectView[]; nextCursor: string | null; total: number }

export async function listProjects(
  userId: string,
  query: { limit: number; cursor?: string }
): Promise<ProjectPage> {
  const cursor = decodeCursor(query.cursor, projectCursorSchema)
  const [rows, total] = await Promise.all([
    repo.listProjectsPage(userId, { limit: query.limit, cursor }),
    repo.countProjects(userId),
  ])
  const page = rows.slice(0, query.limit)
  const last = rows.length > query.limit ? page[page.length - 1]! : null
  const steps = await repo.listStepsForProjects(page.map(p => p.id))

  const byProject = new Map<string, ProjectView['steps']>()
  for (const step of steps) {
    const list = byProject.get(step.projectId) ?? []
    list.push({ stepId: step.stepId, state: step.state, source: step.source, detail: step.detail })
    byProject.set(step.projectId, list)
  }

  return {
    items: page.map(p => toProjectView(p, byProject.get(p.id) ?? [])),
    nextCursor: last ? encodeCursor({ t: new Date(last.createdAt).toISOString(), id: last.id }) : null,
    total,
  }
}

function toProjectView(p: Awaited<ReturnType<typeof repo.findProjectById>> & object, steps: ProjectView['steps']): ProjectView {
  return {
    id: p.id,
    name: p.name,
    kit: p.kit,
    tier: p.tier,
    stack: p.stack,
    createdAt: new Date(p.createdAt).toISOString(),
    lastSeenAt: p.lastSeenAt ? new Date(p.lastSeenAt).toISOString() : null,
    steps,
  }
}

export type ProjectDetailView = ProjectView & {
  session: { id: string; title: string; planVersion: number }
  plan: Record<string, unknown> | null
  journey: StepView[]
  gates: { gate: string; steps: StepView[] }[]
  reportKeyPrefix: string
}

export async function getProject(userId: string, projectId: string): Promise<ProjectDetailView> {
  const project = await repo.findProjectOwned(projectId, userId)
  if (!project) throw new NotFoundError('Project not found')

  const [session, steps] = await Promise.all([
    findChatSession(project.sessionId, userId),
    repo.listSteps(project.id),
  ])
  if (!session) throw new NotFoundError('Project not found')

  const views: StepView[] = steps.map(s => ({
    stepId: s.stepId,
    state: s.state,
    source: s.source,
    detail: s.detail,
    updatedAt: new Date(s.updatedAt).toISOString(),
  }))
  const brief = session.brief
  const plan = brief && typeof brief === 'object' && !Array.isArray(brief) ? (brief as Record<string, unknown>) : null

  return {
    ...toProjectView(project, views.map(({ updatedAt: _u, ...rest }) => rest)),
    session: { id: session.id, title: session.title, planVersion: session.planVersion },
    plan,
    ...groupSteps(views),
    reportKeyPrefix: project.reportKeyPrefix,
  }
}

/** A reinstall token: names the session AND the project, so the plan read reuses the row. */
export async function issueProjectInstallToken(
  userId: string,
  projectId: string
): Promise<{ token: string; expiresAt: string }> {
  const project = await repo.findProjectOwned(projectId, userId)
  if (!project) throw new NotFoundError('Project not found')
  const token = await signInstallToken({ sub: project.sessionId, pid: project.id })
  return { token, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() }
}

/**
 * Reinstall: keep the Project row, issue a fresh report key.
 *
 * Called by the plan read when the token carries `pid`. Rotating rather than reusing means the
 * old `.mesa/local.json` on the first machine stops reporting — which is what a founder who
 * moved machines expects, and what a founder who leaked the key needs.
 */
export async function rotateReportKey(
  projectId: string,
  cliVersion: string | null
): Promise<{ projectId: string; reportKey: string }> {
  const reportKey = generateReportKey()
  await repo.replaceReportKey(projectId, {
    reportKeyHash: hashReportKey(reportKey),
    reportKeyPrefix: reportKey.slice(0, 14),
    cliVersion,
  })
  logger.info({ projectId }, 'projects: report key rotated for reinstall')
  return { projectId, reportKey }
}
```

If `toProjectView`'s parameter type is awkward, declare `type ProjectRow = { id: string; name: string; kit: string; tier: number; stack: string; createdAt: Date; lastSeenAt: Date | null; reportKeyPrefix: string }` in the repository, export it, and use it.

- [ ] **Step 5: Controller, routes, docs, router**

Controller:

```ts
export async function list(req: Request, res: Response) {
  const query = listProjectsQuery.parse(req.query)
  const page = await service.listProjects(req.user!.sub, query)
  paginated(res, page.items, { nextCursor: page.nextCursor, total: page.total })
}

export async function get(req: Request, res: Response) {
  const { id } = projectIdParam.parse(req.params)
  ok(res, await service.getProject(req.user!.sub, id))
}

export async function installToken(req: Request, res: Response) {
  const { id } = projectIdParam.parse(req.params)
  ok(res, await service.issueProjectInstallToken(req.user!.sub, id))
}
```

Routes (keep `/progress` before `/:id` so the literal path wins):

```ts
projectsRouter.get('/', requireAuth, controller.list)
projectsRouter.post('/progress', makeRateLimit({ windowMs: 60_000, limit: 30 }), controller.report)
projectsRouter.get('/:id', requireAuth, controller.get)
projectsRouter.post('/:id/install-token', requireAuth, controller.installToken)
```

Create `projects.docs.ts` following `chat.docs.ts`'s helpers, registering the four paths with tag `['Projects']`, and add `import './projects/projects.docs.js'` to `src/modules/router.ts` beside the chat docs import. Register a `Project` schema in the registry with the `ProjectView` fields and a `ProjectDetail` that extends it.

- [ ] **Step 6: `getPlanForInstall` honours `pid`**

In `chat.service.ts`, replace the `registerProject` block:

```ts
  let registration: { projectId: string; reportKey: string }
  if (claims.pid) {
    // A reinstall. The project must belong to the session the token names — the token is
    // signed, but the check costs one read and closes the door on a mismatched pair.
    const project = await findProjectById(claims.pid)
    if (!project || project.sessionId !== session.id) throw new NotFoundError('Project not found')
    registration = await rotateReportKey(project.id, install.cliVersion)
  } else {
    registration = await registerProject({ userId: session.userId, sessionId: session.id, ...install })
  }

  return { plan, planMarkdown: renderPlanMarkdown(plan), ...registration }
```

`planMarkdown` and `renderPlanMarkdown` arrive in Task 9; for this task return `{ plan, ...registration }` and let Task 9 add the markdown. Import `findProjectById` from `../projects/projects.repository.js` and `rotateReportKey` from `../projects/projects.service.js`.

- [ ] **Step 7: Typecheck, lint, unit tests**

Run: `npm run typecheck && npm run lint && npm run test:unit`
Expected: clean.

- [ ] **Step 8: Commit**

```bash
git add src/core/auth/jwt.ts src/modules/projects src/modules/router.ts src/modules/chat/chat.service.ts
git commit -m "Page and detail the projects list; reinstall with a project-scoped token

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 9: The plan markdown renderer and endpoint

**Files:**
- Create: `src/modules/chat/chat.plan.markdown.ts`
- Test: `src/modules/chat/chat.plan.markdown.unit.test.ts`
- Modify: `chat.service.ts` (`getPlanForInstall` returns `planMarkdown`; add `getPlanMarkdown`), `chat.controller.ts`, `chat.routes.ts`, `chat.docs.ts`

**Interfaces:**
- Produces: `renderPlanMarkdown(plan: Record<string, unknown>, extras?: { version?: number; sources?: Source[]; review?: { markdown: string; sources?: Source[] } }): string`; `type Source = { n: number; title: string; url: string; domain: string }`; `GET /chat/sessions/:id/plan.md` → `text/markdown`; install reply gains `planMarkdown`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest'
import { renderPlanMarkdown } from './chat.plan.markdown.js'

const plan = {
  title: 'Tutor marketplace',
  businessSummary: 'Parents find vetted home tutors in Bengaluru.',
  coreOutcome: 'A parent books a first lesson within a day.',
  stack: 'nextjs-supabase',
  tier: 1,
  formFactor: 'web',
  buildEstimateDays: 18,
  stackReason: 'One codebase, hosted auth, no ops.',
  p0: [{ feature: 'Tutor profiles', why: 'Nothing to book without them' }],
  p1: [{ feature: 'Payments', why: 'Cash works for the first ten' }],
  p2: [{ feature: 'Reviews' }],
  firstMilestone: 'Five real bookings.',
}

describe('renderPlanMarkdown', () => {
  it('renders the CLI-compatible document', () => {
    const md = renderPlanMarkdown(plan)
    expect(md).toContain('# Tutor marketplace')
    expect(md).toContain('**The one thing it must do:** A parent books a first lesson within a day.')
    expect(md).toContain('- **Stack:** nextjs-supabase (already scaffolded)')
    expect(md).toContain('## Build this — and only this')
    expect(md).toContain('- **Tutor profiles** — Nothing to book without them')
    expect(md).toContain('## Do not build these yet')
    expect(md).toContain('- **Reviews**')
    expect(md).toContain('## First milestone')
    expect(md).not.toMatch(/\n{3,}/)
  })

  it('appends the review and the sources when given', () => {
    const md = renderPlanMarkdown(plan, {
      version: 3,
      sources: [{ n: 1, title: 'Supabase pricing', url: 'https://supabase.com/pricing', domain: 'supabase.com' }],
      review: { markdown: 'Competitors exist [1].' },
    })
    expect(md).toContain('_Plan version 3_')
    expect(md).toContain('## CTO review')
    expect(md).toContain('Competitors exist [1].')
    expect(md).toContain('## Sources')
    expect(md).toContain('1. [Supabase pricing](https://supabase.com/pricing) — supabase.com')
  })

  it('never throws on an empty plan', () => {
    expect(renderPlanMarkdown({})).toContain('# Build plan')
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run --project unit src/modules/chat/chat.plan.markdown.unit.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

Port the `list`, `section`, `str` helpers and `renderPlanMarkdown` body verbatim from `ai_cto_npx/packages/mesa-ai-cto/src/lib/plan.ts` lines 98–172, then extend:

```ts
export type Source = { n: number; title: string; url: string; domain: string }

export type PlanExtras = {
  version?: number
  sources?: Source[]
  review?: { markdown: string; sources?: Source[] }
}

/**
 * The plan as markdown. ONE renderer: the dashboard's document page, the `plan.md` download
 * and the CLI's `plan.md` all come from here, so a founder never sees two plans that differ.
 *
 * Ported from the CLI, which keeps a copy only as a fallback for an old API.
 */
export function renderPlanMarkdown(plan: Record<string, unknown>, extras: PlanExtras = {}): string {
  const out: string[] = []
  // ... the ported body, up to and including the "First milestone" section ...

  if (extras.review) {
    out.push(...section('CTO review', [extras.review.markdown.trim()]))
  }

  const sources = dedupeSources([...(extras.sources ?? []), ...(extras.review?.sources ?? [])])
  if (sources.length > 0) {
    out.push(...section('Sources', sources.map(s => `${s.n}. [${s.title}](${s.url}) — ${s.domain}`)))
  }

  out.push('---', '')
  if (typeof extras.version === 'number') out.push(`_Plan version ${extras.version}_`, '')
  out.push('_Written by mesa-ai-cto from your AI CTO session. Re-run the command to refresh it._', '')

  return out.join('\n').replace(/\n{3,}/g, '\n\n')
}

function dedupeSources(sources: Source[]): Source[] {
  const seen = new Set<string>()
  return sources.filter(s => (seen.has(s.url) ? false : (seen.add(s.url), true)))
}
```

Move the trailing `---` / footer lines out of the ported body so they are emitted once, after the optional sections.

- [ ] **Step 4: Run the test**

Run: `npx vitest run --project unit src/modules/chat/chat.plan.markdown.unit.test.ts`
Expected: 3 passed.

- [ ] **Step 5: Wire the endpoint and the install reply**

Service:

```ts
/** The current plan as markdown, for the document page and the download. */
export async function getPlanMarkdown(userId: string, sessionId: string): Promise<string> {
  const session = await requireSession(userId, sessionId)
  const plan = session.brief as Record<string, unknown> | null
  if (!plan || Object.keys(plan).length === 0) throw new NotFoundError('That session has no plan yet')
  const review = session.review as { markdown: string; sources?: Source[] } | null
  return renderPlanMarkdown(plan, {
    version: session.planVersion,
    ...(review && typeof review.markdown === 'string' ? { review } : {}),
  })
}
```

In `getPlanForInstall`, change the return to `return { plan, planMarkdown: renderPlanMarkdown(plan, { version: session.planVersion }), ...registration }` and widen the declared return type with `planMarkdown: string`.

Controller:

```ts
export async function planMarkdown(req: Request, res: Response) {
  const { id } = sessionIdParam.parse(req.params)
  const markdown = await service.getPlanMarkdown(req.user!.sub, id)
  res.status(200).type('text/markdown; charset=utf-8').set('content-disposition', 'inline; filename="plan.md"').send(markdown)
}
```

Route, after `getSession`: `chatRouter.get('/sessions/:id/plan.md', requireAuth, controller.planMarkdown)`.

Docs: register `get /chat/sessions/{id}/plan.md` with a `text/markdown` 200 response (`content: { 'text/markdown': { schema: z.string() } }`) and errors 401/404.

- [ ] **Step 6: Typecheck, lint, unit tests**

Run: `npm run typecheck && npm run lint && npm run test:unit`
Expected: clean.

- [ ] **Step 7: Commit**

```bash
git add src/modules/chat
git commit -m "Render the plan as markdown on the backend and serve it

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 10: CLI prefers the backend's markdown

**Files:**
- Modify: `src/lib/plan.ts` (`PlanFetch`, `fetchPlan`)
- Modify: `src/commands/init.ts:211-221`
- Create: `test/plan.test.ts`

**Interfaces:**
- Consumes: install reply `{ plan, planMarkdown?, projectId, reportKey }`.
- Produces: `PlanFetch` ok variant gains `planMarkdown: string | null`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { fetchPlan } from "../src/lib/plan.js";

const facts = { name: "acme", kit: "tier-1-nextjs-supabase", tier: 1, stack: "nextjs-supabase", cliVersion: "0.2.0" };

function stub(body: unknown, status = 200): typeof fetch {
  return (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
}

describe("fetchPlan", () => {
  it("carries the backend's markdown when it is present", async () => {
    const result = await fetchPlan("tok", facts, {
      fetch: stub({ data: { plan: { title: "Acme" }, planMarkdown: "# Acme\n", projectId: "p1", reportKey: "mesa_r_x" } }),
      api: "http://localhost:4000/api/v1",
    });
    expect(result).toEqual({ kind: "ok", plan: { title: "Acme" }, planMarkdown: "# Acme\n", projectId: "p1", reportKey: "mesa_r_x" });
  });

  it("still works against an API that does not send markdown", async () => {
    const result = await fetchPlan("tok", facts, {
      fetch: stub({ data: { plan: { title: "Acme" }, projectId: "p1", reportKey: "mesa_r_x" } }),
      api: "http://localhost:4000/api/v1",
    });
    expect(result.kind).toBe("ok");
    if (result.kind === "ok") expect(result.planMarkdown).toBeNull();
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npm test -- test/plan.test.ts`
Expected: FAIL — `planMarkdown` missing from the ok result.

- [ ] **Step 3: Implement**

In `plan.ts`: `PlanFetch` ok variant becomes `{ kind: "ok"; plan: Record<string, unknown>; planMarkdown: string | null; projectId: string; reportKey: string }`. In `fetchPlan`, read `planMarkdown` from `body?.data` (type it as `planMarkdown?: string`) and return `planMarkdown: typeof planMarkdown === "string" && planMarkdown.trim().length > 0 ? planMarkdown : null`.

In `init.ts` line 220, replace `renderPlanMarkdown(fetched.plan)` with `fetched.planMarkdown ?? renderPlanMarkdown(fetched.plan)` and update the header comment (lines 20–23) to say the plan endpoint exists and the backend's markdown is preferred, the local renderer being the fallback for an older API.

- [ ] **Step 4: Run the whole CLI suite**

Run: `npm test`
Expected: all pass, including `init.test.ts`.

- [ ] **Step 5: Commit**

```bash
git add src/lib/plan.ts src/commands/init.ts test/plan.test.ts
git commit -m "Write plan.md from the backend's renderer when the API sends it

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 11: Frontend API client on the new envelope

**Files:**
- Modify: `src/lib/chat/api.ts`
- Modify: `src/app/dashboard/layout.tsx:37,44`, `src/app/dashboard/page.tsx:37`, `src/app/dashboard/plan/page.tsx:28-32`, `src/app/dashboard/projects/page.tsx:39`
- Modify: `src/app/api/chat/sessions/route.ts` (add `GET`)

**Interfaces:**
- Consumes: backend endpoints from Tasks 5, 6, 8, 9.
- Produces (server-only client): `type Page<T> = { items: T[]; nextCursor: string | null; total: number }`; `listSessions(params?: { limit?: number; cursor?: string; q?: string; status?: "ACTIVE" | "PLANNED" | "ARCHIVED" | "ALL" }): Promise<Page<ChatSession>>`; `unarchiveSession(id)`, `pinSession(id, pinned)`, `updateModes(id, modes)`, `getPlanMarkdown(id)`, `listProjects(params?: { limit?; cursor? }): Promise<Page<Project>>`, `getProject(id): Promise<ProjectDetail>`, `projectInstallToken(id): Promise<{ token; expiresAt }>`. `ChatSession` gains `pinnedAt`, `modes`, `planVersion`, `hasReview`. Route handler `GET /api/chat/sessions?cursor&q&status&limit` → the `Page<ChatSession>` JSON.

- [ ] **Step 1: Types and the paged call**

In `api.ts`, add after `ChatStats`:

```ts
export type Modes = { search: boolean; think: boolean; research: boolean };

export type Page<T> = { items: T[]; nextCursor: string | null; total: number };

type PagedEnvelope<T> =
  | { data: T[]; meta?: { nextCursor?: string | null; total?: number } }
  | { error: { code: string; message: string; details?: unknown } };
```

Extend `ChatSession` with:

```ts
  pinnedAt: string | null;
  modes: Modes;
  planVersion: number;
  hasReview: boolean;
```

Refactor `call` so the fetch-and-error part is a shared `request(path, init)` returning the parsed body, then:

```ts
async function callPaged<T>(path: string): Promise<Page<T>> {
  const body = await request<PagedEnvelope<T>>(path);
  if ("error" in body) throw toApiError(body.error, path);
  return {
    items: body.data,
    nextCursor: body.meta?.nextCursor ?? null,
    total: body.meta?.total ?? body.data.length,
  };
}
```

Keep the existing logging and `ApiError` construction inside `request`/`toApiError` exactly as they are today (status + code only, never the body).

- [ ] **Step 2: Replace `listSessions` and add the new calls**

```ts
export type SessionListParams = {
  limit?: number;
  cursor?: string;
  q?: string;
  status?: "ACTIVE" | "PLANNED" | "ARCHIVED" | "ALL";
};

/**
 * One page of the founder's sessions, pinned first.
 *
 * Call it with NO params from the layout and the pages beneath it: Next dedupes identical
 * URLs within one render, so the shell and the page share a single backend request. Pass
 * params only from client-driven fetches (later pages, search).
 */
export function listSessions(params: SessionListParams = {}): Promise<Page<ChatSession>> {
  const search = new URLSearchParams({ limit: String(params.limit ?? 20) });
  if (params.cursor) search.set("cursor", params.cursor);
  if (params.q) search.set("q", params.q);
  if (params.status) search.set("status", params.status);
  return callPaged<ChatSession>(`/chat/sessions?${search.toString()}`);
}

export function unarchiveSession(id: string): Promise<void> {
  return call<void>(`/chat/sessions/${id}/unarchive`, { method: "POST" });
}

export function pinSession(id: string, pinned: boolean): Promise<ChatSession> {
  return call<ChatSession>(`/chat/sessions/${id}`, { method: "PATCH", body: JSON.stringify({ pinned }) });
}

export function updateModes(id: string, modes: Partial<Modes>): Promise<ChatSession> {
  return call<ChatSession>(`/chat/sessions/${id}`, { method: "PATCH", body: JSON.stringify({ modes }) });
}

/** The plan as markdown — the same text the CLI writes to plan.md. */
export async function getPlanMarkdown(id: string): Promise<string> {
  const token = await accessToken();
  const response = await fetch(`${apiBaseUrl()}/chat/sessions/${id}/plan.md`, {
    headers: { authorization: `Bearer ${token}`, accept: "text/markdown" },
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError("NOT_FOUND", "That session has no plan yet.", response.status);
  return response.text();
}
```

Projects:

```ts
export type ProjectStep = Project["steps"][number] & { updatedAt: string };

export type ProjectDetail = Project & {
  session: { id: string; title: string; planVersion: number };
  plan: BuildPlan | null;
  journey: ProjectStep[];
  gates: { gate: string; steps: ProjectStep[] }[];
  reportKeyPrefix: string;
};

export async function listProjects(params: { limit?: number; cursor?: string } = {}): Promise<Page<Project>> {
  const search = new URLSearchParams({ limit: String(params.limit ?? 20) });
  if (params.cursor) search.set("cursor", params.cursor);
  try {
    return await callPaged<Project>(`/projects?${search.toString()}`);
  } catch {
    return { items: [], nextCursor: null, total: 0 };
  }
}

export function getProject(id: string): Promise<ProjectDetail> {
  return call<ProjectDetail>(`/projects/${id}`);
}

export function projectInstallToken(id: string): Promise<{ token: string; expiresAt: string }> {
  return call<{ token: string; expiresAt: string }>(`/projects/${id}/install-token`, { method: "POST" });
}
```

- [ ] **Step 3: Update the four callers**

- `layout.tsx`: `const sessions = await listSessions().then(p => p.items).catch(() => [])` and keep `<AppSidebar sessions={sessions.slice(0, 12)} />` (Phase 2 replaces the sidebar; this keeps today's one working).
- `dashboard/page.tsx` line 37: `listSessions().then(p => p.items).catch(() => [])`.
- `plan/page.tsx`: `let sessions: ChatSession[] = []` (import the type) and `sessions = (await listSessions()).items`.
- `projects/page.tsx`: `const projects = (await listProjects()).items`.

- [ ] **Step 4: Add `GET` to `src/app/api/chat/sessions/route.ts`**

```ts
/**
 * Later pages and searches for the session rail. The first page is server-rendered by the
 * layout; this exists so the client can ask for more without holding the backend token.
 */
export async function GET(request: NextRequest): Promise<Response> {
  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  try {
    const page = await listSessions({
      limit: Number(url.searchParams.get("limit") ?? 20) || 20,
      cursor: url.searchParams.get("cursor") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      status: status === "ACTIVE" || status === "PLANNED" || status === "ARCHIVED" || status === "ALL" ? status : undefined,
    });
    return Response.json(page);
  } catch (error) {
    if (error instanceof ApiError) return errorResponse(error.code, error.message, error.status || 502);
    return errorResponse("UPSTREAM_ERROR", "Could not load sessions.", 502);
  }
}
```

Import `listSessions` alongside the existing imports.

- [ ] **Step 5: Typecheck and tests**

Run: `npx tsc --noEmit && npm test`
Expected: clean; the existing 46+ tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/lib/chat/api.ts src/app/dashboard/layout.tsx src/app/dashboard/page.tsx src/app/dashboard/plan/page.tsx src/app/dashboard/projects/page.tsx src/app/api/chat/sessions/route.ts
git commit -m "Read sessions and projects as pages; add the client calls Phase 2 needs

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 12: Verify the native Gemini SDK against the configured model

**Files:**
- Modify: `package.json` (add `@google/genai`, add script `"probe:gemini": "tsx --env-file=.env scripts/probe-gemini.ts"`)
- Create: `scripts/probe-gemini.ts`
- Possibly modify: `src/core/config/index.ts` (add `GEMINI_NATIVE_MODEL`) and `.env.example`

**Interfaces:**
- Produces: a recorded answer to "does `GEMINI_MODEL` accept `googleSearch` + `thinkingConfig.includeThoughts` on the native API", and the config knob if it does not.

- [ ] **Step 1: Install the SDK**

Run: `npm install @google/genai@latest`
Expected: installs cleanly beside `openai@7` and `@langchain/*` (it has no peer on either). If npm reports a peer conflict, stop and report it — do not use `--force`.

- [ ] **Step 2: Write the probe**

```ts
import { GoogleGenAI } from '@google/genai'

/**
 * Phase 1 risk check: the configured model on the NATIVE API, with search grounding and
 * visible thoughts, streamed. Prints what Phase 3 will consume. Throwaway-grade, kept because
 * it is the fastest way to re-check a model swap.
 */
const apiKey = process.env.GEMINI_API_KEY
const model = process.env.GEMINI_NATIVE_MODEL ?? process.env.GEMINI_MODEL ?? 'gemini-3.7-flash'
if (!apiKey) throw new Error('GEMINI_API_KEY is not set')

const ai = new GoogleGenAI({ apiKey })
console.log(`model: ${model}`)

const stream = await ai.models.generateContentStream({
  model,
  contents: 'What is the current price of the Supabase Pro plan, and what changed in it most recently? Answer in three sentences.',
  config: {
    tools: [{ googleSearch: {} }],
    thinkingConfig: { includeThoughts: true, thinkingLevel: 'HIGH' },
    temperature: 0.7,
  },
})

let thoughts = 0
let answer = ''
let sources: string[] = []
let queries: string[] = []
for await (const chunk of stream) {
  for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
    if (part.thought) {
      thoughts += (part.text ?? '').length
      process.stdout.write(`\x1b[2m${part.text ?? ''}\x1b[0m`)
    } else if (part.text) {
      answer += part.text
      process.stdout.write(part.text)
    }
  }
  const g = chunk.candidates?.[0]?.groundingMetadata
  if (g?.webSearchQueries?.length) queries = g.webSearchQueries
  if (g?.groundingChunks?.length) {
    sources = g.groundingChunks.map(c => `${c.web?.title ?? '?'} <${c.web?.uri ?? '?'}>`)
  }
}

console.log('\n\n--- summary ---')
console.log(`thought chars: ${thoughts}`)
console.log(`answer chars:  ${answer.length}`)
console.log(`queries:       ${JSON.stringify(queries)}`)
console.log(`sources (${sources.length}):`)
for (const s of sources) console.log(`  - ${s}`)
```

- [ ] **Step 3: Run it**

Run: `npm run probe:gemini`
Expected: thought text in dim, then the answer, then a summary with `thought chars > 0`, `queries` non-empty, and at least one source. Record the model id and the three counts in the commit message.

If the API rejects the model id (404 / "model not found"): try `gemini-3-flash-preview` via `GEMINI_NATIVE_MODEL=gemini-3-flash-preview npm run probe:gemini`. If that works, add `GEMINI_NATIVE_MODEL: z.string().optional()` to `src/core/config/index.ts` beside `GEMINI_MODEL`, document it in `.env.example` as "the model id for the native Gemini API when it differs from the OpenAI-compatible one", and set it in `.env`. Note the outcome for the Phase 3 plan.

If thoughts never arrive but the answer does: the model does not expose thought summaries; note it — Phase 3 will render the thinking block from a "Thought for N s" timer only. Do not block on it.

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json scripts/probe-gemini.ts src/core/config/index.ts .env.example
git commit -m "Verify the native Gemini API: search grounding and thought summaries on <model id>

<model>: thoughts <n> chars, answer <n> chars, <n> queries, <n> sources.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

(Only include `src/core/config/index.ts` and `.env.example` if they changed.)

---

### Task 13: End-to-end probe of the new endpoints

**Files:**
- Create: `scripts/probe-phase1.ts`
- Modify: `package.json` (`"probe:phase1": "tsx --env-file=.env scripts/probe-phase1.ts"`)

**Interfaces:**
- Consumes: every endpoint from Tasks 5–9, the running backend (`npm run dev` on port 4000), Cloud SQL.

- [ ] **Step 1: Write the probe**

```ts
import { db } from '../src/core/db/index.js'

/**
 * Exercises Phase 1 against the RUNNING server and the real database, then deletes everything
 * it created. This is the integration check this project has instead of the integration suite
 * (there is no local Postgres). Run with the backend up: `npm run dev` in another terminal.
 */
const API = process.env.PROBE_API ?? 'http://localhost:4000/api/v1'
const email = `probe+${Date.now()}@example.com`
const password = 'Probe-pass-123456'
let token = ''
let userId = ''

async function api<T>(method: string, path: string, body?: unknown, raw = false): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (raw) return (await res.text()) as unknown as T
  if (res.status === 204) return undefined as T
  const json = (await res.json()) as { data?: T; meta?: unknown; error?: { message: string } }
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${json.error?.message ?? ''}`)
  return (json.meta ? ({ data: json.data, meta: json.meta } as unknown as T) : (json.data as T))
}

function check(label: string, ok: boolean, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  (${detail})` : ''}`)
  if (!ok) process.exitCode = 1
}

try {
  const reg = await api<{ accessToken: string; user: { id: string } }>('POST', '/auth/register', {
    name: 'Probe User', email, password, phone: '+919876543210', linkedinUrl: '',
  })
  token = reg.accessToken
  userId = reg.user.id
  check('register', Boolean(token))

  // 25 sessions → three pages of 10 with a keyset cursor.
  const ids: string[] = []
  for (let i = 0; i < 25; i++) {
    const s = await api<{ id: string }>('POST', '/chat/sessions', { message: `Idea number ${i} about tutoring` })
    ids.push(s.id)
  }
  type Page = { data: { id: string; pinnedAt: string | null; modes: Record<string, boolean> }[]; meta: { nextCursor: string | null; total: number } }
  const p1 = await api<Page>('GET', '/chat/sessions?limit=10')
  check('page 1 has 10 and a cursor', p1.data.length === 10 && p1.meta.nextCursor !== null, `total=${p1.meta.total}`)
  const p2 = await api<Page>('GET', `/chat/sessions?limit=10&cursor=${encodeURIComponent(p1.meta.nextCursor!)}`)
  const p3 = await api<Page>('GET', `/chat/sessions?limit=10&cursor=${encodeURIComponent(p2.meta.nextCursor!)}`)
  const seen = new Set([...p1.data, ...p2.data, ...p3.data].map(s => s.id))
  check('three pages cover all 25 with no duplicates', seen.size === 25 && p3.meta.nextCursor === null)

  // Pin the last-created session: it must lead page 1.
  const pinned = await api<{ pinnedAt: string | null }>('PATCH', `/chat/sessions/${ids[0]}`, { pinned: true })
  const p1b = await api<Page>('GET', '/chat/sessions?limit=5')
  check('pinned session sorts first', pinned.pinnedAt !== null && p1b.data[0]!.id === ids[0])

  // Modes: research implies search.
  const modes = await api<{ modes: Record<string, boolean> }>('PATCH', `/chat/sessions/${ids[1]}`, { modes: { research: true } })
  check('research implies search', modes.modes.search === true && modes.modes.research === true)

  // Search by title.
  const q = await api<Page>('GET', '/chat/sessions?q=number%207')
  check('search finds the titled session', q.data.length >= 1 && q.meta.total >= 1)

  // Archive → hidden → unarchive → back.
  await api('POST', `/chat/sessions/${ids[2]}/archive`)
  const hidden = await api<Page>('GET', '/chat/sessions?limit=50')
  await api('POST', `/chat/sessions/${ids[2]}/unarchive`)
  const back = await api<Page>('GET', '/chat/sessions?limit=50')
  check('archive hides and unarchive restores', !hidden.data.some(s => s.id === ids[2]) && back.data.some(s => s.id === ids[2]))

  // Plan markdown 404s without a plan.
  const md = await fetch(`${API}/chat/sessions/${ids[3]}/plan.md`, { headers: { authorization: `Bearer ${token}` } })
  check('plan.md is 404 before a plan exists', md.status === 404)

  // Projects list pages even when empty.
  const projects = await api<{ data: unknown[]; meta: { nextCursor: string | null; total: number } }>('GET', '/projects?limit=5')
  check('projects list is paged', Array.isArray(projects.data) && projects.meta.total === 0)
} catch (err) {
  check('probe ran to the end', false, err instanceof Error ? err.message : String(err))
} finally {
  if (userId) {
    await db.deleteFrom('User').where('id', '=', userId).execute()
    console.log('cleaned up probe user')
  }
  await db.destroy()
}
```

Check `auth.service.register`'s return shape (`AuthSession`) for the exact field names (`accessToken`, `user.id`) before running, and adjust the two property reads if they differ.

- [ ] **Step 2: Run the backend and the probe**

Terminal 1: `npm run dev` (leave running).
Terminal 2: `npm run probe:phase1`
Expected: every line `PASS`, then `cleaned up probe user`, exit code 0. A `FAIL` line names the endpoint; fix the code (not the probe) and re-run.

- [ ] **Step 3: Commit**

```bash
git add scripts/probe-phase1.ts package.json
git commit -m "Add the Phase 1 end-to-end probe against the running server

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

## Self-review

**Spec coverage (Phase 1 row of §12):** migrations — Task 1; sessions pagination/search/pin/unarchive — Tasks 2–6; projects list/detail/token — Tasks 7–8; plan markdown endpoint — Task 9; CLI `planMarkdown` — Task 10; native-model verification — Task 12. The frontend client update (Task 11) is not in the §12 row but is required by §5.1's "both callers update together". The end-to-end probe (Task 13) implements §11's probe-script requirement.

**Envelope note:** the spec's §5.1 wrote the page reply as `{ items, nextCursor, total }`; this plan uses the backend's existing `paginated()` envelope `{ data, meta: { nextCursor, total } }` and maps it to `Page<T> = { items, nextCursor, total }` on the frontend. The spec is amended to say so.

**Type consistency:** `Modes` is defined once in `chat.modes.ts` and mirrored in the frontend `api.ts`; `SessionCursor` lives in `chat.paging.ts`; `Source` is defined in `chat.plan.markdown.ts` and will be re-exported from `chat.gemini.ts` in Phase 3; `StepView` in `projects.steps.ts` is what `ProjectDetailView` uses; the frontend's `ProjectStep` matches it.
