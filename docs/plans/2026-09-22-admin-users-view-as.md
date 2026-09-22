# Admin users and read-only "view as" — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An admin (starting with `gaurav@mesaschool.co`) can list every user and open any user's dashboard exactly as that user sees it, read-only.

**Architecture:** The backend mints a 30-minute access token for the target user carrying `act` (the admin) and `ro` (read-only); `requireAuth` refuses every non-GET request made with it. The frontend keeps that token in an httpOnly cookie and returns it from the one helper every dashboard read already uses, so existing pages render the viewed user with no changes.

**Tech Stack:** Backend — Express 5, Kysely, Zod v4, jose, vitest. Frontend — Next 16 App Router, next-auth v5, Tailwind v4, vendored shadcn/Base-UI, vitest.

**Spec:** `ai_cto_frontend/docs/specs/2026-09-22-admin-users-view-as-design.md`

## Global Constraints

- **Do not commit or push.** Both repos sit on `master` with unrelated uncommitted work (the landing page). Leave changes in the working tree; the founder commits.
- **Backend imports** use `.js` extensions on every relative path (ESM/NodeNext), `import * as service`, `import * as controller`, and no `try/catch` in controllers (Express 5 forwards async rejections).
- **A slice must not import another slice.** ESLint blocks `../auth/...` from `src/modules/admin/**`. Duplicate what is needed inside `admin.*` or promote to `core/`.
- **Zod v4 API:** `z.uuid()`, `z.email()`, `z.iso.datetime()`, `z.int()` — never `z.string().uuid()`.
- **Kysely repositories:** every function takes `ex: Executor = db` last; column allowlist as `const X_COLUMNS = [...] as const`; `limit + 1` to detect a next page; `Number(row?.count ?? 0)` for counts.
- **Backend unit tests** (`src/**/*.unit.test.ts`) must not import `core/db/index.js` or `core/config` — importing either constructs a pg pool / parses env at import time. Pure helpers only. Integration tests (`*.test.ts`) need a local Postgres, which this machine does not have: write them, do not expect them to run here.
- **Frontend tests** are `src/**/*.test.ts` only (never `.tsx`), colocated, node environment, explicit `import { describe, expect, it } from "vitest"`.
- **Frontend server actions** return a result object and never throw; no `revalidatePath`, no `redirect()` inside actions (the repo has none) — the caller navigates with `router.refresh()` / `router.push()`.
- Audit actions are uppercase verbs: `ROLE_CHANGED`, `IMPERSONATE_START`.
- Gate every task on `npm run typecheck` in the repo you touched, plus `npm run test:unit` (backend) or `npm test` (frontend).

---

### Task 1: Read-only access tokens (backend core)

**Files:**
- Create: `ai_cto_backend/src/core/auth/read-only.ts`
- Create: `ai_cto_backend/src/core/auth/read-only.unit.test.ts`
- Modify: `ai_cto_backend/src/core/auth/jwt.ts` (AuthClaims, signAccessToken, verifyAccessToken, new signViewAsToken)
- Modify: `ai_cto_backend/src/core/auth/rbac.ts` (requireAuth)
- Modify: `ai_cto_backend/src/core/errors/index.ts` (ReadOnlyError)

**Interfaces:**
- Consumes: nothing.
- Produces: `deniesWrite(method: string, readOnly: boolean): boolean`; `AuthClaims` gains `act?: string` and `ro?: true`; `signViewAsToken(claims: AuthClaims & { act: string }): Promise<string>`; `VIEW_AS_TTL_SECONDS: number` (1800); `ReadOnlyError` (403, `READ_ONLY`).

- [ ] **Step 1: Write the failing test**

Create `ai_cto_backend/src/core/auth/read-only.unit.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { deniesWrite } from './read-only.js'

describe('deniesWrite', () => {
  it('lets every method through when the token is not read-only', () => {
    for (const method of ['GET', 'POST', 'PATCH', 'DELETE']) {
      expect(deniesWrite(method, false)).toBe(false)
    }
  })

  it('allows the read methods on a read-only token', () => {
    for (const method of ['GET', 'HEAD', 'OPTIONS', 'get', 'head']) {
      expect(deniesWrite(method, true)).toBe(false)
    }
  })

  it('refuses everything that can change data on a read-only token', () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'post']) {
      expect(deniesWrite(method, true)).toBe(true)
    }
  })
})
```

- [ ] **Step 2: Run it and watch it fail**

```bash
cd "ai_cto_backend" && npx vitest run --project unit src/core/auth/read-only.unit.test.ts
```

Expected: FAIL — cannot resolve `./read-only.js`.

- [ ] **Step 3: Write the module**

Create `ai_cto_backend/src/core/auth/read-only.ts`:

```ts
/**
 * Which HTTP methods a read-only token may use.
 *
 * Its own file, with no imports, for two reasons: `requireAuth` is the one place every
 * authenticated route passes through, so the rule must be impossible to forget, and a unit test
 * cannot import `rbac.ts` (that pulls in `jwt.ts` → `config`, which parses env at import).
 */
const READS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function deniesWrite(method: string, readOnly: boolean): boolean {
  if (!readOnly) return false
  return !READS.has(method.toUpperCase())
}
```

- [ ] **Step 4: Run it and watch it pass**

```bash
cd "ai_cto_backend" && npx vitest run --project unit src/core/auth/read-only.unit.test.ts
```

Expected: PASS (3 tests).

- [ ] **Step 5: Add the error class**

In `ai_cto_backend/src/core/errors/index.ts`, beside `ForbiddenError`:

```ts
/** A view-as token tried to change something. 403, but distinguishable from a plain refusal. */
export class ReadOnlyError extends AppError {
  readonly status = 403
  readonly code = 'READ_ONLY'
  constructor(message = 'This is a read-only view.', details?: unknown) {
    super(message, details)
  }
}
```

- [ ] **Step 6: Extend the token claims**

In `ai_cto_backend/src/core/auth/jwt.ts`:

```ts
export type AuthClaims = {
  sub: string
  role: Role
  departmentId: string | null
  /** The admin viewing as this user. Present only on view-as tokens. */
  act?: string
  /** Read-only. The backend refuses every non-GET request carrying it. */
  ro?: true
}

/** A view-as token lives 30 minutes and cannot be refreshed: the view simply ends. */
export const VIEW_AS_TTL_SECONDS = 1800

export function signAccessToken(claims: AuthClaims): Promise<string> {
  return new SignJWT({
    role: claims.role,
    departmentId: claims.departmentId,
    ...(claims.act ? { act: claims.act, ro: true } : {}),
  })
    .setProtectedHeader({ alg: ALG })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(claims.act ? `${VIEW_AS_TTL_SECONDS}s` : config.ACCESS_TOKEN_TTL)
    .sign(accessSecret)
}

/** The token an admin uses to read another user's dashboard. Always read-only. */
export function signViewAsToken(claims: AuthClaims & { act: string }): Promise<string> {
  return signAccessToken({ ...claims, ro: true })
}
```

And in `verifyAccessToken`'s return:

```ts
      return {
        sub: payload.sub as string,
        role: payload.role as Role,
        departmentId: (payload.departmentId as string | null) ?? null,
        ...(typeof payload.act === 'string' ? { act: payload.act, ro: true as const } : {}),
      }
```

- [ ] **Step 7: Enforce it in `requireAuth`**

