# Admin users and read-only "view as" — design

**Date:** 2026-09-22 · **Status:** approved in conversation, awaiting spec review
**Repos:** `ai_cto_backend` (admin module, token, read-only enforcement, seed script) and
`ai_cto_frontend` (Users page, view-as cookie, banner, read-only UI)

## 1. Goal

An admin can see every user in one table, and open any user's dashboard exactly as that user
sees it, without being able to change anything in it. The first admin is
`gaurav@mesaschool.co`.

The reference is Mesa LMS's "Viewing as {name} — read only · Exit view" bar: the whole
product renders as the other person, with a bar across the top saying so and one way out.

## 2. Decisions

| Decision | Choice | Why |
| --- | --- | --- |
| How the first admin is made | A one-time seed script, run once | The founder's call. No config list, no manual SQL. |
| How "view as" works | A short-lived **read-only access token for the target user** that records the admin as the actor | Every existing dashboard page works unchanged, so what the admin sees is what the user sees. |
| Where read-only is enforced | **The backend**, in `requireAuth`, for every route | A UI that hides buttons is not a permission. The server refuses the write. |
| Viewing other admins | Not allowed | An admin's dashboard is not a support surface, and it keeps the feature from being used sideways. |
| Audit | Every role change and every view-as start is written to `AuditLog` | Viewing someone's data is a privileged act and must be traceable. |
| Schema changes | **None** | `Role` (`USER`/`MANAGER`/`ADMIN`) and `AuditLog` already exist. |

Rejected: separate admin read pages (duplicates the dashboard and drifts from it); full
impersonation by signing in as the user (can change their data, and drops the admin's own
session).

## 3. Backend

### 3.1 Seed script — `scripts/seed-admin.ts`

Follows `scripts/backfill-plan-versions.ts`: top-level Kysely against `db`, prints what it did,
destroys the pool.

- Usage: `npm run seed:admin -- gaurav@mesaschool.co` (email argument required; no default,
  so the script can never promote someone by accident).
- Finds the user by email, case-insensitively. **If no such user exists it exits non-zero and
  changes nothing** — the account must have signed up first.
- If already `ADMIN`, prints so and exits 0 (idempotent).
- Otherwise, in one transaction: `role = 'ADMIN'`, `updatedAt = now()`, and an `AuditLog` row
  `{ entityType: 'User', entityId, action: 'user.role_changed', actorId: null,
  metadata: { from, to: 'ADMIN', via: 'seed-admin' } }`.
- Takes effect at the user's next token refresh: `refresh()` reloads the user row and signs
  the new access token from it (`auth.service.ts`, `claimsFor(user)`), so no fresh sign-in is
  needed. The frontend session must pick up the new `role` on that refresh too (see 4.1).

There is one database (Cloud SQL, production). The script is run **once**, deliberately, by
hand; it is not part of deploy.

### 3.2 Access-token claims

`signAccessToken` gains two optional claims; `verifyAccessToken` returns them.

```ts
type AuthClaims = {
  sub: string; role: Role; departmentId: string | null
  /** The admin viewing as this user. Present only on view-as tokens. */
  act?: string
  /** Read-only: the backend refuses every non-GET request carrying it. */
  ro?: true
}
```

`req.user` gains `actorId: string | null` and `readOnly: boolean`.

### 3.3 Read-only enforcement — in `requireAuth`

After verifying the token: if `req.user.readOnly` and the method is not `GET`, `HEAD` or
`OPTIONS`, reject with `403 { code: 'READ_ONLY', message: 'This is a read-only view.' }`.

Placed in `requireAuth` itself rather than a separate middleware so that no route can forget
it: every authenticated route already mounts `requireAuth`. `optionalAuth` routes are public
reads and need no change. The chat stream is a `POST`, so a viewer cannot send a message as
the user — intended.

### 3.4 Admin module — `src/modules/admin`

Vertical slice like `projects`: routes, controller, service, repository, schema, docs, tests.
Every route: `requireAuth, requireRole('ADMIN')`. A view-as token carries the *target's* role,
so it can never reach these routes.

**`GET /admin/users`** — paged list, `{ data, meta: { nextCursor, total } }` like every list.

- Query: `q` (matches name or email, case-insensitive), `sort` (`lastActive` default |
  `joined`), `cursor`, `limit` (max 50, default 25).
- Each row: `id, name, email, avatarUrl (signed with the existing avatarUrlFor from
  auth.types.ts, exactly as /auth/me does), role, isActive, createdAt, lastLoginAt,
  profileComplete, plans (ChatSession count), planned (sessions with a brief), projects
  (Project count), lastStep (the ProjectStep with the latest updatedAt across the user's
  projects: stepId + state, or null)`.
- Counts come from grouped subqueries in one statement — no per-row round trips.

**`POST /admin/users/:id/view-as`**

- 404 if the user does not exist; 403 `CANNOT_VIEW_ADMIN` if the target is an admin; 400 if
  the admin targets themself.
