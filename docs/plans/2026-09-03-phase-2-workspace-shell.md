# Phase 2: Workspace Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the prototype shell with a Claude.ai-grade sidebar (grouped, searchable, infinitely paginated sessions with pin/rename/archive/delete and undo), a searchable MVP Plan table, and paginated projects with a detail page and reinstall sheet, all on the Phase 1 API.

**Architecture:** The dashboard layout still server-renders the first page of sessions under the deduped URL; a client `SessionRail` owns everything after that (later pages, search, optimistic actions) through thin Next route handlers that proxy the backend without exposing the token. Session actions move from server actions to a single `useSessionActions` hook that does optimistic updates, deferred deletes with undo toasts, and `router.refresh()` so every surface (rail, table, topbar) behaves identically. The MVP Plan index and projects pages are server-rendered from URL search params, with client islands only where interaction needs them.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, shadcn (`base-nova`, `@base-ui/react`), lucide-react, vitest (node, pure logic only), Playwright for the visual smoke.

**Spec:** `ai_cto_frontend/docs/specs/2026-09-02-workspace-intelligence-design.md` — sections 5.1 (API, already live), 5.3 (sidebar), 5.4 (MVP Plan table), 5.5 (projects), plus the Phase 2 row of §12.

## Global Constraints

- Repo: `C:\Users\DELL\Desktop\AI CTO\ai_cto_frontend`, branch `workspace-intelligence-phase-2` (from `chat-agents-revamp`). All paths below are relative to it. The backend (`..\ai_cto_backend`, `master`) already serves every endpoint used here.
- `src/lib/chat/api.ts` stays `server-only`. The browser talks only to `/api/*` route handlers, which attach the backend token server-side. Route handlers log status + code, never a body.
- `listSessions()` with NO params must remain the call in `dashboard/layout.tsx`, `dashboard/page.tsx`, and the MVP Plan page's first page (fetch dedupe: identical URL `/chat/sessions?limit=20`).
- Design language (see §"Design language" below): the workspace is the Nexus port scoped by `.theme-nexus`; use `nexus-btn-3d` (primary CTA), `nexus-btn-glass` (secondary), `vc-card` (surfaces), `font-heading` for titles, `font-mono text-[10px] tracking-[0.14em] uppercase` for small labels, `text-primary`/`bg-primary/10` for active states. Never plain unstyled shadcn defaults beside these.
- Time is IST everywhere (`src/lib/time.ts`); grouping by day must use IST calendar days, never UTC arithmetic.
- Pure logic (grouping, deferred deletes, page walking) lives in `src/lib/**` with vitest tests; components are verified in a real browser (the Playwright task), never jsdom.
- Every action that removes a row shows a 5-second undo toast; delete is deferred until the toast closes; navigation away flushes pending deletes with `keepalive` requests.
- A cursor is never reused across a filter change: changing `q` or `status` discards `nextCursor` and reloads from the first page.
- Gates before each commit: `npx tsc --noEmit` clean, `npm test` green. Commit message: imperative summary, blank line, trailer `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`. `.superpowers/` is git-ignored; never add it.
- Do not run `npm run build`. Do not touch the backend or CLI repos.

## Design language

The reference is Claude.ai's sidebar: quiet, dense, one-line rows, date groups, actions on hover.

| Element | Treatment |
| --- | --- |
| Rail width | keep `SIDEBAR_WIDTH` 16rem; icon rail when collapsed |
| Group label | `font-mono text-[10px] tracking-[0.16em] uppercase text-muted-foreground/60 px-2 pt-3 pb-1` |
| Row | `h-8 rounded-md px-2 text-[13px]`; hover `bg-sidebar-accent`; active `bg-sidebar-primary/10 text-sidebar-primary` with the existing left hairline |
| Row title | single line, `truncate`; pinned rows carry a 3px `PinIcon` at the end |
| Kebab | `SidebarMenuAction showOnHover` (already in `components/ui/sidebar.tsx`), always visible on coarse pointers via `max-md:opacity-100` |
| Search | `SidebarInput` with a `SearchIcon` prefix and `⌘K` kbd hint (`components/ui/kbd.tsx`) |
| Skeleton row | `SidebarMenuSkeleton` |
| Table | `components/ui/table.tsx`; header cells `ds-label`-style mono caps; row hover `bg-muted/40`; title cell `font-medium` |
| Status pill | `Plan ready` → `text-primary border-primary/35 bg-[color-mix(in_oklab,var(--nexus-accent)_12%,transparent)]`; `In progress` → muted; `Archived` → `text-muted-foreground border-border` |
| Cards | `vc-card rounded-2xl border border-border/70 bg-card/70` (as `session-list.tsx` does today) |
| Sheet | `theme-nexus` on `SheetContent` (portalled — see `install-fab.tsx`), right on desktop, bottom on phones |

---

## File structure

**Create**
- `src/app/api/chat/[sessionId]/route.ts` — `PATCH` (title/pinned/modes), `DELETE`.
- `src/app/api/chat/[sessionId]/archive/route.ts`, `src/app/api/chat/[sessionId]/unarchive/route.ts` — `POST`.
- `src/app/api/projects/route.ts` — `GET` (paged), `src/app/api/projects/[id]/install-token/route.ts` — `POST`.
- `src/lib/chat/session-client.ts` — browser-side calls to the handlers above, returning result objects.
- `src/lib/chat/session-groups.ts` + `.test.ts` — IST date grouping.
- `src/lib/chat/deferred-actions.ts` + `.test.ts` — the undo/deferred-delete engine.
- `src/lib/chat/sessions-paging.ts` + `.test.ts` — page-number over keyset (server-only walker).
- `src/lib/chat/use-session-actions.ts` — the hook every surface uses.
- `src/components/playbook/session-rail.tsx` — the grouped, paginated, searchable list.
- `src/components/playbook/primary-nav.tsx` — the four nav items.
- `src/components/playbook/command-palette.tsx` — `⌘K`.
- `src/components/chat/sessions-table.tsx` — the MVP Plan table (client island).
- `src/components/chat/session-filters.tsx` — search + status filter bound to the URL.
- `src/components/playbook/projects-list.tsx` — cards + Load more (client island).
- `src/components/playbook/project-detail.tsx`, `src/components/playbook/reinstall-sheet.tsx`, `src/components/playbook/project-gates.tsx`.
- `src/app/dashboard/projects/[id]/page.tsx`.
- `scripts/smoke-phase2.mjs` — Playwright visual smoke.

**Modify**
- `src/components/playbook/app-sidebar.tsx` — composition of header/nav/rail/footer; `NewSessionButton` and `SidebarUserMenu` kept.
- `src/components/chat/session-menu.tsx` — callback-driven, inline-rename capable.
- `src/components/playbook/topbar.tsx` — uses the hook for its `SessionMenu`.
- `src/app/dashboard/layout.tsx` — passes the page, mounts `Toaster` + `CommandPalette`.
- `src/app/dashboard/plan/page.tsx` — the table.
- `src/app/dashboard/projects/page.tsx` — paged list.
- `src/lib/chat/install-command.ts` (+ test) — optional project `name`.
- `src/lib/chat/actions.ts` — trimmed to what still has a caller (`refreshSessions`); the three action wrappers are deleted once nothing imports them.
- `package.json` — `@playwright/test` devDependency + `"smoke:phase2"` script.

---

### Task 1: Route handlers and the browser client for session and project actions

**Files:**
- Create: `src/app/api/chat/[sessionId]/route.ts`, `src/app/api/chat/[sessionId]/archive/route.ts`, `src/app/api/chat/[sessionId]/unarchive/route.ts`, `src/app/api/projects/route.ts`, `src/app/api/projects/[id]/install-token/route.ts`, `src/lib/chat/session-client.ts`
- Test: `src/lib/chat/session-client.test.ts`

**Interfaces:**
- Consumes (server-only `src/lib/chat/api.ts`): `renameSession(id, title)`, `pinSession(id, pinned)`, `updateModes(id, modes)`, `archiveSession(id)`, `unarchiveSession(id)`, `deleteSession(id)`, `listProjects({ limit, cursor })`, `projectInstallToken(id)`, `ApiError`.
- Produces (browser): `type ActionResult<T = void> = { ok: true; data: T } | { ok: false; message: string }`; `sessionClient.rename(id, title)`, `.pin(id, pinned)`, `.archive(id)`, `.unarchive(id)`, `.remove(id, { keepalive? })`, `.search(q, limit?)` → `Page<ChatSession>`, `.page(cursor)` → `Page<ChatSession>`; `projectClient.page(cursor?)` → `Page<Project>`, `.installToken(id)` → `{ token, expiresAt }`; `parseResult<T>(response)`.

- [ ] **Step 1: Write the failing test for the result parser**

```ts
// src/lib/chat/session-client.test.ts
import { describe, expect, it } from "vitest";
import { parseResult } from "@/lib/chat/session-client";

function res(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: body === undefined ? {} : { "content-type": "application/json" },
  });
}

describe("parseResult", () => {
  it("returns data on a JSON 200", async () => {
    expect(await parseResult<{ id: string }>(res(200, { id: "a" }))).toEqual({ ok: true, data: { id: "a" } });
  });
  it("treats 204 as ok with undefined data", async () => {
    expect(await parseResult(res(204, undefined))).toEqual({ ok: true, data: undefined });
  });
  it("surfaces the envelope message on failure", async () => {
    expect(await parseResult(res(404, { error: { code: "NOT_FOUND", message: "Session not found" } }))).toEqual({
      ok: false,
      message: "Session not found",
    });
  });
  it("falls back to a generic message when the body is not JSON", async () => {
    const r = await parseResult(new Response("boom", { status: 502 }));
    expect(r).toEqual({ ok: false, message: "Something went wrong. Please try again." });
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/lib/chat/session-client.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the route handlers**

`src/app/api/chat/[sessionId]/route.ts`:

```ts
import type { NextRequest } from "next/server";