In `ai_cto_backend/src/core/auth/rbac.ts`, add the imports and the check:

```ts
import { ForbiddenError, ReadOnlyError, UnauthorizedError } from '../errors/index.js'
import { deniesWrite } from './read-only.js'

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = bearer(req.headers.authorization)
  if (!token) return next(new UnauthorizedError())
  try {
    req.user = await verifyAccessToken(token)
    /*
     * Here rather than in its own middleware: every authenticated route already mounts
     * requireAuth, so a route cannot forget to be read-only. The chat stream is a POST, so a
     * viewer cannot send a message as the user — which is the point.
     */
    if (deniesWrite(req.method, req.user.ro === true)) return next(new ReadOnlyError())
    next()
  } catch (err) {
    next(err)
  }
}
```

- [ ] **Step 8: Typecheck and run the unit suite**

```bash
cd "ai_cto_backend" && npm run typecheck && npm run test:unit
```

Expected: typecheck clean; all unit tests pass.

---

### Task 2: Admin slice — list users (backend)

**Files:**
- Create: `ai_cto_backend/src/modules/admin/admin.schema.ts`
- Create: `ai_cto_backend/src/modules/admin/admin.paging.ts`
- Create: `ai_cto_backend/src/modules/admin/admin.paging.unit.test.ts`
- Create: `ai_cto_backend/src/modules/admin/admin.types.ts`
- Create: `ai_cto_backend/src/modules/admin/admin.repository.ts`
- Create: `ai_cto_backend/src/modules/admin/admin.service.ts`
- Create: `ai_cto_backend/src/modules/admin/admin.controller.ts`
- Create: `ai_cto_backend/src/modules/admin/admin.routes.ts`
- Create: `ai_cto_backend/src/modules/admin/admin.docs.ts`
- Modify: `ai_cto_backend/src/modules/router.ts`

**Interfaces:**
- Consumes: `encodeCursor`/`decodeCursor` from `core/http/cursor.js`, `paginated` from `core/http/response.js`, `requireAuth`/`requireRole` from `core/auth/rbac.js`, `storage` from `core/storage/index.js`.
- Produces: `GET /api/v1/admin/users?q&sort&limit&cursor` → `{ data: AdminUserView[], meta: { nextCursor, total } }`; `AdminUserView` (below); `listUsers(query): Promise<AdminUserPage>`.

- [ ] **Step 1: Write the failing test for the cursor helper**

Create `ai_cto_backend/src/modules/admin/admin.paging.unit.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { cursorOf, type AdminUserSort } from './admin.paging.js'

const row = {
  id: '11111111-1111-4111-8111-111111111111',
  createdAt: new Date('2026-01-02T03:04:05.000Z'),
  lastLoginAt: new Date('2026-02-03T04:05:06.000Z'),
}

describe('cursorOf', () => {
  it('sorts by the last login when asked, falling back to the epoch for a user who never signed in', () => {
    expect(cursorOf({ ...row, lastLoginAt: null }, 'lastActive')).toEqual({
      t: '1970-01-01T00:00:00.000Z',
      id: row.id,
    })
    expect(cursorOf(row, 'lastActive')).toEqual({ t: '2026-02-03T04:05:06.000Z', id: row.id })
  })

  it('sorts by the join date when asked', () => {
    expect(cursorOf(row, 'joined' satisfies AdminUserSort)).toEqual({
      t: '2026-01-02T03:04:05.000Z',
      id: row.id,
    })
  })
})
```

- [ ] **Step 2: Run it and watch it fail**

```bash
cd "ai_cto_backend" && npx vitest run --project unit src/modules/admin/admin.paging.unit.test.ts
```

Expected: FAIL — cannot resolve `./admin.paging.js`.

- [ ] **Step 3: Write the pure paging helper**

Create `ai_cto_backend/src/modules/admin/admin.paging.ts`:

```ts
/**
 * The sort key of one user row, as a cursor.
 *
 * Dependency-free on purpose: it is the only part of the listing that can be unit tested
 * without a database, and the keyset SQL in the repository has to agree with it exactly.
 */
export type AdminUserSort = 'lastActive' | 'joined'

export type AdminUserCursorRow = {
  id: string
  createdAt: Date
  lastLoginAt: Date | null
}

/** A user who has never signed in sorts last under `lastActive`, not first. */
const NEVER = new Date(0).toISOString()

export function cursorOf(row: AdminUserCursorRow, sort: AdminUserSort): { t: string; id: string } {
  const at = sort === 'joined' ? row.createdAt.toISOString() : (row.lastLoginAt?.toISOString() ?? NEVER)
  return { t: at, id: row.id }
}
```

- [ ] **Step 4: Run it and watch it pass**

```bash
cd "ai_cto_backend" && npx vitest run --project unit src/modules/admin/admin.paging.unit.test.ts
```

Expected: PASS (2 tests).

- [ ] **Step 5: Write the schema**

Create `ai_cto_backend/src/modules/admin/admin.schema.ts`:

```ts
import { z } from 'zod'

export const listUsersQuery = z.object({
  q: z.string().trim().max(120).optional(),
  sort: z.enum(['lastActive', 'joined']).default('lastActive'),
  limit: z.coerce.number().int().min(1).max(50).default(25),
  cursor: z.string().max(400).optional(),
})
export type ListUsersQuery = z.infer<typeof listUsersQuery>

/** Sort key of one user row: the sorted timestamp, then id, both descending. */
export const userCursorSchema = z.object({ t: z.iso.datetime(), id: z.uuid() })
export type UserCursor = z.infer<typeof userCursorSchema>

export const userIdParam = z.object({ id: z.uuid('That is not a valid user id') })
```

- [ ] **Step 6: Write the view type**

Create `ai_cto_backend/src/modules/admin/admin.types.ts`:

```ts
import { logger } from '../../core/logger/index.js'
import { storage } from '../../core/storage/index.js'
import type { Role } from '../../core/db/enums.js'

/**
 * One row of the admin users table.
 *
 * The slice declares its own view rather than reusing the auth slice's `PublicUser`: ESLint
 * forbids importing across slices, and this row carries counts that `PublicUser` has no business
 * knowing about.
 */
export type AdminUserView = {
  id: string
  name: string
  email: string
  avatarUrl: string | null
  role: Role
  isActive: boolean
  profileComplete: boolean
  createdAt: string
  lastLoginAt: string | null
  plans: number
  planned: number
  projects: number
  lastStep: { stepId: string; state: string; at: string } | null
}

export type AdminUserRow = {
  id: string
  name: string
  email: string
  avatarUrl: string | null
  avatarKey: string | null
  role: Role
  isActive: boolean
  profileCompletedAt: Date | null
  createdAt: Date
  lastLoginAt: Date | null
  plans: string
  planned: string
  projects: string
  lastStepId: string | null
  lastStepState: string | null
  lastStepAt: Date | null
}

/**
 * The avatar bucket is private, so the only readable form is a fresh signed URL. A signing
 * failure degrades to the legacy column rather than failing the whole listing.
 */
async function avatarUrlFor(row: AdminUserRow): Promise<string | null> {
  if (!row.avatarKey) return row.avatarUrl
  try {
    return await storage.signedUrl(row.avatarKey)
  } catch (err) {
    logger.warn({ err, userId: row.id }, 'could not sign avatar URL for the admin list')
    return row.avatarUrl
  }
}

export async function toAdminUserView(row: AdminUserRow): Promise<AdminUserView> {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    avatarUrl: await avatarUrlFor(row),
    role: row.role,
    isActive: row.isActive,
    profileComplete: row.profileCompletedAt !== null,
    createdAt: row.createdAt.toISOString(),
    lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
    plans: Number(row.plans),
    planned: Number(row.planned),
    projects: Number(row.projects),
    lastStep:
      row.lastStepId && row.lastStepState && row.lastStepAt
        ? { stepId: row.lastStepId, state: row.lastStepState, at: row.lastStepAt.toISOString() }
        : null,
  }
}
```