- Signs an access token `{ sub: target.id, role: target.role, departmentId, act: admin.sub,
  ro: true }` with a **30-minute** expiry. No refresh token: when it expires, the view ends.
- Writes `AuditLog { entityType: 'User', entityId: target.id, action: 'user.view_as',
  actorId: admin.sub }`.
- Returns `{ accessToken, expiresIn, user: { id, name, email, avatarUrl } }`.

## 4. Frontend

### 4.1 Session

`session.user.role` already exists (`ApiUser.role`). Verify the NextAuth `jwt` callback
replaces `apiUser` on refresh so a newly seeded admin sees the Users item without signing out;
if it does not, make it.

### 4.2 The view-as cookie

- Name `aicto-view-as`; `httpOnly`, `secure` in production, `sameSite: 'lax'`, `path: '/'`,
  `maxAge` = the token's `expiresIn`.
- Value: JSON `{ token, expiresAt, user: { id, name, email, avatarUrl } }`. The token is the
  secret; the cookie is httpOnly so page script can never read it.
- One module, `lib/auth/view-as.ts`: `readViewAs()` (returns null if absent, malformed,
  expired, **or the real session is not ADMIN**), `startViewAs(userId)` and `exitViewAs()`
  server actions.
- `startViewAs` calls the backend with the admin's own token, sets the cookie, redirects to
  `/dashboard`. `exitViewAs` deletes it and redirects to `/dashboard/admin/users`.

### 4.3 Which token each call uses

- `accessToken()` in `lib/chat/api.ts` — the one place dashboard reads get their token —
  returns the view-as token when `readViewAs()` is non-null. Every dashboard page and route
  handler then reads the viewed user's data with no further change.
- **Profile actions in `lib/auth/actions.ts` refuse while viewing.** They use
  `session.accessToken` — the *admin's* token — so without this, saving the viewed user's
  settings page would edit the admin's own account. Each returns the read-only error instead.
- An expired view-as token makes the backend return 401; the dashboard layout checks
  `readViewAs()` first, and on expiry clears the cookie and redirects to the Users page with a
  notice rather than showing an error.

### 4.4 The dashboard while viewing

- `dashboard/layout.tsx` resolves the displayed identity: the viewed user from the cookie
  when viewing, the session user otherwise. The sidebar, avatar and "welcome" use it.
- **The bar:** fixed above everything, amber, one line — eye icon, "Viewing as **{name}** —
  read only", and an **Exit view** button (the `exitViewAs` action). Present on every
  dashboard route while viewing.
- **Read-only UI:** a `ViewAsProvider` (client context, `{ viewing: boolean, name }`) lets
  interactive surfaces disable themselves — the chat composer, new-session, rename, pin,
  archive, delete, plan edits, install-token and settings forms. The backend is the real
  guard; this only stops the admin reaching for a button that will fail.
- The admin's **Users** nav item is hidden while viewing (the viewed user is not an admin).

### 4.5 Users page — `/dashboard/admin/users`

- Server component; `notFound()` unless the real session is `ADMIN` (not merely hidden in
  the nav). Wrapped in `ScrollablePage`, styled like `sessions-table.tsx`.
- Header: title, total count, search box (debounced, `?q=`), sort toggle (last active |
  joined).
- Columns: user (avatar, name, email), joined, last active (relative), profile (complete /
  pending), plans (`planned / total`), projects, latest step, role badge, and a **View as**
  button — disabled with a tooltip for admins and for yourself.
- Cursor pagination, "Load more".
- Sidebar: a **Users** item (people icon) under the existing items, only when the real session
  role is `ADMIN` and not viewing.

## 5. Security checklist

- Admin routes gated by `requireRole('ADMIN')` server-side; the page gated by `notFound()`.
- Read-only enforced on the backend for every authenticated route.
- View-as token: 30 minutes, no refresh, httpOnly cookie, never returned to page script.
- Cannot view admins; cannot view yourself.
- Every view-as start and every role change audited with the actor.
- Profile server actions cannot write while viewing.

## 6. Testing

**Backend (unit, `npm run test:unit`):**

- token: `act`/`ro` round-trip through sign and verify; absent on normal tokens;
- `requireAuth`: a read-only token gets 403 `READ_ONLY` on `POST/PATCH/DELETE`, passes `GET`;
- admin routes: `USER` gets 403, `ADMIN` passes; view-as refuses an admin target and self;
- seed script: unknown email exits non-zero without writing; an existing admin is untouched.

Integration tests against a database cannot run locally — there is only the production
database — so the admin list query is verified with a read-only probe script against it,
following `scripts/probe-*.ts`.

**Frontend:** vitest for `readViewAs()` (absent, malformed, expired, non-admin session), and a
Playwright run of: Users list → View as → dashboard with bar → a blocked write → Exit view.

## 7. Out of scope

A per-user activity timeline page; editing users (role, deactivate) from the table; viewing
admins; `MANAGER` permissions. Each is a follow-up if wanted.