import { ApiError } from "@/lib/auth/api";
import { deleteSession, pinSession, renameSession, updateModes } from "@/lib/chat/api";

/**
 * Per-session mutations for the browser.
 *
 * Route handlers rather than server actions: the sidebar updates optimistically and only needs
 * a yes/no back, and a server action's revalidation would re-render the whole layout for every
 * pin. The client calls `router.refresh()` itself, once, when it decides the list is stale.
 */

type Params = { params: Promise<{ sessionId: string }> };

export async function PATCH(request: NextRequest, { params }: Params): Promise<Response> {
  const { sessionId } = await params;
  const body = (await request.json().catch(() => null)) as
    | { title?: unknown; pinned?: unknown; modes?: unknown }
    | null;
  if (!body) return errorResponse("VALIDATION_ERROR", "Nothing to update.", 422);

  try {
    if (typeof body.title === "string") {
      const title = body.title.trim().slice(0, 200);
      if (title.length === 0) return errorResponse("VALIDATION_ERROR", "Give the session a name.", 422);
      return Response.json(await renameSession(sessionId, title));
    }
    if (typeof body.pinned === "boolean") return Response.json(await pinSession(sessionId, body.pinned));
    if (body.modes && typeof body.modes === "object") {
      return Response.json(await updateModes(sessionId, body.modes as Parameters<typeof updateModes>[1]));
    }
    return errorResponse("VALIDATION_ERROR", "Nothing to update.", 422);
  } catch (error) {
    return fromError(error, "Could not update this session.");
  }
}

export async function DELETE(_request: NextRequest, { params }: Params): Promise<Response> {
  const { sessionId } = await params;
  try {
    await deleteSession(sessionId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return fromError(error, "Could not delete this session.");
  }
}

export function errorResponse(code: string, message: string, status: number): Response {
  return Response.json({ error: { code, message } }, { status });
}

export function fromError(error: unknown, fallback: string): Response {
  if (error instanceof ApiError) return errorResponse(error.code, error.message, error.status || 502);
  return errorResponse("UPSTREAM_ERROR", fallback, 502);
}
```

Next forbids extra exports from route files in some configurations; if `npx tsc`/Next complains about `errorResponse`/`fromError` being exported from a route module, move them to `src/lib/api-route.ts` and import them in every handler in this task (and refactor `src/app/api/chat/sessions/route.ts` to use the same helper while you are there).

`src/app/api/chat/[sessionId]/archive/route.ts`:

```ts
import type { NextRequest } from "next/server";

import { archiveSession } from "@/lib/chat/api";
import { fromError } from "@/lib/api-route";

export async function POST(_request: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  try {
    await archiveSession(sessionId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return fromError(error, "Could not archive this session.");
  }
}
```

`unarchive/route.ts` is identical with `unarchiveSession` and "Could not restore this session.".

`src/app/api/projects/route.ts`:

```ts
import type { NextRequest } from "next/server";

import { listProjects } from "@/lib/chat/api";

/** Later pages of projects for the Load more button. First page is server-rendered. */
export async function GET(request: NextRequest): Promise<Response> {
  const url = new URL(request.url);
  const page = await listProjects({
    limit: 20,
    cursor: url.searchParams.get("cursor") ?? undefined,
  });
  return Response.json(page);
}
```

`src/app/api/projects/[id]/install-token/route.ts`:

```ts
import type { NextRequest } from "next/server";

import { projectInstallToken } from "@/lib/chat/api";
import { fromError } from "@/lib/api-route";

/** Mint a reinstall token for a project, on demand — never on page load. */
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    return Response.json(await projectInstallToken(id));
  } catch (error) {
    return fromError(error, "Could not create an install token.");
  }
}
```

- [ ] **Step 4: Write the browser client**

```ts
// src/lib/chat/session-client.ts
import type { ChatSession, Page, Project } from "@/lib/chat/api";

/**
 * The browser's side of session and project actions.
 *
 * Every function talks to a Next route handler — never to the backend — and returns a result
 * object rather than throwing, because every caller renders the failure (a toast, an inline
 * message) instead of crashing a list.
 */

export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; message: string };

const GENERIC = "Something went wrong. Please try again.";

export async function parseResult<T = void>(response: Response): Promise<ActionResult<T>> {
  if (response.status === 204) return { ok: true, data: undefined as T };
  const body = (await response.json().catch(() => null)) as
    | (T & { error?: undefined })
    | { error: { message?: string } }
    | null;
  if (!response.ok || body === null) {
    const message = body && "error" in body && body.error?.message ? body.error.message : GENERIC;
    return { ok: false, message };
  }
  return { ok: true, data: body as T };
}

async function send<T = void>(input: string, init: RequestInit): Promise<ActionResult<T>> {
  try {
    return await parseResult<T>(await fetch(input, init));
  } catch {
    return { ok: false, message: "Could not reach the server. Please try again." };
  }
}