Check the logger's export name first (`grep -n "export" src/core/logger/index.ts`) and match it.

- [ ] **Step 7: Write the repository**

Create `ai_cto_backend/src/modules/admin/admin.repository.ts`:

```ts
import { sql } from 'kysely'

import { db } from '../../core/db/index.js'
import type { Executor } from '../../core/db/index.js'
import type { AdminUserRow } from './admin.types.js'
import type { AdminUserSort } from './admin.paging.js'
import type { UserCursor } from './admin.schema.js'

/** `%` and `_` in a search term must not act as wildcards. */
function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, match => `\\${match}`)
}

/**
 * One page of users with their activity counts.
 *
 * The counts are correlated subqueries rather than joins: a join to ChatSession and Project at
 * once multiplies rows, and the fix (two GROUP BYs plus a join) is harder to read than this and
 * no faster at this size.
 */
export async function listUsersPage(
  options: { limit: number; cursor: UserCursor | null; q?: string; sort: AdminUserSort },
  ex: Executor = db
): Promise<AdminUserRow[]> {
  const sortedAt =
    options.sort === 'joined'
      ? sql<Date>`"User"."createdAt"`
      : sql<Date>`coalesce("User"."lastLoginAt", to_timestamp(0))`

  let query = ex
    .selectFrom('User')
    .select([
      'User.id', 'User.name', 'User.email', 'User.avatarUrl', 'User.avatarKey', 'User.role',
      'User.isActive', 'User.profileCompletedAt', 'User.createdAt', 'User.lastLoginAt',
    ])
    .select(eb => [
      eb
        .selectFrom('ChatSession')
        .select(e => e.fn.countAll<string>().as('c'))
        .whereRef('ChatSession.userId', '=', 'User.id')
        .as('plans'),
      eb
        .selectFrom('ChatSession')
        .select(e => e.fn.countAll<string>().as('c'))
        .whereRef('ChatSession.userId', '=', 'User.id')
        .where('ChatSession.brief', 'is not', null)
        .as('planned'),
      eb
        .selectFrom('Project')
        .select(e => e.fn.countAll<string>().as('c'))
        .whereRef('Project.userId', '=', 'User.id')
        .as('projects'),
    ])
    .select(sql<string | null>`(
      select s."stepId" from "ProjectStep" s
      join "Project" p on p.id = s."projectId"
      where p."userId" = "User".id
      order by s."updatedAt" desc limit 1
    )`.as('lastStepId'))
    .select(sql<string | null>`(
      select s.state::text from "ProjectStep" s
      join "Project" p on p.id = s."projectId"
      where p."userId" = "User".id
      order by s."updatedAt" desc limit 1
    )`.as('lastStepState'))
    .select(sql<Date | null>`(
      select s."updatedAt" from "ProjectStep" s
      join "Project" p on p.id = s."projectId"
      where p."userId" = "User".id
      order by s."updatedAt" desc limit 1
    )`.as('lastStepAt'))

  if (options.q) {
    const like = `%${escapeLike(options.q)}%`
    query = query.where(eb =>
      eb.or([eb('User.name', 'ilike', like), eb('User.email', 'ilike', like)])
    )
  }

  if (options.cursor) {
    const t = new Date(options.cursor.t)
    query = query.where(sql<boolean>`(${sortedAt}, "User"."id") < (${t}, ${options.cursor.id}::uuid)`)
  }

  return query
    .orderBy(sortedAt, 'desc')
    .orderBy('User.id', 'desc')
    .limit(options.limit + 1)
    .execute() as unknown as Promise<AdminUserRow[]>
}

export async function countUsers(q: string | undefined, ex: Executor = db): Promise<number> {
  let query = ex.selectFrom('User').select(eb => eb.fn.countAll<string>().as('count'))
  if (q) {
    const like = `%${escapeLike(q)}%`
    query = query.where(eb => eb.or([eb('User.name', 'ilike', like), eb('User.email', 'ilike', like)]))
  }
  const row = await query.executeTakeFirst()
  return Number(row?.count ?? 0)
}

const TARGET_COLUMNS = ['id', 'name', 'email', 'role', 'avatarUrl', 'avatarKey', 'isActive'] as const

export function findUserById(id: string, ex: Executor = db) {
  return ex.selectFrom('User').select(TARGET_COLUMNS).where('id', '=', id).executeTakeFirst()
}
```

- [ ] **Step 8: Write the service**

Create `ai_cto_backend/src/modules/admin/admin.service.ts`:

```ts
import { decodeCursor, encodeCursor } from '../../core/http/cursor.js'
import { cursorOf } from './admin.paging.js'
import * as repo from './admin.repository.js'
import { listUsersQuery, userCursorSchema, type ListUsersQuery } from './admin.schema.js'
import { toAdminUserView, type AdminUserView } from './admin.types.js'

export type AdminUserPage = { items: AdminUserView[]; nextCursor: string | null; total: number }

export async function listUsers(query: ListUsersQuery): Promise<AdminUserPage> {
  const cursor = decodeCursor(query.cursor, userCursorSchema)
  const [rows, total] = await Promise.all([
    repo.listUsersPage({ limit: query.limit, cursor, q: query.q, sort: query.sort }),
    repo.countUsers(query.q),
  ])

  const page = rows.slice(0, query.limit)
  const last = rows.length > query.limit ? page[page.length - 1]! : null

  return {
    items: await Promise.all(page.map(toAdminUserView)),
    nextCursor: last ? encodeCursor(cursorOf(last, query.sort)) : null,
    total,
  }
}

export { listUsersQuery }
```

- [ ] **Step 9: Write controller, routes and docs**

`ai_cto_backend/src/modules/admin/admin.controller.ts`:

```ts
import type { Request, Response } from 'express'

import { paginated } from '../../core/http/response.js'
import { listUsersQuery } from './admin.schema.js'
import * as service from './admin.service.js'

export async function listUsers(req: Request, res: Response) {
  const query = listUsersQuery.parse(req.query)
  const page = await service.listUsers(query)
  paginated(res, page.items, { nextCursor: page.nextCursor, total: page.total })
}
```

`ai_cto_backend/src/modules/admin/admin.routes.ts`:

```ts
import { Router } from 'express'

import { requireAuth, requireRole } from '../../core/auth/rbac.js'
import * as controller from './admin.controller.js'

export const adminRouter: Router = Router()

/*
 * Router-wide guards: everything under /admin is admin-only, and a view-as token carries the
 * viewed user's role, so it can never reach these routes.
 */
adminRouter.use(requireAuth, requireRole('ADMIN'))

adminRouter.get('/users', controller.listUsers)
```

`ai_cto_backend/src/modules/admin/admin.docs.ts` — copy the three local helpers from `projects.docs.ts` (`jsonResponse`, `errors`) and register:

```ts
import { z } from 'zod'

import { registry, errorResponseSchema } from '../../core/docs/registry.js'
import { listUsersQuery } from './admin.schema.js'

const TAGS = ['Admin']
const jsonResponse = (description: string, schema: z.ZodType) => ({
  description,
  content: { 'application/json': { schema } },
})
const errors = (...codes: Array<[number, string]>) =>
  Object.fromEntries(codes.map(([status, description]) => [status, jsonResponse(description, errorResponseSchema)]))

const adminUser = registry.register(
  'AdminUser',
  z.object({
    id: z.uuid(),
    name: z.string(),
    email: z.email(),
    avatarUrl: z.url().nullable(),
    role: z.enum(['USER', 'MANAGER', 'ADMIN']),
    isActive: z.boolean(),
    profileComplete: z.boolean(),
    createdAt: z.iso.datetime(),
    lastLoginAt: z.iso.datetime().nullable(),
    plans: z.int(),
    planned: z.int(),
    projects: z.int(),
    lastStep: z
      .object({ stepId: z.string(), state: z.string(), at: z.iso.datetime() })
      .nullable(),
  })
)

registry.registerPath({
  method: 'get',
  path: '/admin/users',
  tags: TAGS,
  summary: 'List every user, with their activity counts',
  security: [{ bearerAuth: [] }],
  request: { query: listUsersQuery },
  responses: {
    200: jsonResponse('One page of users', z.object({
      data: z.array(adminUser),
      meta: z.object({ nextCursor: z.string().nullable(), total: z.int() }),
    })),
    ...errors([401, 'Authentication required'], [403, 'Admins only']),
  },
})
```

Check `core/docs/registry.js`'s exports before writing (`grep -n "export" src/core/docs/registry.ts`) and match them.

- [ ] **Step 10: Mount the slice**

In `ai_cto_backend/src/modules/router.ts`, three additions in the existing groups:

```ts
import { adminRouter } from './admin/admin.routes.js'
import './admin/admin.docs.js'
mount('Admin', '/admin', adminRouter)
```

- [ ] **Step 11: Typecheck, lint and unit tests**

```bash
cd "ai_cto_backend" && npm run typecheck && npm run lint && npm run test:unit
```

Expected: all clean. If ESLint complains about a cross-slice import, fix it by duplicating rather than disabling.

---

### Task 3: View-as endpoint (backend)

**Files:**
- Create: `ai_cto_backend/src/modules/admin/admin.rules.ts`
- Create: `ai_cto_backend/src/modules/admin/admin.rules.unit.test.ts`
- Modify: `ai_cto_backend/src/modules/admin/admin.service.ts`
- Modify: `ai_cto_backend/src/modules/admin/admin.controller.ts`
- Modify: `ai_cto_backend/src/modules/admin/admin.routes.ts`
- Modify: `ai_cto_backend/src/modules/admin/admin.docs.ts`

**Interfaces:**
- Consumes: `signViewAsToken`, `VIEW_AS_TTL_SECONDS` (Task 1); `repo.findUserById` (Task 2).
- Produces: `POST /api/v1/admin/users/:id/view-as` → `{ data: { accessToken, expiresIn, user: { id, name, email, avatarUrl } } }`.

- [ ] **Step 1: Write the failing test for the rule**

Create `ai_cto_backend/src/modules/admin/admin.rules.unit.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { viewAsRefusal } from './admin.rules.js'

const admin = { id: 'a1', role: 'ADMIN' as const }

describe('viewAsRefusal', () => {
  it('allows viewing an ordinary user', () => {
    expect(viewAsRefusal(admin, { id: 'u1', role: 'USER', isActive: true })).toBeNull()
  })

  it('refuses viewing yourself', () => {
    expect(viewAsRefusal(admin, { id: 'a1', role: 'ADMIN', isActive: true })).toBe('SELF')
  })

  it('refuses viewing another admin', () => {
    expect(viewAsRefusal(admin, { id: 'u2', role: 'ADMIN', isActive: true })).toBe('ADMIN_TARGET')
  })

  it('refuses a deactivated account', () => {
    expect(viewAsRefusal(admin, { id: 'u3', role: 'USER', isActive: false })).toBe('INACTIVE')
  })
})
```

- [ ] **Step 2: Run it and watch it fail**

```bash
cd "ai_cto_backend" && npx vitest run --project unit src/modules/admin/admin.rules.unit.test.ts
```

Expected: FAIL — cannot resolve `./admin.rules.js`.

- [ ] **Step 3: Write the rule**

Create `ai_cto_backend/src/modules/admin/admin.rules.ts`:

```ts
import type { Role } from '../../core/db/enums.js'

export type ViewAsRefusal = 'SELF' | 'ADMIN_TARGET' | 'INACTIVE'

/**
 * Who an admin may view as. Pure, so the rules are readable in one place and testable without a
 * database — the service turns the answer into an HTTP error.
 *
 * Admins are out of bounds: another admin's dashboard is not a support surface, and allowing it
 * would let one admin read another's view of the product without leaving a trace they'd see.
 */
export function viewAsRefusal(
  admin: { id: string; role: Role },
  target: { id: string; role: Role; isActive: boolean }
): ViewAsRefusal | null {
  if (target.id === admin.id) return 'SELF'
  if (target.role === 'ADMIN') return 'ADMIN_TARGET'
  if (!target.isActive) return 'INACTIVE'
  return null
}
```

- [ ] **Step 4: Run it and watch it pass**

```bash
cd "ai_cto_backend" && npx vitest run --project unit src/modules/admin/admin.rules.unit.test.ts
```

Expected: PASS (4 tests).

- [ ] **Step 5: Add the service function**

Append to `ai_cto_backend/src/modules/admin/admin.service.ts` (and extend its imports):

```ts
import { signViewAsToken, VIEW_AS_TTL_SECONDS } from '../../core/auth/jwt.js'
import { writeAudit } from '../../core/audit/index.js'
import { ForbiddenError, NotFoundError, ValidationError } from '../../core/errors/index.js'
import { storage } from '../../core/storage/index.js'
import { viewAsRefusal } from './admin.rules.js'
import type { Role } from '../../core/db/enums.js'

export type ViewAsGrant = {
  accessToken: string
  expiresIn: number
  user: { id: string; name: string; email: string; avatarUrl: string | null }
}

export async function startViewAs(
  admin: { id: string; role: Role },
  targetId: string
): Promise<ViewAsGrant> {
  const target = await repo.findUserById(targetId)
  if (!target) throw new NotFoundError('No such user')

  const refusal = viewAsRefusal(admin, target)
  if (refusal === 'SELF') throw new ValidationError('You are already yourself.')
  if (refusal === 'ADMIN_TARGET') throw new ForbiddenError('You cannot view as another admin.')
  if (refusal === 'INACTIVE') throw new ForbiddenError('That account is deactivated.')

  const accessToken = await signViewAsToken({
    sub: target.id,
    role: target.role,
    departmentId: null,
    act: admin.id,
  })

  /*
   * Audited before the token is handed over, and outside any transaction: reading someone's
   * account is the privileged act, so the record must exist even if the response never arrives.
   */
  await writeAudit({
    entityType: 'User',
    entityId: target.id,
    action: 'IMPERSONATE_START',
    actorId: admin.id,
    metadata: { ttlSeconds: VIEW_AS_TTL_SECONDS },
  })

  let avatarUrl = target.avatarUrl
  if (target.avatarKey) {
    try {
      avatarUrl = await storage.signedUrl(target.avatarKey)
    } catch {
      /* the banner can show initials; a signing hiccup must not block the view */
    }
  }

  return {
    accessToken,
    expiresIn: VIEW_AS_TTL_SECONDS,
    user: { id: target.id, name: target.name, email: target.email, avatarUrl },
  }
}
```