const json = (body: unknown): RequestInit => ({
  method: "PATCH",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export const sessionClient = {
  rename: (id: string, title: string) => send<ChatSession>(`/api/chat/${id}`, json({ title })),
  pin: (id: string, pinned: boolean) => send<ChatSession>(`/api/chat/${id}`, json({ pinned })),
  archive: (id: string) => send(`/api/chat/${id}/archive`, { method: "POST" }),
  unarchive: (id: string) => send(`/api/chat/${id}/unarchive`, { method: "POST" }),
  /** `keepalive` lets a deferred delete survive the tab closing. */
  remove: (id: string, options: { keepalive?: boolean } = {}) =>
    send(`/api/chat/${id}`, { method: "DELETE", keepalive: options.keepalive ?? false }),
  search: (q: string, limit = 50) =>
    send<Page<ChatSession>>(`/api/chat/sessions?q=${encodeURIComponent(q)}&limit=${limit}`, { method: "GET" }),
  page: (cursor: string, limit = 20) =>
    send<Page<ChatSession>>(`/api/chat/sessions?cursor=${encodeURIComponent(cursor)}&limit=${limit}`, { method: "GET" }),
};

export const projectClient = {
  page: (cursor?: string) =>
    send<Page<Project>>(cursor ? `/api/projects?cursor=${encodeURIComponent(cursor)}` : "/api/projects", { method: "GET" }),
  installToken: (id: string) =>
    send<{ token: string; expiresAt: string }>(`/api/projects/${id}/install-token`, { method: "POST" }),
};
```

- [ ] **Step 5: Run the test, typecheck**

Run: `npx vitest run src/lib/chat/session-client.test.ts && npx tsc --noEmit`
Expected: 4 passed; tsc clean.

- [ ] **Step 6: Commit**

```bash
git add src/app/api src/lib/chat/session-client.ts src/lib/chat/session-client.test.ts src/lib/api-route.ts
git commit -m "Add route handlers and a browser client for session and project actions

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

(Omit `src/lib/api-route.ts` from the add if you did not need to create it.)

---

### Task 2: IST date grouping for the rail

**Files:**
- Create: `src/lib/chat/session-groups.ts`
- Test: `src/lib/chat/session-groups.test.ts`

**Interfaces:**
- Consumes: `ChatSession` (`pinnedAt`, `lastMessageAt`, `createdAt`), `istDay` from `src/lib/time.ts`.
- Produces: `type SessionGroup = { key: "pinned" | "today" | "yesterday" | "week" | "month" | "older"; label: string; sessions: ChatSession[] }`; `groupSessions(sessions: ChatSession[], now?: Date): SessionGroup[]` (only non-empty groups, in that order); `activityOf(session): string`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { groupSessions } from "@/lib/chat/session-groups";
import type { ChatSession } from "@/lib/chat/api";

const base: ChatSession = {
  id: "x", title: "t", status: "ACTIVE", planReady: false, tier: null, stack: null, plan: null,
  messageCount: 0, createdAt: "2026-09-01T00:00:00.000Z", lastMessageAt: null,
  pinnedAt: null, modes: { search: false, think: false, research: false }, planVersion: 0, hasReview: false,
};
const s = (id: string, last: string, extra: Partial<ChatSession> = {}): ChatSession => ({ ...base, id, lastMessageAt: last, ...extra });

// "now" is 2026-09-03 10:00 IST == 04:30Z
const NOW = new Date("2026-09-03T04:30:00.000Z");

describe("groupSessions", () => {
  it("groups by IST calendar day, not by 24-hour windows", () => {
    const groups = groupSessions(
      [
        s("a", "2026-09-02T20:00:00.000Z"), // 01:30 IST on the 3rd → today
        s("b", "2026-09-02T17:00:00.000Z"), // 22:30 IST on the 2nd → yesterday
        s("c", "2026-08-30T10:00:00.000Z"), // 4 days ago → previous 7 days
        s("d", "2026-08-10T10:00:00.000Z"), // 24 days ago → previous 30 days
        s("e", "2026-07-01T10:00:00.000Z"), // older
      ],
      NOW,
    );
    expect(groups.map((g) => [g.key, g.sessions.map((x) => x.id)])).toEqual([
      ["today", ["a"]],
      ["yesterday", ["b"]],
      ["week", ["c"]],
      ["month", ["d"]],
      ["older", ["e"]],
    ]);
  });

  it("puts pinned sessions first regardless of date and omits empty groups", () => {
    const groups = groupSessions(
      [s("p", "2026-07-01T10:00:00.000Z", { pinnedAt: "2026-09-01T00:00:00.000Z" }), s("a", "2026-09-03T03:00:00.000Z")],
      NOW,
    );
    expect(groups.map((g) => g.key)).toEqual(["pinned", "today"]);
    expect(groups[0]!.label).toBe("Pinned");
  });

  it("falls back to createdAt when there is no message yet", () => {
    const groups = groupSessions([s("n", null as unknown as string, { lastMessageAt: null, createdAt: "2026-09-03T03:00:00.000Z" })], NOW);
    expect(groups[0]!.key).toBe("today");
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/lib/chat/session-groups.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

```ts
// src/lib/chat/session-groups.ts
import type { ChatSession } from "@/lib/chat/api";
import { istDay } from "@/lib/time";

/**
 * The rail's date groups, in IST.
 *
 * Day boundaries are IST calendar days (the same clock the transcript stamps use), so a session
 * touched at 1am IST is "Today" even though it is still yesterday in UTC. The week and month
 * buckets are counted in whole IST days from today, which is what a founder means by "the last
 * seven days".
 */
export type SessionGroupKey = "pinned" | "today" | "yesterday" | "week" | "month" | "older";

export type SessionGroup = { key: SessionGroupKey; label: string; sessions: ChatSession[] };

const LABELS: Record<SessionGroupKey, string> = {
  pinned: "Pinned",
  today: "Today",
  yesterday: "Yesterday",
  week: "Previous 7 days",
  month: "Previous 30 days",
  older: "Older",
};

const ORDER: SessionGroupKey[] = ["pinned", "today", "yesterday", "week", "month", "older"];

/** The instant a session was last active: its last message, or its creation. */
export function activityOf(session: ChatSession): string {
  return session.lastMessageAt ?? session.createdAt;
}

/** Whole IST days between two instants, by calendar day rather than by 24-hour spans. */
function istDaysBetween(earlierIso: string, laterIso: string): number {
  const toUtcMidnight = (iso: string) => {
    // istDay renders "3 Sept 2026"; re-parse it as a UTC date so subtraction counts calendar days.
    const [d, m, y] = istDay(iso).split(" ");
    return Date.UTC(Number(y), MONTHS.indexOf((m ?? "").slice(0, 3)), Number(d));
  };
  return Math.round((toUtcMidnight(laterIso) - toUtcMidnight(earlierIso)) / 86_400_000);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function keyFor(session: ChatSession, now: Date): SessionGroupKey {
  if (session.pinnedAt) return "pinned";
  const days = istDaysBetween(activityOf(session), now.toISOString());
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return "week";
  if (days < 30) return "month";
  return "older";
}

export function groupSessions(sessions: ChatSession[], now: Date = new Date()): SessionGroup[] {
  const buckets = new Map<SessionGroupKey, ChatSession[]>();
  for (const session of sessions) {
    const key = keyFor(session, now);
    const list = buckets.get(key) ?? [];
    list.push(session);
    buckets.set(key, list);
  }
  return ORDER.filter((key) => buckets.has(key)).map((key) => ({
    key,
    label: LABELS[key],
    sessions: buckets.get(key)!,
  }));
}
```

`istDay` for en-IN produces strings like `3 Sept 2026` — check the exact month abbreviation `Intl` emits for September in `src/lib/time.test.ts` or by running `node -e "console.log(new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'}).format(new Date('2026-09-03T04:30:00Z')))"`; the `slice(0, 3)` handles `Sept`. If the format differs from `<day> <month> <year>`, parse with a regex on the three tokens instead of `split(" ")`.

- [ ] **Step 4: Run the test**

Run: `npx vitest run src/lib/chat/session-groups.test.ts`
Expected: 3 passed.

- [ ] **Step 5: Commit**

```bash
git add src/lib/chat/session-groups.ts src/lib/chat/session-groups.test.ts
git commit -m "Group sessions by IST day for the rail

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 3: The deferred-action engine behind undo

**Files:**
- Create: `src/lib/chat/deferred-actions.ts`
- Test: `src/lib/chat/deferred-actions.test.ts`

**Interfaces:**
- Produces: `class DeferredActions { constructor(opts?: { delayMs?: number; setTimeout?; clearTimeout? }); schedule(id: string, run: () => void | Promise<void>): void; undo(id: string): boolean; has(id): boolean; flush(): Promise<void>; pending(): string[] }` — `schedule` replaces an existing entry for the same id (its timer is cleared); `undo` cancels without running; `flush` runs every pending action immediately (used on `pagehide`/route change).

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it, vi } from "vitest";
import { DeferredActions } from "@/lib/chat/deferred-actions";

describe("DeferredActions", () => {
  it("runs the action after the delay", () => {
    vi.useFakeTimers();
    const run = vi.fn();
    const d = new DeferredActions({ delayMs: 5000 });
    d.schedule("a", run);
    vi.advanceTimersByTime(4999);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(1);
    expect(d.pending()).toEqual([]);
    vi.useRealTimers();
  });

  it("undo cancels the action", () => {
    vi.useFakeTimers();
    const run = vi.fn();
    const d = new DeferredActions({ delayMs: 5000 });
    d.schedule("a", run);
    expect(d.undo("a")).toBe(true);
    expect(d.undo("a")).toBe(false);
    vi.advanceTimersByTime(6000);
    expect(run).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("rescheduling the same id replaces the earlier action", () => {
    vi.useFakeTimers();
    const first = vi.fn();
    const second = vi.fn();
    const d = new DeferredActions({ delayMs: 1000 });
    d.schedule("a", first);
    d.schedule("a", second);
    vi.advanceTimersByTime(1000);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("flush runs everything pending at once", async () => {
    vi.useFakeTimers();
    const a = vi.fn();
    const b = vi.fn(async () => {});
    const d = new DeferredActions({ delayMs: 5000 });
    d.schedule("a", a);
    d.schedule("b", b);
    await d.flush();
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
    expect(d.pending()).toEqual([]);
    vi.advanceTimersByTime(6000);
    expect(a).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/lib/chat/deferred-actions.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

```ts
// src/lib/chat/deferred-actions.ts
/**
 * Actions that happen after a grace period unless undone.
 *
 * The undo toast promises "delete in 5 seconds unless you say otherwise", and the only way to
 * keep that promise honestly is to not send the request until the 5 seconds are up. This holds
 * the timers; the UI holds the toast. `flush` exists for the moment the founder leaves the page:
 * a pending delete they did not undo must still happen.
 */
type Run = () => void | Promise<void>;

export class DeferredActions {
  private readonly delayMs: number;
  private readonly timers = new Map<string, { handle: ReturnType<typeof setTimeout>; run: Run }>();

  constructor(options: { delayMs?: number } = {}) {
    this.delayMs = options.delayMs ?? 5000;
  }

  schedule(id: string, run: Run): void {
    this.cancel(id);
    const handle = setTimeout(() => {
      this.timers.delete(id);
      void run();
    }, this.delayMs);
    this.timers.set(id, { handle, run });
  }

  /** True if there was something to undo. */
  undo(id: string): boolean {
    return this.cancel(id);
  }

  has(id: string): boolean {
    return this.timers.has(id);
  }

  pending(): string[] {
    return [...this.timers.keys()];
  }

  async flush(): Promise<void> {
    const entries = [...this.timers.entries()];
    this.timers.clear();
    for (const [, { handle }] of entries) clearTimeout(handle);
    await Promise.all(entries.map(([, { run }]) => run()));
  }

  private cancel(id: string): boolean {
    const entry = this.timers.get(id);
    if (!entry) return false;
    clearTimeout(entry.handle);
    this.timers.delete(id);
    return true;
  }
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run src/lib/chat/deferred-actions.test.ts`
Expected: 4 passed.

- [ ] **Step 5: Commit**

```bash
git add src/lib/chat/deferred-actions.ts src/lib/chat/deferred-actions.test.ts
git commit -m "Add the deferred-action engine behind undo toasts

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 4: `useSessionActions`, the callback-driven `SessionMenu`, and the Toaster

**Files:**
- Create: `src/lib/chat/use-session-actions.ts`
- Modify: `src/components/chat/session-menu.tsx`, `src/components/playbook/topbar.tsx`, `src/components/chat/session-list.tsx`, `src/app/dashboard/layout.tsx`, `src/lib/chat/actions.ts`

**Interfaces:**
- Consumes: `sessionClient` (Task 1), `DeferredActions` (Task 3), `toast` + `Toaster` from `components/ui/toast.tsx`.
- Produces: `useSessionActions(options: { onRemoved?(id): void; onRestored?(session: ChatSession): void; onRenamed?(id, title): void; onPinned?(session: ChatSession): void; redirectTo?: string | ((id: string) => string | undefined) }): { rename(id, title): Promise<ActionResult<ChatSession>>; pin(id, pinned): Promise<ActionResult<ChatSession>>; archive(session: ChatSession): void; remove(session: ChatSession): void; busy: Set<string> }` — archive and remove are optimistic: they call `onRemoved(id)` immediately, show a 5 s toast with Undo, and on undo call `onRestored(session)`. Archive sends the request at once (undo → `unarchive`); remove defers the request through `DeferredActions` (undo → cancel). After a completed remove/archive the hook calls `router.refresh()`; when the removed session is the current route it pushes `redirectTo` first.
- `SessionMenu` props become: `{ session: ChatSession; actions: ReturnType<typeof useSessionActions>; onRenameInline?(): void; className?; align?: "start" | "end" }`. When `onRenameInline` is given, "Rename" calls it (the rail's inline editor); otherwise it opens the existing `RenameDialog`. The menu items are Pin/Unpin · Rename · Archive · Delete (delete keeps the confirm dialog).

- [ ] **Step 1: Write the hook**

```ts
// src/lib/chat/use-session-actions.ts
"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";

import type { ChatSession } from "@/lib/chat/api";
import { sessionClient } from "@/lib/chat/session-client";
import type { ActionResult } from "@/lib/chat/session-client";
import { DeferredActions } from "@/lib/chat/deferred-actions";
import { toast } from "@/components/ui/toast";
import { routes } from "@/lib/routes";

/**
 * Every session action, once.
 *
 * The rail, the table and the topbar all pin, rename, archive and delete; this is the one
 * place that knows the optimistic order of operations, the undo toast, and when the router
 * needs a refresh. Callers supply how THEIR list reacts (`onRemoved`, `onRestored`) and nothing
 * else.
 */
export type SessionActionHandlers = {
  onRemoved?: (id: string) => void;
  onRestored?: (session: ChatSession) => void;
  onRenamed?: (id: string, title: string) => void;
  onPinned?: (session: ChatSession) => void;
  /** Where to go when the session being acted on is the one on screen. */
  redirectTo?: string;
};

const UNDO_MS = 5000;

export function useSessionActions(handlers: SessionActionHandlers = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const deferred = React.useRef<DeferredActions | null>(null);
  deferred.current ??= new DeferredActions({ delayMs: UNDO_MS });
  const [busy, setBusy] = React.useState<Set<string>>(() => new Set());

  // A tab closed mid-countdown must still honour the delete the founder did not undo.
  React.useEffect(() => {
    const flush = () => void deferred.current?.flush();
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const mark = React.useCallback((id: string, on: boolean) => {
    setBusy((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const leaveIfCurrent = React.useCallback(
    (id: string) => {
      if (pathname === routes.planSession(id)) router.push(handlers.redirectTo ?? routes.plan);
    },
    [pathname, router, handlers.redirectTo],
  );

  const rename = React.useCallback(
    async (id: string, title: string): Promise<ActionResult<ChatSession>> => {
      mark(id, true);
      const result = await sessionClient.rename(id, title);
      mark(id, false);
      if (result.ok) {
        handlers.onRenamed?.(id, result.data.title);
        router.refresh();
      }
      return result;
    },
    [handlers, mark, router],
  );

  const pin = React.useCallback(
    async (id: string, pinned: boolean): Promise<ActionResult<ChatSession>> => {
      const result = await sessionClient.pin(id, pinned);
      if (result.ok) {
        handlers.onPinned?.(result.data);
        router.refresh();
      } else {
        toast.add({ type: "error", title: result.message });
      }
      return result;
    },
    [handlers, router],
  );

  const archive = React.useCallback(
    (session: ChatSession) => {
      handlers.onRemoved?.(session.id);
      leaveIfCurrent(session.id);
      void sessionClient.archive(session.id).then((result) => {
        if (!result.ok) {
          handlers.onRestored?.(session);
          toast.add({ type: "error", title: result.message });
          return;
        }
        toast.add({
          title: "Session archived",
          description: session.title,
          timeout: UNDO_MS,
          actionProps: {
            children: "Undo",
            onClick: () => {
              void sessionClient.unarchive(session.id).then((undo) => {
                if (undo.ok) handlers.onRestored?.(session);
                else toast.add({ type: "error", title: undo.message });
                router.refresh();
              });
            },
          },
          onClose: () => router.refresh(),
        });
      });
    },
    [handlers, leaveIfCurrent, router],
  );

  const remove = React.useCallback(
    (session: ChatSession) => {
      handlers.onRemoved?.(session.id);
      leaveIfCurrent(session.id);
      deferred.current!.schedule(session.id, async () => {
        const result = await sessionClient.remove(session.id, { keepalive: true });
        if (!result.ok) {
          handlers.onRestored?.(session);
          toast.add({ type: "error", title: result.message });
        }
        router.refresh();
      });
      toast.add({
        title: "Session deleted",
        description: session.title,
        timeout: UNDO_MS,
        actionProps: {
          children: "Undo",
          onClick: () => {
            if (deferred.current!.undo(session.id)) handlers.onRestored?.(session);
          },
        },
      });
    },
    [handlers, leaveIfCurrent, router],
  );

  return { rename, pin, archive, remove, busy };
}
```

Check `@base-ui/react/toast`'s `ToastManager.add` option names in `node_modules/@base-ui/react/toast/` (`title`, `description`, `type`, `timeout`, `actionProps`, `onClose` are the documented fields). If `actionProps` is not accepted by the installed version, render the Undo button through the `ToastAction` slot by passing `data: { undo }` and reading it in `components/ui/toast.tsx`'s `ToastList` — keep the change minimal and note it in the report.

- [ ] **Step 2: Rewrite `session-menu.tsx`**

Keep `RenameDialog`, `InlineError`, and the delete `AlertDialog` as they are. Replace the component's props and handlers:

```tsx
export function SessionMenu({
  session,
  actions,
  onRenameInline,
  className,
  align = "end",
}: {
  session: ChatSession;
  actions: ReturnType<typeof useSessionActions>;
  onRenameInline?: () => void;
  className?: string;
  align?: "start" | "end";
}) {
  const [renaming, setRenaming] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const pending = actions.busy.has(session.id);

  async function onRename(nextTitle: string) {
    setError(null);
    const result = await actions.rename(session.id, nextTitle.trim());
    if (!result.ok) return setError(result.message);
    setRenaming(false);
  }

  const items = (
    <DropdownMenuContent align={align} className="w-44">
      <DropdownMenuItem onClick={(e) => { e.preventDefault(); void actions.pin(session.id, !session.pinnedAt); }}>
        {session.pinnedAt ? <PinOffIcon /> : <PinIcon />}
        {session.pinnedAt ? "Unpin" : "Pin"}
      </DropdownMenuItem>
      <DropdownMenuItem onClick={(e) => { e.preventDefault(); setError(null); if (onRenameInline) onRenameInline(); else setRenaming(true); }}>
        <PencilLineIcon />
        Rename
      </DropdownMenuItem>
      {session.status === "ARCHIVED" ? (
        <DropdownMenuItem onClick={(e) => { e.preventDefault(); void sessionClientUnarchive(); }}>
          <ArchiveRestoreIcon />
          Restore
        </DropdownMenuItem>
      ) : (
        <DropdownMenuItem onClick={(e) => { e.preventDefault(); actions.archive(session); }}>
          <ArchiveIcon />
          Archive
        </DropdownMenuItem>
      )}
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" onClick={(e) => { e.preventDefault(); setError(null); setConfirming(true); }}>
        <Trash2Icon />
        Delete session
      </DropdownMenuItem>
    </DropdownMenuContent>
  );
  // ...trigger, RenameDialog(open=renaming, title=session.title, pending, error, onOpenChange, onSubmit=onRename),
  // AlertDialog confirm whose action calls `actions.remove(session); setConfirming(false)` (no await — remove is optimistic).
}
```

Add `restore` to the hook for the archived-table case: `restore(session)` → `sessionClient.unarchive` then `router.refresh()`, with an error toast on failure; use it for the "Restore" item instead of the placeholder `sessionClientUnarchive()` above. The delete confirm dialog no longer shows a spinner (the request is deferred); its action button reads "Delete" and closes immediately.

- [ ] **Step 3: Adapt the callers**

- `topbar.tsx`: it only has `sessionId`, not the session. Change the `Topbar` props to `{ session?: ChatSession }` and have `src/components/chat/chat-session-view.tsx` (or wherever `Topbar` gets `sessionTitle` today — grep `sessionTitle`) pass the whole session. If nothing passes `sessionTitle` today (the layout renders `<Topbar />` bare), keep the regex-derived `sessionId` and render the menu only when a session object is available via a small client store: simplest correct option — export a `TopbarSession` context from `topbar.tsx` (`React.createContext<ChatSession | null>`), wrap `ChatSessionView`'s render in `<TopbarSession.Provider value={session}>`... but providers inside the page cannot reach a layout-level topbar. So: move the topbar's session menu INTO `chat-session-view.tsx`'s own header row (it already renders the session title area; grep for where the title is shown) and delete the topbar's `SessionMenu` and its regex. The topbar keeps trigger, label, theme switch and View site.
- `session-list.tsx` (RSC) is replaced by the table in Task 7; for this task make it compile by removing its `SessionMenu` usage (the kebab on the dashboard-overview cards is dropped; the overview links to the session, actions live in the rail and table).
- `layout.tsx`: wrap the tree in `<Toaster>` (from `components/ui/toast.tsx`) inside `TooltipProvider`, so toasts render on every dashboard page.
- `actions.ts`: delete `renameSessionAction`, `archiveSessionAction`, `deleteSessionAction` (grep first: after this task nothing imports them); keep `refreshSessions` only if something still imports it, otherwise delete the file.

- [ ] **Step 4: Typecheck and tests**

Run: `npx tsc --noEmit && npm test`
Expected: clean; all tests pass (no new tests in this task — the hook is browser-verified in Task 10).

- [ ] **Step 5: Commit**

```bash
git add src/lib/chat/use-session-actions.ts src/components/chat/session-menu.tsx src/components/playbook/topbar.tsx src/components/chat/session-list.tsx src/components/chat/chat-session-view.tsx src/app/dashboard/layout.tsx src/lib/chat/actions.ts
git commit -m "Drive every session action through one hook with undo toasts

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5: The session rail and the rebuilt sidebar

**Files:**
- Create: `src/components/playbook/session-rail.tsx`, `src/components/playbook/primary-nav.tsx`
- Modify: `src/components/playbook/app-sidebar.tsx`, `src/app/dashboard/layout.tsx`

**Interfaces:**
- Consumes: `Page<ChatSession>` from `listSessions()`, `groupSessions` (Task 2), `useSessionActions` + `SessionMenu` (Task 4), `sessionClient.page/search` (Task 1), sidebar primitives (`SidebarGroup`, `SidebarGroupLabel`, `SidebarMenu`, `SidebarMenuItem`, `SidebarMenuButton`, `SidebarMenuAction`, `SidebarMenuSkeleton`, `SidebarInput`).
- Produces: `<AppSidebar initial={Page<ChatSession>} />`; `<SessionRail initial={Page<ChatSession>} />`; `<PrimaryNav />`.

- [ ] **Step 1: `primary-nav.tsx`**

Move `NAV` and `isActiveNav` out of `app-sidebar.tsx` into this file and export `PrimaryNav()` rendering the same `SidebarGroup` of four `SidebarMenuButton`s. No behaviour change.

- [ ] **Step 2: `session-rail.tsx`**

```tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageSquareIcon, PinIcon, SearchIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { ChatSession, Page } from "@/lib/chat/api";
import { sessionClient } from "@/lib/chat/session-client";
import { groupSessions } from "@/lib/chat/session-groups";
import { useSessionActions } from "@/lib/chat/use-session-actions";
import { SessionMenu } from "@/components/chat/session-menu";
import { Kbd } from "@/components/ui/kbd";
import {
  SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarInput, SidebarMenu,
  SidebarMenuAction, SidebarMenuButton, SidebarMenuItem, SidebarMenuSkeleton,
} from "@/components/ui/sidebar";
import { routes } from "@/lib/routes";

/**
 * The session list, as a rail.
 *
 * The first page arrives from the layout (server-rendered, same URL as the pages beneath it, so
 * it costs no extra request). Everything after that — later pages, search, the optimistic
 * result of an action — is client state here. When the layout re-renders with a fresh first
 * page (after a chat turn's `router.refresh()`), it is authoritative: it replaces the first
 * page and keeps any later pages already loaded, minus rows that now appear in the first page.
 */
const PAGE = 20;

type State = {
  items: ChatSession[];
  nextCursor: string | null;
  q: string;
  searching: boolean;
  loading: boolean;
};

export function SessionRail({ initial }: { initial: Page<ChatSession> }) {
  const pathname = usePathname();
  const [state, setState] = React.useState<State>({ items: initial.items, nextCursor: initial.nextCursor, q: "", searching: false, loading: false });
  const [editing, setEditing] = React.useState<string | null>(null);
  const sentinel = React.useRef<HTMLLIElement | null>(null);

  // A refreshed first page wins; later pages survive, deduplicated.
  React.useEffect(() => {
    setState((prev) => {
      if (prev.q) return prev;
      const firstIds = new Set(initial.items.map((s) => s.id));
      const later = prev.items.slice(PAGE).filter((s) => !firstIds.has(s.id));
      return { ...prev, items: [...initial.items, ...later], nextCursor: prev.items.length > PAGE ? prev.nextCursor : initial.nextCursor };
    });
  }, [initial]);

  const actions = useSessionActions({
    onRemoved: (id) => setState((p) => ({ ...p, items: p.items.filter((s) => s.id !== id) })),
    onRestored: (session) => setState((p) => ({ ...p, items: p.items.some((s) => s.id === session.id) ? p.items : [session, ...p.items] })),
    onRenamed: (id, title) => setState((p) => ({ ...p, items: p.items.map((s) => (s.id === id ? { ...s, title } : s)) })),
    onPinned: (session) => setState((p) => ({ ...p, items: p.items.map((s) => (s.id === session.id ? session : s)) })),
  });

  const loadMore = React.useCallback(async () => {
    if (state.loading || !state.nextCursor || state.q) return;
    setState((p) => ({ ...p, loading: true }));
    const result = await sessionClient.page(state.nextCursor);
    setState((p) => {
      if (!result.ok) return { ...p, loading: false };
      const seen = new Set(p.items.map((s) => s.id));
      return { ...p, loading: false, items: [...p.items, ...result.data.items.filter((s) => !seen.has(s.id))], nextCursor: result.data.nextCursor };
    });
  }, [state.loading, state.nextCursor, state.q]);

  // Infinite scroll: the sentinel row at the end asks for the next page when it becomes visible.
  React.useEffect(() => {
    const node = sentinel.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) void loadMore();
    }, { rootMargin: "120px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [loadMore]);

  // Search: debounced, replaces the list; clearing restores the paged list from the first page.
  React.useEffect(() => {
    if (!state.q) return;
    const q = state.q;
    const handle = setTimeout(async () => {
      setState((p) => ({ ...p, searching: true }));
      const result = await sessionClient.search(q);
      setState((p) => (p.q !== q ? p : { ...p, searching: false, items: result.ok ? result.data.items : [], nextCursor: null }));
    }, 250);
    return () => clearTimeout(handle);
  }, [state.q]);

  function setQuery(q: string) {
    setState((p) => (q ? { ...p, q } : { ...p, q: "", searching: false, items: initial.items, nextCursor: initial.nextCursor }));
  }

  const groups = groupSessions(state.items);

  return (
    <>
      <div className="relative px-2 group-data-[collapsible=icon]:hidden">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <SidebarInput value={state.q} onChange={(e) => setQuery(e.target.value)} placeholder="Search sessions" aria-label="Search sessions" className="pl-8 pr-12" />
        <Kbd className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2">⌘K</Kbd>
      </div>

      {state.items.length === 0 && !state.searching ? (
        <p className="px-4 py-3 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
          {state.q ? "No sessions match." : "No sessions yet. Start one to begin."}
        </p>
      ) : null}

      {groups.map((group) => (
        <SidebarGroup key={group.key} className="py-1">
          <SidebarGroupLabel className="font-mono text-[10px] tracking-[0.16em] uppercase text-muted-foreground/60">{group.label}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {group.sessions.map((session) => (
                <Row key={session.id} session={session} active={pathname === routes.planSession(session.id)} editing={editing === session.id}
                  onEdit={() => setEditing(session.id)} onEditDone={() => setEditing(null)} actions={actions} />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}

      <SidebarMenu>
        {(state.loading || state.searching) && [0, 1, 2].map((i) => <SidebarMenuItem key={i}><SidebarMenuSkeleton /></SidebarMenuItem>)}
        {state.nextCursor && !state.q && <li ref={sentinel} aria-hidden className="h-px" />}
      </SidebarMenu>
    </>
  );
}

function Row({ session, active, editing, onEdit, onEditDone, actions }: {
  session: ChatSession; active: boolean; editing: boolean; onEdit: () => void; onEditDone: () => void;
  actions: ReturnType<typeof useSessionActions>;
}) {
  const [draft, setDraft] = React.useState(session.title);
  React.useEffect(() => setDraft(session.title), [session.title]);

  async function commit() {
    const title = draft.trim();
    if (title && title !== session.title) await actions.rename(session.id, title);
    onEditDone();
  }

  return (
    <SidebarMenuItem>
      {editing ? (
        <input
          autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Session name" maxLength={200}
          onBlur={() => void commit()}
          onKeyDown={(e) => { if (e.key === "Enter") void commit(); if (e.key === "Escape") { setDraft(session.title); onEditDone(); } }}
          className="h-8 w-full rounded-md border border-primary/50 bg-background px-2 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      ) : (
        <SidebarMenuButton
          tooltip={session.title} isActive={active} render={<Link href={routes.planSession(session.id)} />}
          className={cn("h-8 pr-7 text-[13px]", active && "bg-sidebar-primary/10 text-sidebar-primary before:absolute before:inset-y-1 before:left-0 before:w-0.5 before:rounded-full before:bg-sidebar-primary")}
        >
          <MessageSquareIcon className="size-4 shrink-0 group-data-[collapsible=icon]:block" />
          <span className="truncate">{session.title}</span>
          {session.pinnedAt && <PinIcon className="ml-auto size-3 shrink-0 text-muted-foreground/70" />}
        </SidebarMenuButton>
      )}
      {!editing && (
        <SessionMenu
          session={session} actions={actions} onRenameInline={onEdit}
          // SidebarMenuAction is the trigger surface; SessionMenu renders its own DropdownMenuTrigger,
          // so pass className to place it: absolute right-1, shown on hover/focus, always on touch.
          className={cn("absolute top-1/2 right-1 -translate-y-1/2 size-6", "opacity-0 transition group-hover/menu-item:opacity-100 group-focus-within/menu-item:opacity-100 aria-expanded:opacity-100 data-popup-open:opacity-100 max-md:opacity-100", "group-data-[collapsible=icon]:hidden")}
        />
      )}
    </SidebarMenuItem>
  );
}
```

`SidebarMenuItem` already carries `group/menu-item` and `relative` (check `components/ui/sidebar.tsx`); if not, add `className="relative group/menu-item"` on the item. Keep the existing "button nested in a link is invalid HTML" arrangement: the menu is a sibling of the row, positioned over it.

- [ ] **Step 3: Rebuild `app-sidebar.tsx`**

```tsx
export function AppSidebar({ initial }: { initial: Page<ChatSession> }) {
  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="gap-3">
        <WorkspaceBrand className="px-1 pt-1 group-data-[collapsible=icon]:hidden" />
        <WorkspaceMark className="mx-auto hidden size-8 group-data-[collapsible=icon]:block" />
        <NewSessionButton />
      </SidebarHeader>
      <SidebarContent className="min-h-0 gap-0">
        <PrimaryNav />
        <SessionRail initial={initial} />
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu><SidebarMenuItem><SidebarUserMenu /></SidebarMenuItem></SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
```

Delete the old `NAV`, `isActiveNav`, `relativeDay`, and the inline session list from this file; keep `NewSessionButton` and `SidebarUserMenu` exactly as they are.

`layout.tsx`: `const sessions = await listSessions().catch(() => ({ items: [], nextCursor: null, total: 0 }));` and `<AppSidebar initial={sessions} />`.

- [ ] **Step 4: Typecheck, tests, and a manual look**

Run: `npx tsc --noEmit && npm test`
Expected: clean. Then start `npm run dev` (against a backend on `API_BASE_URL`; see Task 10's environment note) and confirm in a browser: groups render, hovering a row shows the kebab, Rename swaps to an input, Pin moves the row to Pinned, archive/delete show an undo toast and Undo brings the row back, scrolling to the end loads the next page (create 25+ sessions with the Phase 1 probe if the account has few). Note what you saw in the report.

- [ ] **Step 5: Commit**

```bash
git add src/components/playbook/session-rail.tsx src/components/playbook/primary-nav.tsx src/components/playbook/app-sidebar.tsx src/app/dashboard/layout.tsx
git commit -m "Rebuild the sidebar around a grouped, searchable, paginated session rail

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 6: The command palette

**Files:**
- Create: `src/components/playbook/command-palette.tsx`
- Modify: `src/app/dashboard/layout.tsx`

**Interfaces:**
- Consumes: `CommandDialog`, `CommandInput`, `CommandList`, `CommandEmpty`, `CommandGroup`, `CommandItem`, `CommandShortcut` from `components/ui/command.tsx`; `sessionClient.search`; `NAV` from `primary-nav.tsx` (export it); `startSession` from `lib/chat/start-session.ts`.
- Produces: `<CommandPalette />` mounted once in the layout; opens on `⌘K` / `Ctrl+K`; sections "Go to" (four nav items + "New session") and "Sessions" (search results, debounced 250 ms, up to 20); Enter navigates.

- [ ] **Step 1: Implement**

```tsx
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MessageSquareIcon, PlusIcon } from "lucide-react";

import type { ChatSession } from "@/lib/chat/api";
import { sessionClient } from "@/lib/chat/session-client";
import { startSession, sessionHref } from "@/lib/chat/start-session";
import { NAV } from "@/components/playbook/primary-nav";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { routes } from "@/lib/routes";

/**
 * ⌘K. One box that reaches every surface and every session, for the founder who would rather
 * type than scroll. The session search is the same endpoint the rail uses, so the two never
 * disagree about what a query matches.
 */
export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [results, setResults] = React.useState<ChatSession[]>([]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  React.useEffect(() => {
    if (!open) return;
    if (q.trim().length < 2) { setResults([]); return; }
    const query = q.trim();
    const handle = setTimeout(async () => {
      const r = await sessionClient.search(query, 20);
      if (r.ok) setResults(r.data.items);
    }, 250);
    return () => clearTimeout(handle);
  }, [q, open]);

  function go(href: string) {
    setOpen(false);
    setQ("");
    router.push(href);
  }

  return (
    <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Jump to a page or a session">
      <Command shouldFilter={false}>
        <CommandInput value={q} onValueChange={setQ} placeholder="Search sessions or jump to…" />
        <CommandList>
          <CommandEmpty>{q.trim().length < 2 ? "Type to search your sessions." : "Nothing matches."}</CommandEmpty>
          <CommandGroup heading="Go to">
            <CommandItem onSelect={async () => { const r = await startSession(); if (r.ok) go(sessionHref(r.id)); }}>
              <PlusIcon /> New session
            </CommandItem>
            {NAV.map((item) => (
              <CommandItem key={item.href} onSelect={() => go(item.href)}>
                <item.icon /> {item.label}
              </CommandItem>
            ))}
          </CommandGroup>
          {results.length > 0 && (
            <CommandGroup heading="Sessions">
              {results.map((s) => (
                <CommandItem key={s.id} onSelect={() => go(routes.planSession(s.id))}>
                  <MessageSquareIcon /> <span className="truncate">{s.title}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
```

`shouldFilter={false}` because the server already filtered; with cmdk's client filter on, nav items would vanish while typing a session name. Mount `<CommandPalette />` in `layout.tsx` next to `<Toaster>`.

- [ ] **Step 2: Typecheck, tests, manual check**

Run: `npx tsc --noEmit && npm test`; in the browser: `Ctrl+K` opens, typing finds sessions, Enter navigates, `Esc` closes.

- [ ] **Step 3: Commit**

```bash
git add src/components/playbook/command-palette.tsx src/components/playbook/primary-nav.tsx src/app/dashboard/layout.tsx
git commit -m "Add a command palette over sessions and surfaces

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 7: The MVP Plan table

**Files:**
- Create: `src/lib/chat/sessions-paging.ts` + `.test.ts`, `src/components/chat/sessions-table.tsx`, `src/components/chat/session-filters.tsx`
- Modify: `src/app/dashboard/plan/page.tsx`; delete `src/components/chat/session-list.tsx` if nothing else imports it (grep `SessionList`; `dashboard-overview.tsx` renders its own rows — confirm).

**Interfaces:**
- Consumes: `listSessions(params)` (server-only), `useSessionActions`, `SessionMenu`, `Table*`, `Pagination*`, `Badge`/pills.
- Produces: `walkToPage(fetch: (params: SessionListParams) => Promise<Page<ChatSession>>, params: { q?, status? }, page: number, limit?): Promise<{ page: Page<ChatSession>; pageNumber: number; pages: number }>` (server-only helper; pages = `ceil(total / limit)`, clamps `page` into range, first page uses NO cursor and — when `q`/`status` are absent and `page === 1` — the exact default call `listSessions()` so the URL dedupes with the layout); `<SessionsTable page rows pageNumber pages q status />` client island; `<SessionFilters q status />` bound to the URL via `router.replace`.

- [ ] **Step 1: Write the failing test for the walker**

```ts
import { describe, expect, it, vi } from "vitest";
import { walkToPage } from "@/lib/chat/sessions-paging";
import type { ChatSession, Page } from "@/lib/chat/api";

const item = (id: string) => ({ id }) as ChatSession;
function fakeFetch(pagesByCursor: Record<string, Page<ChatSession>>) {
  return vi.fn(async (params: { cursor?: string }) => pagesByCursor[params.cursor ?? "first"]!);
}

describe("walkToPage", () => {
  const pages = {
    first: { items: [item("1"), item("2")], nextCursor: "c2", total: 5 },
    c2: { items: [item("3"), item("4")], nextCursor: "c3", total: 5 },
    c3: { items: [item("5")], nextCursor: null, total: 5 },
  };

  it("returns the first page with one call and no cursor", async () => {
    const fetch = fakeFetch(pages);
    const r = await walkToPage(fetch, {}, 1, 2);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]![0]).toEqual({ limit: 2 });
    expect(r).toEqual({ page: pages.first, pageNumber: 1, pages: 3 });
  });

  it("walks cursors to reach page 3", async () => {
    const fetch = fakeFetch(pages);
    const r = await walkToPage(fetch, { q: "x" }, 3, 2);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(r.page.items.map((i) => i.id)).toEqual(["5"]);
    expect(r.pageNumber).toBe(3);
  });

  it("clamps an out-of-range page to the last one", async () => {
    const r = await walkToPage(fakeFetch(pages), {}, 9, 2);
    expect(r.pageNumber).toBe(3);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/lib/chat/sessions-paging.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the walker**

```ts
// src/lib/chat/sessions-paging.ts
import type { ChatSession, Page, SessionListParams } from "@/lib/chat/api";

/**
 * Page numbers over a keyset API.
 *
 * The backend pages by cursor because that is correct under concurrent updates; the table wants
 * "1–20 of 47 · page 2 of 3" because that is what a founder can hold in their head. At tens of
 * sessions the honest bridge is to walk: page N costs N requests, each ~40ms, and the contract
 * stays one endpoint. Revisit if anyone ever has hundreds of sessions.
 */
export async function walkToPage(
  fetchPage: (params: SessionListParams) => Promise<Page<ChatSession>>,
  params: { q?: string; status?: SessionListParams["status"] },
  page: number,
  limit = 20,
): Promise<{ page: Page<ChatSession>; pageNumber: number; pages: number }> {
  const base: SessionListParams = { limit };
  if (params.q) base.q = params.q;
  if (params.status) base.status = params.status;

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

Note the dedupe contract: `listSessions({ limit: 20 })` builds the same URL as `listSessions()` (`?limit=20`), so page 1 without filters shares the layout's request.

- [ ] **Step 4: Run the walker test**

Run: `npx vitest run src/lib/chat/sessions-paging.test.ts`
Expected: 3 passed.

- [ ] **Step 5: The filters and the table**

`session-filters.tsx` (client): a search `Input` (debounced 300 ms → `router.replace(\`${routes.plan}?${params}\`)`, resetting `page`) and a `Select`/`ToggleGroup` of `All · Active · Planned · Archived` writing `status=ALL|ACTIVE|PLANNED|ARCHIVED` (omit the param for the default "not archived" view, which is what "All" means here — label it "All" but send no param; "Archived" sends `ARCHIVED`). Use `nexus-btn-glass` for the segment buttons; the active one gets `bg-primary/12 text-primary`.

`sessions-table.tsx` (client):

```tsx
export function SessionsTable({ page, pageNumber, pages, q, status }: { page: Page<ChatSession>; pageNumber: number; pages: number; q?: string; status?: string }) {
  const [hidden, setHidden] = React.useState<Set<string>>(() => new Set());
  const actions = useSessionActions({
    onRemoved: (id) => setHidden((h) => new Set(h).add(id)),
    onRestored: (s) => setHidden((h) => { const n = new Set(h); n.delete(s.id); return n; }),
  });
  const rows = page.items.filter((s) => !hidden.has(s.id));
  const from = (pageNumber - 1) * 20 + 1;
  const to = from + rows.length - 1;
  // <Table> with columns: Title (link, font-medium, PinIcon when pinned) · Status pill · Tier · Stack pill · Messages (tabular-nums) · Last active (relative, title=istFull) · kebab (SessionMenu align="end").
  // Footer: "{from}–{to} of {page.total}" left; <Pagination> right with Previous / numbered links (window of 5 around pageNumber) / Next, each an <Link href> preserving q and status.
}
```

Status pill mapping: `ARCHIVED` → "Archived"; else `planReady` → "Plan ready"; else "In progress". Empty states: no sessions at all → the existing `vc-card` empty card copy from `session-list.tsx`; a filter with no matches → "Nothing matches" row spanning the table.

`plan/page.tsx`:

```tsx
export default async function ChatIndexPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const sp = await searchParams;
  const status = ["ACTIVE", "PLANNED", "ARCHIVED", "ALL"].includes(sp.status ?? "") ? (sp.status as SessionListParams["status"]) : undefined;
  const q = sp.q?.trim() || undefined;
  const pageNumber = Number(sp.page) || 1;

  let result: Awaited<ReturnType<typeof walkToPage>> | null = null;
  let failure: string | null = null;
  try {
    result = await walkToPage(listSessions, { q, status }, pageNumber);
  } catch (error) {
    failure = error instanceof ApiError ? error.message : "Could not load your sessions. Please try again.";
  }
  // header (title, copy, NewSessionButton) → <SessionFilters q status /> → failure alert | <SessionsTable … />
}
```

Keep `export const dynamic = "force-dynamic"` off (search params already make it dynamic).

- [ ] **Step 6: Typecheck, tests, manual check**

Run: `npx tsc --noEmit && npm test`; in the browser: search narrows, status filter works, paging links keep the filters, kebab actions work with undo, the archived filter shows archived rows with "Restore".

- [ ] **Step 7: Commit**

```bash
git add src/lib/chat/sessions-paging.ts src/lib/chat/sessions-paging.test.ts src/components/chat/sessions-table.tsx src/components/chat/session-filters.tsx src/app/dashboard/plan/page.tsx
git rm -q src/components/chat/session-list.tsx   # only if nothing imports it
git commit -m "Turn the MVP Plan index into a searchable, filterable, paged table

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 8: Paginated projects list

**Files:**
- Create: `src/components/playbook/projects-list.tsx`
- Modify: `src/app/dashboard/projects/page.tsx`

**Interfaces:**
- Consumes: `listProjects()` first page (server), `projectClient.page(cursor)` (Task 1), `ProjectProgress`, `routes.project(id)`.
- Produces: `<ProjectsList initial={Page<Project>} />` — cards (name → link to detail, tier/stack pills, last active, `ProjectProgress`), a `Load more` button (`nexus-btn-glass`) shown while `nextCursor`, a skeleton card while loading, and the existing empty state when `total === 0`.

- [ ] **Step 1: Implement the client list**

Move the card markup from `projects/page.tsx` into `ProjectsList` (client), wrapping each card's name in `<Link href={routes.project(project.id)}>` and adding a `ChevronRightIcon` at the right edge. State: `{ items, nextCursor, loading }`; `Load more` appends `projectClient.page(nextCursor)` deduplicated by id. Keep `ago()` (move it to `src/lib/time.ts` as `relativeAgo(iso)` and use it from both the list and the sessions table).

- [ ] **Step 2: Page**

```tsx
export default async function ProjectsPage() {
  const projects = await listProjects();
  return (
    <ScrollablePage>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        {/* existing heading */}
        <ProjectsList initial={projects} />
      </div>
    </ScrollablePage>
  );
}
```

- [ ] **Step 3: Typecheck, tests, commit**

Run: `npx tsc --noEmit && npm test` (add a `relativeAgo` case to `src/lib/time.test.ts`: 90 s → "1 min ago", 3 h → "3 hours ago", 2 d → "2 days ago").

```bash
git add src/components/playbook/projects-list.tsx src/app/dashboard/projects/page.tsx src/lib/time.ts src/lib/time.test.ts
git commit -m "Page the projects list and link each card to its detail

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 9: Project detail page with the reinstall sheet

**Files:**
- Create: `src/app/dashboard/projects/[id]/page.tsx`, `src/components/playbook/project-detail.tsx`, `src/components/playbook/project-gates.tsx`, `src/components/playbook/reinstall-sheet.tsx`
- Modify: `src/lib/chat/install-command.ts` (+ `install-command.test.ts`), `src/components/playbook/topbar.tsx` (`SECTION_LABELS` gains nothing — `/dashboard/projects/<id>` already maps to "Projects"; verify)

**Interfaces:**
- Consumes: `getProject(id)` → `ProjectDetail` (`session`, `plan`, `journey`, `gates`, `reportKeyPrefix`), `projectClient.installToken(id)`, `installCommand`, `PlanCard`, `ProjectProgress`, `Sheet*`, `useIsMobile`.
- Produces: `installCommand(plan, sessionId, token?, options?: { name?: string })` — when `name` is given it is used verbatim (slugified) instead of `projectSlug(plan)`; `<ProjectDetail project />`; `<ProjectGates gates />`; `<ReinstallSheet project />`.

- [ ] **Step 1: Extend `installCommand` (test first)**

Add to `install-command.test.ts`:

```ts
it("uses the project's own name when reinstalling", () => {
  expect(installCommand({ title: "Tutor marketplace", tier: 1 }, "sid", "tok", { name: "acme" })).toMatch(/^npx mesa-ai-cto acme --tier1 --token=tok/);
});
it("slugifies a project name that is not shell-safe", () => {
  expect(installCommand(null, "sid", null, { name: "My App!" })).toMatch(/^npx mesa-ai-cto my-app --tier1 --session=sid$/);
});
```

Run it (fails), then implement: `options: { name?: string } = {}`; `const dir = options.name ? projectSlug({ title: options.name }) : projectSlug(plan);`. Run the whole file: green.

- [ ] **Step 2: The page**

```tsx
// src/app/dashboard/projects/[id]/page.tsx
export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const project = await getProject(id);
    return <ScrollablePage><ProjectDetail project={project} /></ScrollablePage>;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}
```

- [ ] **Step 3: `project-detail.tsx`** (server component; islands inside)

Layout, top to bottom, all inside `mx-auto max-w-3xl`:
1. Header: `font-heading text-2xl` name; right: Tier pill + stack pill (same classes as the list). Sub-line: `from "<session.title>"` linking to `routes.planSession(session.id)` · `created <relativeAgo>` · `last seen <relativeAgo>` or `not yet installed`. Report key prefix in `font-mono text-[11px] text-muted-foreground`: `key ${reportKeyPrefix}…`.
2. **Journey** card (`vc-card rounded-2xl border p-5`): `<ProjectProgress steps={project.journey} />` (it accepts `Project["steps"]`; `journey` items carry an extra `updatedAt`, which is structurally fine); under each done step show `updatedAt` via `istFull` in a tooltip — extend `ProjectProgress` with an optional `showTimes` prop rather than duplicating it.
3. **Gates** card, only when `gates.length > 0`: `<ProjectGates gates={project.gates} />` — one row per gate: name (capitalised), `done/total` in `tabular-nums`, a thin progress bar (`bg-primary` on `bg-muted`), expandable list of steps with the same Row treatment.
4. **Plan** card: when `plan` exists render `<PlanCard plan sessionId={session.id} />` inside a `Collapsible` (`components/ui/collapsible.tsx`) that starts closed with a trigger "Show the plan (v{session.planVersion})"; when no plan: "This project was installed before its plan was written" + link to the session.
5. **Install** card: copy explaining reinstalling ("A new laptop, a lost folder, a second developer.") and `<ReinstallSheet project />` as its button.

- [ ] **Step 4: `reinstall-sheet.tsx`** (client)

Modelled on `install-fab.tsx`'s sheet (same `theme-nexus` + side logic), without the tabs:

- Trigger: `nexus-btn-3d rounded-full px-5 py-2.5` labelled "Install again".
- On open, mint via `projectClient.installToken(project.id)` (once per open; cancelled guard as in `install-fab.tsx`); show a skeleton line until the token arrives.
- Body: "Before you start" (node 20+, git, an editor · link to `routes.docsInstall`), "Run this" (`installCommand(project.plan, project.session.id, token, { name: project.name })` in the same bordered `code` block + a copy button reusing the `Method`-style copy logic — extract `copyText(text)` from `install-fab.tsx` into `src/lib/clipboard.ts` and use it in both), "expires in 24 hours" line from `expiresAt`, and the note: **"The machine that installed this before will stop reporting progress; this command issues a fresh key."**
- Error: if minting fails, show the inline error and keep the sheet open with a Retry.

- [ ] **Step 5: Typecheck, tests, manual check**

Run: `npx tsc --noEmit && npm test`; in the browser: a project card opens its detail, journey and (if any) gates render, the plan collapsible works, the sheet mints a token and the command contains `--token=` and `--api=`.

- [ ] **Step 6: Commit**

```bash
git add src/app/dashboard/projects/[id]/page.tsx src/components/playbook/project-detail.tsx src/components/playbook/project-gates.tsx src/components/playbook/reinstall-sheet.tsx src/components/playbook/project-progress.tsx src/components/chat/install-fab.tsx src/lib/clipboard.ts src/lib/chat/install-command.ts src/lib/chat/install-command.test.ts
git commit -m "Add the project detail page with journey, gates, plan and a reinstall sheet

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 10: Playwright visual smoke

**Files:**
- Create: `scripts/smoke-phase2.mjs`
- Modify: `package.json` (`"smoke:phase2": "node scripts/smoke-phase2.mjs"`, devDependency `playwright`)

**Interfaces:**
- Consumes: a running frontend (`http://localhost:3010`) pointed at a running backend on this branch (`API_BASE_URL=http://localhost:4010/api/v1`), and a throwaway account created through the backend's `/auth/register`.
- Produces: screenshots in `C:\Users\DELL\AppData\Local\Temp\claude\c--Users-DELL-Desktop-AI-CTO\2ff614f6-bc7a-4e89-a5ea-b3c417403403\scratchpad\phase2\*.png` and a console-error report; exit code 1 on any page error or console error.

**Environment note (for this task and the manual checks above):** port 4000 on this machine runs a stale backend; never kill it. Start your own: in `..\ai_cto_backend`, `PORT=4010 npm run dev`; in this repo, `API_BASE_URL=http://localhost:4010/api/v1 NEXT_PUBLIC_API_BASE_URL=http://localhost:4010/api/v1 npx next dev -p 3010`. The frontend's NextAuth needs `NEXTAUTH_URL=http://localhost:3010` for that port — pass it inline too. Stop both when done.

- [ ] **Step 1: Install Playwright**

Run: `npm install -D playwright && npx playwright install chromium`
Expected: installs; Chromium downloaded.

- [ ] **Step 2: Write the smoke**

```js
// scripts/smoke-phase2.mjs
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const FRONT = process.env.SMOKE_FRONTEND ?? "http://localhost:3010";
const API = process.env.SMOKE_API ?? "http://localhost:4010/api/v1";
const OUT = process.env.SMOKE_OUT ?? "smoke-out";
mkdirSync(OUT, { recursive: true });

const email = `smoke+${Date.now()}@example.com`;
const password = "Smoke-pass-123456";

// 1. Account + 25 sessions through the backend, so the rail has something to page.
const reg = await fetch(`${API}/auth/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ name: "Smoke Founder", email, password, phone: "+919876543210", linkedinUrl: "" }) }).then((r) => r.json());
const token = reg.data.accessToken;
const auth = { authorization: `Bearer ${token}`, "content-type": "application/json" };
for (let i = 0; i < 25; i++) {
  await fetch(`${API}/chat/sessions`, { method: "POST", headers: auth, body: JSON.stringify(i < 3 ? { message: `Smoke idea ${i} about tutoring` } : {}) });
}
await fetch(`${API}/auth/me/complete-profile`, { method: "POST", headers: auth, body: JSON.stringify({}) }).catch(() => {});

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });

// 2. Sign in through the UI (credentials form on /?auth=signin).
await page.goto(`${FRONT}/?auth=signin&next=/dashboard`);
await page.getByLabel(/email/i).fill(email);
await page.getByLabel(/password/i).fill(password);
await page.getByRole("button", { name: /sign in|log in/i }).click();
await page.waitForURL(/\/dashboard/);
if (page.url().includes("/register/complete")) {
  // Complete the profile if the gate appears; fill whatever the form asks and continue.
  await page.screenshot({ path: `${OUT}/00-complete-profile.png` });
}

const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });

await page.goto(`${FRONT}/dashboard/plan`);
await page.waitForSelector("text=Today");
await shot("01-sidebar-and-table");
await page.hover("[data-sidebar='menu-item'] a >> nth=0");
await shot("02-row-hover-kebab");
await page.getByLabel("Search sessions").fill("tutoring");
await page.waitForTimeout(600);
await shot("03-sidebar-search");
await page.getByLabel("Search sessions").fill("");
await page.keyboard.press("Control+K");
await page.waitForSelector("text=Go to");
await shot("04-command-palette");
await page.keyboard.press("Escape");
// Infinite scroll: scroll the sidebar content to the bottom and expect more than 20 rows.
await page.evaluate(() => { const el = document.querySelector("[data-sidebar='content']"); if (el) el.scrollTop = el.scrollHeight; });
await page.waitForTimeout(800);
const rows = await page.locator("[data-sidebar='menu-item'] a").count();
if (rows <= 20) errors.push(`infinite scroll did not load a second page (rows=${rows})`);
await shot("05-sidebar-paged");
// Delete with undo.
await page.locator("[data-sidebar='menu-item']").first().hover();
await page.getByLabel(/^Actions for/).first().click();
await page.getByRole("menuitem", { name: /delete/i }).click();
await page.getByRole("button", { name: /^delete$/i }).click();
await page.waitForSelector("text=Session deleted");
await shot("06-undo-toast");
await page.getByRole("button", { name: /undo/i }).click();
await page.goto(`${FRONT}/dashboard/plan?status=ARCHIVED`);
await shot("07-table-archived-filter");
await page.goto(`${FRONT}/dashboard/projects`);
await shot("08-projects");
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${FRONT}/dashboard/plan`);
await shot("09-mobile-plan");

await browser.close();
// 3. Cleanup: delete the account's sessions is not exposed; leave the throwaway user (documented) — or delete via the backend probe's SQL if run there.
console.log(errors.length ? `FAIL\n${errors.join("\n")}` : "PASS");
process.exitCode = errors.length ? 1 : 0;
```

Adjust selectors to the real DOM (the `data-sidebar` attributes exist on the shadcn sidebar primitives — verify in `components/ui/sidebar.tsx`; the sign-in form's labels are in `src/components/landing/` or the auth modal — grep for the email input). Selector drift is expected; fix the script, not the app, unless the app is actually broken.

- [ ] **Step 3: Run it and read every screenshot**

Run: `SMOKE_OUT="<scratchpad>/phase2" npm run smoke:phase2`
Expected: `PASS`, nine screenshots. Open each and check against the Design language table; anything that looks unfinished (unstyled table, missing group labels, kebab always visible on desktop, toast without an Undo button) is a defect to fix in the component and re-run.

- [ ] **Step 4: Commit**

```bash
git add scripts/smoke-phase2.mjs package.json package-lock.json
git commit -m "Add the Phase 2 visual smoke

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

## Self-review

**Spec coverage (§5.3–5.5, Phase 2 row of §12):** sidebar structure and groups — Task 5; hover kebab with pin/rename/archive/delete, inline rename, undo toasts with deferred delete and keepalive flush — Tasks 3–5; search + `⌘K` palette — Tasks 5–6; refresh merge rule — Task 5; MVP Plan table with search/status/pages and total — Task 7; projects list with Load more — Task 8; detail page with plan, journey, gates, reinstall sheet minting a project-scoped token — Task 9; the cursor-vs-filter hazard from Phase 1 — Task 5 (`setQuery` discards the cursor) and Task 7 (the walker starts from page 1 per filter). "Support" nav item is Phase 5. The Sessions index no longer silently truncates (Phase 1 minor #10) — Task 7.

**Placeholder scan:** Task 4 Step 2's `sessionClientUnarchive()` placeholder is resolved in the same step by the `restore` addition to the hook — implementer must use `actions.restore(session)`. Task 10's selectors are explicitly expected to need adjustment against the real DOM.

**Type consistency:** `ActionResult<T>` and `sessionClient`/`projectClient` (Task 1) are what Tasks 4–9 import; `SessionMenu`'s new props (Task 4) are what Tasks 5 and 7 pass; `Page<ChatSession>` is the layout→sidebar prop (Task 5) and the walker's return (Task 7); `installCommand`'s new `options` (Task 9) is optional so `plan-card.tsx` and `install-fab.tsx` keep compiling.