- [ ] **Step 6: Controller, route and docs**

Controller:

```ts
import { created } from '../../core/http/response.js'
import { userIdParam } from './admin.schema.js'

export async function viewAs(req: Request, res: Response) {
  const { id } = userIdParam.parse(req.params)
  const grant = await service.startViewAs({ id: req.user!.sub, role: req.user!.role }, id)
  created(res, grant)
}
```

Route (after the users line):

```ts
adminRouter.post('/users/:id/view-as', controller.viewAs)
```

Docs — register the path with `201` returning `{ data: { accessToken: z.string(), expiresIn: z.int(), user: {...} } }` and `...errors([401, 'Authentication required'], [403, 'Admins only, and never another admin'], [404, 'No such user'])`.

- [ ] **Step 7: Write the integration test (runs in CI, not here)**

Create `ai_cto_backend/src/modules/admin/admin.test.ts` using `tests/helpers.ts` (`app`, `seedUser`, `authFor`): a USER gets 403 from `GET /api/v1/admin/users`; an ADMIN gets 200 and sees the seeded user; `POST /users/:id/view-as` on an admin target gives 403; on a user gives 201, and that token gets 200 on `GET /api/v1/chat/sessions` but 403 `READ_ONLY` on `POST /api/v1/chat/sessions`.

- [ ] **Step 8: Verify**

```bash
cd "ai_cto_backend" && npm run typecheck && npm run lint && npm run test:unit
```

Note in the report that `npm run test:integration` cannot run on this machine (no local Postgres).

---

### Task 4: Seed the first admin (backend script)

**Files:**
- Create: `ai_cto_backend/scripts/seed-admin.ts`
- Modify: `ai_cto_backend/package.json` (scripts)

**Interfaces:**
- Consumes: `db` from `core/db/index.js`, `writeAudit` from `core/audit/index.js`.
- Produces: `npm run seed:admin -- <email>`.

- [ ] **Step 1: Write the script**

Create `ai_cto_backend/scripts/seed-admin.ts`, following `scripts/backfill-plan-versions.ts`:

```ts
import { db } from '../src/core/db/index.js'
import { writeAudit } from '../src/core/audit/index.js'

/**
 * Make one existing account an admin.
 *
 * There is one database and it is production, so this takes the email as an argument with no
 * default — a script that knows a name by heart is a script that promotes someone by accident —
 * and it changes nothing unless that account already exists.
 *
 * Idempotent. Run once: `npm run seed:admin -- founder@example.com`
 */
const email = process.argv[2]?.trim().toLowerCase()

if (!email) {
  console.error('usage: npm run seed:admin -- <email>')
  process.exit(2)
}

const user = await db
  .selectFrom('User')
  .select(['id', 'email', 'role'])
  .where(eb => eb.fn('lower', ['email']), '=', email)
  .executeTakeFirst()

if (!user) {
  console.error(`no account for ${email} — they must sign up first; nothing changed`)
  await db.destroy()
  process.exit(1)
}

if (user.role === 'ADMIN') {
  console.log(`${user.email} is already an admin; nothing to do`)
  await db.destroy()
  process.exit(0)
}

await db.transaction().execute(async trx => {
  await trx.updateTable('User').set({ role: 'ADMIN', updatedAt: new Date() }).where('id', '=', user.id).execute()
  await writeAudit(
    {
      entityType: 'User',
      entityId: user.id,
      action: 'ROLE_CHANGED',
      actorId: null,
      metadata: { from: user.role, to: 'ADMIN', via: 'seed-admin' },
    },
    trx
  )
})

console.log(`${user.email}: ${user.role} → ADMIN`)
await db.destroy()
```

If the Kysely `eb.fn('lower', …)` form does not typecheck, use `sql<boolean>\`lower("User"."email") = ${email}\`` instead — match whichever form the repo already uses (`grep -rn "lower(" src`).

- [ ] **Step 2: Add the npm script**

In `ai_cto_backend/package.json`, beside `backfill:plan-versions`:

```json
"seed:admin": "tsx scripts/seed-admin.ts",
```

Match the runner the existing backfill script uses.

- [ ] **Step 3: Typecheck**

```bash
cd "ai_cto_backend" && npm run typecheck
```

- [ ] **Step 4: Run it once, against production**

```bash
cd "ai_cto_backend" && npm run seed:admin -- gaurav@mesaschool.co
```

Expected: either `gaurav@mesaschool.co: USER → ADMIN`, or "already an admin", or "no account … nothing changed". **Report the exact output.** If the account does not exist, stop and tell the founder — they need to sign up first.

- [ ] **Step 5: Confirm the role took**

```bash
cd "ai_cto_backend" && node -e "import('./dist/...')" # or a one-line read-only query with the same db helper
```

Simpler: re-run `npm run seed:admin -- gaurav@mesaschool.co` and expect "is already an admin; nothing to do".

---

### Task 5: The view-as token on the frontend

**Files:**
- Create: `ai_cto_frontend/src/lib/auth/view-as.ts`
- Create: `ai_cto_frontend/src/lib/auth/view-as.test.ts`
- Create: `ai_cto_frontend/src/lib/admin/api.ts`
- Modify: `ai_cto_frontend/src/lib/chat/api.ts` (export `call`/`callPaged`; swap the token in `accessToken()`)
- Modify: `ai_cto_frontend/src/lib/auth/actions.ts` (refuse writes while viewing)
- Modify: `ai_cto_frontend/src/lib/routes.ts` (add `adminUsers`)

**Interfaces:**
- Consumes: `POST /admin/users/:id/view-as` and `GET /admin/users` (Tasks 2–3).
- Produces: `decideViewAs(input): ViewAs | null` (pure); `readViewAs(): Promise<ViewAs | null>`; `startViewAsAction(userId): Promise<ActionResult>`; `exitViewAsAction(): Promise<void>`; `listAdminUsers(params): Promise<Page<AdminUser>>`; `AdminUser` type; `routes.adminUsers`.

- [ ] **Step 1: Write the failing test for the pure decision**

Create `ai_cto_frontend/src/lib/auth/view-as.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { decideViewAs } from "@/lib/auth/view-as";

const user = { id: "u1", name: "Asha", email: "asha@example.com", avatarUrl: null };
const value = (expiresAt: number) => JSON.stringify({ token: "t", expiresAt, user });
const now = 1_700_000_000_000;

describe("decideViewAs", () => {
  it("returns nothing when there is no cookie", () => {
    expect(decideViewAs({ cookieValue: undefined, now, role: "ADMIN" })).toBeNull();
  });

  it("returns nothing when the viewer is not an admin", () => {
    expect(decideViewAs({ cookieValue: value(now + 60_000), now, role: "USER" })).toBeNull();
  });

  it("returns nothing when the cookie is malformed", () => {
    expect(decideViewAs({ cookieValue: "not json", now, role: "ADMIN" })).toBeNull();
    expect(decideViewAs({ cookieValue: JSON.stringify({ token: "t" }), now, role: "ADMIN" })).toBeNull();
  });

  it("returns nothing once it has expired", () => {
    expect(decideViewAs({ cookieValue: value(now - 1), now, role: "ADMIN" })).toBeNull();
  });

  it("returns the token and the user while it is live", () => {
    expect(decideViewAs({ cookieValue: value(now + 60_000), now, role: "ADMIN" })).toEqual({
      token: "t",
      expiresAt: now + 60_000,
      user,
    });
  });
});
```

- [ ] **Step 2: Run it and watch it fail**

```bash
cd "ai_cto_frontend" && npx vitest run src/lib/auth/view-as.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Write the module**

Create `ai_cto_frontend/src/lib/auth/view-as.ts`:

```ts
import "server-only";

import { cookies } from "next/headers";

import { auth } from "@/auth";
import { ApiError } from "@/lib/auth/api";
import { requestViewAsToken } from "@/lib/admin/api";

/**
 * An admin reading another user's dashboard.
 *
 * The cookie carries the backend's read-only token, so it is httpOnly and never reaches page
 * script. The decision to honour it is a pure function — absent, malformed, expired, or a
 * viewer who is no longer an admin all mean "not viewing" — which is the only part worth a
 * test, and the only part that must not drift.
 */

export const VIEW_AS_COOKIE = "aicto-view-as";

export type ViewAsUser = { id: string; name: string; email: string; avatarUrl: string | null };
export type ViewAs = { token: string; expiresAt: number; user: ViewAsUser };

export function decideViewAs(input: {
  cookieValue: string | undefined;
  now: number;
  role: string | undefined;
}): ViewAs | null {
  if (!input.cookieValue || input.role !== "ADMIN") return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(input.cookieValue);
  } catch {
    return null;
  }

  if (typeof parsed !== "object" || parsed === null) return null;
  const { token, expiresAt, user } = parsed as Partial<ViewAs>;
  if (typeof token !== "string" || typeof expiresAt !== "number" || !user || typeof user.id !== "string") {
    return null;
  }
  if (expiresAt <= input.now) return null;

  return { token, expiresAt, user };
}

/** The live view for this request, or null. Safe to call from any server component. */
export async function readViewAs(): Promise<ViewAs | null> {
  const [session, jar] = await Promise.all([auth(), cookies()]);
  return decideViewAs({
    cookieValue: jar.get(VIEW_AS_COOKIE)?.value,
    now: Date.now(),
    role: session?.user?.role,
  });
}

export type ViewAsResult = { ok: true } | { ok: false; message: string };

/** Starts a view. The caller navigates — actions in this repo never redirect. */
export async function startViewAs(userId: string): Promise<ViewAsResult> {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") return { ok: false, message: "Admins only." };

  try {
    const grant = await requestViewAsToken(userId);
    const jar = await cookies();
    jar.set(VIEW_AS_COOKIE, JSON.stringify({
      token: grant.accessToken,
      expiresAt: Date.now() + grant.expiresIn * 1000,
      user: grant.user,
    }), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: grant.expiresIn,
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, message: error.message };
    return { ok: false, message: "Could not start that view. Please try again." };
  }
}

export async function exitViewAs(): Promise<void> {
  (await cookies()).delete(VIEW_AS_COOKIE);
}
```

- [ ] **Step 4: Run the test and watch it pass**

```bash
cd "ai_cto_frontend" && npx vitest run src/lib/auth/view-as.test.ts
```

Expected: PASS (5 tests).

- [ ] **Step 5: Export the two request helpers**

In `ai_cto_frontend/src/lib/chat/api.ts`, change `async function call` and `async function callPaged` to `export async function call` / `export async function callPaged`, with a one-line comment: `/** Exported for sibling API modules (lib/admin/api.ts); not for components. */`

- [ ] **Step 6: Write the admin API module**

Create `ai_cto_frontend/src/lib/admin/api.ts`:

```ts
import "server-only";

import { call, callPaged, type Page } from "@/lib/chat/api";

/** Mirrors the backend's AdminUser component. */
export type AdminUser = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: "USER" | "MANAGER" | "ADMIN";
  isActive: boolean;
  profileComplete: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  plans: number;
  planned: number;
  projects: number;
  lastStep: { stepId: string; state: string; at: string } | null;
};

export type AdminUserListParams = {
  q?: string;
  sort?: "lastActive" | "joined";
  limit?: number;
  cursor?: string;
};

export function listAdminUsers(params: AdminUserListParams = {}): Promise<Page<AdminUser>> {
  const search = new URLSearchParams({ limit: String(params.limit ?? 25) });
  if (params.cursor) search.set("cursor", params.cursor);
  if (params.q) search.set("q", params.q);
  if (params.sort) search.set("sort", params.sort);
  return callPaged<AdminUser>(`/admin/users?${search.toString()}`);
}

export type ViewAsGrant = {
  accessToken: string;
  expiresIn: number;
  user: { id: string; name: string; email: string; avatarUrl: string | null };
};

export function requestViewAsToken(userId: string): Promise<ViewAsGrant> {
  return call<ViewAsGrant>(`/admin/users/${userId}/view-as`, { method: "POST" });
}
```

- [ ] **Step 7: Swap the token for dashboard reads**

In `ai_cto_frontend/src/lib/chat/api.ts`, inside `accessToken()`, before the session check:

```ts
async function accessToken(): Promise<string> {
  /*
   * An admin viewing another user reads with THAT user's read-only token. This is the one place
   * every dashboard read gets its token, which is why the whole feature needs no changes to the
   * pages themselves. Writes are refused by the backend, and the profile actions — which use the
   * admin's own token directly — refuse for themselves in lib/auth/actions.ts.
   */
  const viewAs = await readViewAs();
  if (viewAs) return viewAs.token;

  const session = await auth();
  …
```

Import `readViewAs` from `@/lib/auth/view-as`. If that creates an import cycle (`view-as` → `admin/api` → `chat/api` → `view-as`), break it by moving `requestViewAsToken` out of `lib/admin/api.ts` into `lib/auth/view-as.ts` as a local `call` usage, and note the change in the report.

- [ ] **Step 8: Refuse profile writes while viewing**

In `ai_cto_frontend/src/lib/auth/actions.ts`, at the top of each of `completeProfileAction`, `updateProfileAction`, `uploadAvatarAction` and `removeAvatarAction`:

```ts
  // These use the admin's own token, so while viewing someone else they would silently edit the
  // admin's account. Refuse instead.
  if (await readViewAs()) {
    return { ok: false, message: "This is a read-only view. Exit the view to change your own profile." };
  }
```

- [ ] **Step 9: Add the route constant**

In `ai_cto_frontend/src/lib/routes.ts`, inside `routes`:

```ts
  /** Admin only: every user, and the way into their dashboard. */
  adminUsers: "/dashboard/admin/users",
```

- [ ] **Step 10: Verify**

```bash
cd "ai_cto_frontend" && npx tsc --noEmit && npm test
```

Expected: typecheck clean, every test passes.

---

### Task 6: The banner, the provider and the layout

**Files:**
- Create: `ai_cto_frontend/src/components/playbook/view-as-banner.tsx`
- Create: `ai_cto_frontend/src/components/playbook/view-as-provider.tsx`
- Create: `ai_cto_frontend/src/app/api/admin/view-as/route.ts`
- Modify: `ai_cto_frontend/src/app/dashboard/layout.tsx`
- Modify: `ai_cto_frontend/src/components/chat/session/composer.tsx` (disable while viewing)

**Interfaces:**
- Consumes: `readViewAs`, `exitViewAs`, `startViewAs` (Task 5).
- Produces: `<ViewAsProvider viewing name>`, `useViewAs(): { viewing: boolean; name: string | null }`, `<ViewAsBanner name>`, `POST /api/admin/view-as` (start, body `{ userId }`) and `DELETE /api/admin/view-as` (exit).

- [ ] **Step 1: The route handler**

Create `ai_cto_frontend/src/app/api/admin/view-as/route.ts`:

```ts
import type { NextRequest } from "next/server";

import { errorResponse } from "@/lib/api-route";
import { exitViewAs, startViewAs } from "@/lib/auth/view-as";

/**
 * Start and end a view. A route handler rather than a server action because both set a cookie
 * and the caller then navigates — the client wants a plain result it can react to.
 */
export async function POST(request: NextRequest): Promise<Response> {
  const body = (await request.json().catch(() => null)) as { userId?: unknown } | null;
  if (!body || typeof body.userId !== "string") {
    return errorResponse("VALIDATION_ERROR", "Which user?", 422);
  }
  const result = await startViewAs(body.userId);
  if (!result.ok) return errorResponse("VIEW_AS_FAILED", result.message, 403);
  return new Response(null, { status: 204 });
}

export async function DELETE(): Promise<Response> {
  await exitViewAs();
  return new Response(null, { status: 204 });
}
```

- [ ] **Step 2: The provider**

Create `ai_cto_frontend/src/components/playbook/view-as-provider.tsx`:

```tsx
"use client";

import * as React from "react";

/**
 * Whether this dashboard is being read by an admin as someone else.
 *
 * The backend refuses the writes; this exists so the UI does not offer a button that is going
 * to fail. Interactive surfaces read it and disable themselves.
 */
const Context = React.createContext<{ viewing: boolean; name: string | null }>({
  viewing: false,
  name: null,
});

export function ViewAsProvider({
  viewing,
  name,
  children,
}: {
  viewing: boolean;
  name: string | null;
  children: React.ReactNode;
}) {
  const value = React.useMemo(() => ({ viewing, name }), [viewing, name]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useViewAs() {
  return React.useContext(Context);
}
```

- [ ] **Step 3: The banner**

Create `ai_cto_frontend/src/components/playbook/view-as-banner.tsx`:

```tsx
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { EyeIcon, XIcon } from "lucide-react";

import { routes } from "@/lib/routes";

/** The bar that says whose dashboard this is. One line, one way out. */
export function ViewAsBanner({ name }: { name: string }) {
  const router = useRouter();
  const [leaving, setLeaving] = React.useState(false);

  const exit = async () => {
    setLeaving(true);
    await fetch("/api/admin/view-as", { method: "DELETE" });
    router.push(routes.adminUsers);
    router.refresh();
  };

  return (
    <div
      data-print-hide
      className="flex h-9 shrink-0 items-center justify-center gap-3 bg-amber-400 px-4 text-[13px] font-medium text-amber-950"
    >
      <EyeIcon className="size-3.5 shrink-0" />
      <span className="truncate">
        Viewing as <span className="font-semibold">{name}</span> — read only
      </span>
      <button
        type="button"
        onClick={exit}
        disabled={leaving}
        className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-amber-950/90 px-2.5 text-[12px] font-semibold text-amber-50 transition-colors hover:bg-amber-950 disabled:opacity-60"
      >
        <XIcon className="size-3" />
        {leaving ? "Exiting…" : "Exit view"}
      </button>
    </div>
  );
}
```

- [ ] **Step 4: Wire the layout**

In `ai_cto_frontend/src/app/dashboard/layout.tsx`:

```tsx
const viewAs = await readViewAs();
```

after `auth()`, and render inside `SidebarInset`, before `<Topbar />`:

```tsx
<SidebarInset className="min-h-0 overflow-hidden bg-app-canvas">
  {viewAs && <ViewAsBanner name={viewAs.user.name} />}
  <Topbar />
  {children}
</SidebarInset>
```

with the whole `<SidebarProvider>` subtree wrapped in:

```tsx
<ViewAsProvider viewing={viewAs !== null} name={viewAs?.user.name ?? null}>
  …
</ViewAsProvider>
```

The banner is an in-flow `shrink-0` row, never `position: fixed`: the shell is a fixed `h-svh` flex column, so a row simply takes its 36px and `ScrollablePage` (`flex-1`) and the chat view (`h-full`) re-fit. A fixed bar would sit over the topbar and every route would need padding.

- [ ] **Step 5: Disable the composer while viewing**

In `ai_cto_frontend/src/components/chat/session/composer.tsx`, read `useViewAs()` and pass `disabled` (the component already takes a `busy`/`disabled` path — match its existing prop) plus a placeholder of `"Read-only while viewing ${name}"`.

- [ ] **Step 6: Verify**

```bash
cd "ai_cto_frontend" && npx tsc --noEmit && npm test && npm run build
```

Expected: all clean.

---

### Task 7: The Users page

**Files:**
- Create: `ai_cto_frontend/src/app/dashboard/admin/users/page.tsx`
- Create: `ai_cto_frontend/src/components/admin/users-table.tsx`
- Create: `ai_cto_frontend/src/components/admin/users-filters.tsx`
- Create: `ai_cto_frontend/src/lib/admin/paging.ts`
- Modify: `ai_cto_frontend/src/lib/config/navigation.ts` (an `adminOnly` item)
- Modify: `ai_cto_frontend/src/components/playbook/primary-nav.tsx` (filter)
- Modify: `ai_cto_frontend/src/components/playbook/command-palette.tsx` (filter)

**Interfaces:**
- Consumes: `listAdminUsers`, `AdminUser` (Task 5); `useViewAs` (Task 6).
- Produces: the page at `routes.adminUsers`; `walkUsersToPage(fetchPage, params, page, limit)`.

- [ ] **Step 1: The paging bridge**

Create `ai_cto_frontend/src/lib/admin/paging.ts`, mirroring `lib/chat/sessions-paging.ts` (page numbers over a keyset API, so the table can say "1–25 of 84"):

```ts
import type { AdminUser, AdminUserListParams } from "@/lib/admin/api";
import type { Page } from "@/lib/chat/api";

/** Page numbers over the cursor API, the same bridge the sessions table uses. */
export async function walkUsersToPage(
  fetchPage: (params: AdminUserListParams) => Promise<Page<AdminUser>>,
  params: { q?: string; sort?: AdminUserListParams["sort"] },
  page: number,
  limit = 25,
): Promise<{ page: Page<AdminUser>; pageNumber: number; pages: number }> {
  const base: AdminUserListParams = { limit };
  if (params.q) base.q = params.q;
  if (params.sort) base.sort = params.sort;

  let current = await fetchPage(base);
  const pages = Math.max(1, Math.ceil(current.total / limit));
  const target = Math.min(Math.max(1, Math.floor(page) || 1), pages);

  let number = 1;
  while (number < target && current.nextCursor) {
    current = await fetchPage({ ...base, cursor: current.nextCursor });
    number += 1;
  }
  return { page: current, pageNumber: number, pages };
}
```

(The spec said cursor + "Load more"; page numbers match the existing sessions table and give "1–25 of 84". Note the deviation in the report.)

- [ ] **Step 2: The page**

Create `ai_cto_frontend/src/app/dashboard/admin/users/page.tsx`, following `app/dashboard/plan/page.tsx`:

```tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { auth } from "@/auth";
import { ApiError } from "@/lib/auth/api";
import { listAdminUsers } from "@/lib/admin/api";
import { walkUsersToPage } from "@/lib/admin/paging";
import { ScrollablePage } from "@/components/playbook/scrollable-page";
import { UsersFilters } from "@/components/admin/users-filters";
import { UsersTable } from "@/components/admin/users-table";

export const metadata: Metadata = { title: "Users" };

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string; page?: string }>;
}) {
  // Gated here as well as in the nav: hiding a link is not a permission.
  const session = await auth();
  if (session?.user?.role !== "ADMIN") notFound();

  const { q, sort, page } = await searchParams;
  const sortKey = sort === "joined" ? "joined" : "lastActive";
  const pageNumber = Number(page) || 1;

  let result: Awaited<ReturnType<typeof walkUsersToPage>> | null = null;
  let failure: string | null = null;
  try {
    result = await walkUsersToPage(listAdminUsers, { q, sort: sortKey }, pageNumber);
  } catch (error) {
    failure = error instanceof ApiError ? error.message : "Could not load the users. Please try again.";
  }

  return (
    <ScrollablePage>
      <div className="flex w-full flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-semibold tracking-tight">Users</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Everyone with an account, and what they have built so far.
            </p>
          </div>
        </div>

        <UsersFilters q={q} sort={sortKey} />

        {failure ? (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-[13px] text-destructive">
            {failure}
          </p>
        ) : (
          result && (
            <UsersTable
              page={result.page}
              pageNumber={result.pageNumber}
              pages={result.pages}
              q={q}
              sort={sortKey}
              currentUserId={session.user.id}
            />
          )
        )}
      </div>
    </ScrollablePage>
  );
}
```

- [ ] **Step 3: The filters**

Create `ai_cto_frontend/src/components/admin/users-filters.tsx` by copying the structure of `components/chat/session-filters.tsx`: `"use client"`, 300ms debounce on `q`, `router.replace()`, `params.delete("page")` on every change, and a two-way sort toggle (`lastActive` | `joined`).

- [ ] **Step 4: The table**

Create `ai_cto_frontend/src/components/admin/users-table.tsx` by copying the structure of `components/chat/sessions-table.tsx`:

- `"use client"`, `PAGE_LIMIT = 25`, `COLUMN_COUNT = 8`, the same `HEADER_CELL` and `PILL` constants.
- Columns: user (avatar + name + email), joined (`relativeAgo`), last active (`relativeAgo`, or "never"), profile (PILL: complete / pending), plans (`planned / plans`), projects, latest step (`lastStep?.stepId ?? "—"`), and a right-aligned **View as** button.
- Dual empty states: dashed card when `page.total === 0 && !q`, and a `colSpan` row saying "Nothing matches." otherwise.
- Range line and `<Pagination>` links built with a local `pageHref(page, q, sort)` against `routes.adminUsers`.
- The View as button:

```tsx
const [starting, setStarting] = React.useState<string | null>(null);

async function viewAs(user: AdminUser) {
  setStarting(user.id);
  const response = await fetch("/api/admin/view-as", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ userId: user.id }),
  });
  if (!response.ok) {
    setStarting(null);
    toast.error("Could not open that view.");   // match the repo's toast import
    return;
  }
  router.push(routes.dashboard);
  router.refresh();
}
```

Disable it with a tooltip for `user.role === "ADMIN"`, for `user.id === currentUserId`, and while `starting !== null`.

- [ ] **Step 5: The nav item**

In `ai_cto_frontend/src/lib/config/navigation.ts`, extend the type and add the item:

```ts
export type NavItem = {
  href: string;
  title: string;
  icon: LucideIcon;
  step?: number;
  /** Only admins see it. Filtered in primary-nav and the command palette. */
  adminOnly?: true;
};
```

```ts
  {
    title: "Admin",
    items: [{ href: routes.adminUsers, title: "Users", icon: UsersIcon, adminOnly: true }],
  },
```

- [ ] **Step 6: Filter it in both renderers**

`primary-nav.tsx` — add `const { data } = useSession();` and filter each section's items with `!item.adminOnly || data?.user?.role === "ADMIN"`, dropping a section that ends up empty. Do the same in `command-palette.tsx` over `NAV`, or ⌘K still offers the page.

- [ ] **Step 7: Verify**

```bash
cd "ai_cto_frontend" && npx tsc --noEmit && npm test && npm run build
```

Expected: all clean.

---

### Task 8: End-to-end verification

**Files:**
- Create: `ai_cto_frontend/scripts/smoke-admin.mjs` (Playwright, following `scripts/smoke-phase2.mjs`)

- [ ] **Step 1: Both repos green**

```bash
cd "ai_cto_backend" && npm run typecheck && npm run lint && npm run test:unit
cd "ai_cto_frontend" && npx tsc --noEmit && npm test && npm run build
```

- [ ] **Step 2: Run both servers and walk the flow by hand or with Playwright**

Sign in as `gaurav@mesaschool.co`, then check, screenshotting each:

1. **Users** appears in the sidebar (it must not appear for a non-admin account).
2. `/dashboard/admin/users` lists users with counts; search and sort change the rows.
3. **View as** on an ordinary user lands on their dashboard, with the amber bar naming them.
4. The sidebar shows **their** sessions, and a session opens read-only — the composer is disabled.
5. A write is refused: with the view active, `POST /api/chat/sessions` returns 403 `READ_ONLY`.
6. Settings refuses to save while viewing.
7. **Exit view** returns to the Users list and the dashboard is the admin's own again.
8. **View as** is disabled for admin rows.

- [ ] **Step 3: Report**

Say plainly what passed, what did not, and the exact output of the seed script. Do not commit.

---

## Self-review

- **Spec coverage:** §3.1 seed → Task 4; §3.2 claims → Task 1; §3.3 read-only → Task 1; §3.4 admin module → Tasks 2–3; §4.1 role on session → verified in Task 7 Step 6 (`useSession().user.role`); §4.2 cookie → Task 5; §4.3 token swap and blocked profile writes → Task 5 Steps 7–8; §4.4 banner, provider, read-only UI → Task 6; §4.5 Users page → Task 7; §5 security checklist → Tasks 1–3 and 7 Step 2; §6 testing → Tasks 1–3, 5, 8.
- **Deviations to report:** the Users table uses page numbers rather than cursor + "Load more" (consistency with the sessions table); `Role` demotion is out of scope since the config list was dropped in favour of the seed script.
- **Type consistency:** `AdminUserView` (backend) ↔ `AdminUser` (frontend) carry the same field names; `ViewAsGrant` is identical on both sides; `cursorOf` feeds `encodeCursor` and the repository's keyset uses the same expression (`coalesce(lastLoginAt, to_timestamp(0))` ↔ `NEVER`).
