import "server-only";

import { apiBaseUrl } from "@/lib/api-base";

import { auth } from "@/auth";
import { ApiError } from "@/lib/auth/api";

/**
 * The typed edge of the backend's chat slice.
 *
 * `server-only` for the same reason the auth client is: every call carries the user's access
 * token, and a stray client import would ship that token to the browser.
 */

export type ChatSessionStatus = "ACTIVE" | "PLANNED" | "ARCHIVED";
export type ChatRole = "USER" | "ASSISTANT" | "SYSTEM";

/**
 * The plan, as the advisor extracted it.
 *
 * Loosely typed on purpose: the shape lives in the backend's extraction prompt, and pinning it
 * here would make a prompt tweak a frontend change while discarding otherwise renderable plans
 * on a mismatch. The card reads defensively and shows only what is present.
 */
export type BuildPlan = {
  title?: string;
  businessType?: string;
  businessSummary?: string;
  coreOutcome?: string;
  currentStage?: string;
  techNeededNow?: boolean;
  techNeededNowReason?: string;
  whatToSortFirst?: string[];
  formFactor?: string;
  p0?: { feature: string; why: string }[];
  p1?: { feature: string; why: string }[];
  p2?: { feature: string; why: string }[];
  buildEstimateDays?: number;
  tier?: number;
  stack?: string;
  stackReason?: string;
  modules?: string[];
  firstMilestone?: string;
};

export type Modes = { search: boolean; think: boolean; research: boolean };

/** One grounded source. Mirrors the backend's Source exactly. */
export type Source = { n: number; title: string; url: string; domain: string };

export type PlannedQuery = { q: string; why: string };

/** One entry in the plan's version history — what the version picker lists. */
export type PlanRevisionView = { version: number; reason: string; createdAt: string };

export type ResearchSummary = {
  runId: string;
  goal: string;
  queries: { q: string; why: string; status: "done" | "failed"; sourceCount: number }[];
};

export type ChatSession = {
  id: string;
  title: string;
  status: ChatSessionStatus;
  /** True once a plan has been extracted. What the UI keys the plan card on. */
  planReady: boolean;
  tier: number | null;
  stack: string | null;
  plan: BuildPlan | null;
  messageCount: number;
  createdAt: string;
  lastMessageAt: string | null;
  /** When the founder pinned this session to the top of the rail, or null if they haven't. */
  pinnedAt: string | null;
  modes: Modes;
  planVersion: number;
  hasReview: boolean;
  /** The plan version the current review was written against, or null when there is none. */
  reviewVersion: number | null;
};

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
  modes: Modes | null;
  thinking: string | null;
  sources: Source[] | null;
  research: ResearchSummary | null;
};

export type ChatSessionDetail = ChatSession & { messages: ChatMessage[] };

export type ChatStats = {
  sessions: number;
  plansReady: number;
  messages: number;
  currentTier: number | null;
  currentStack: string | null;
};

/** The three windows the activity band offers. All day-bucketed — see the backend's schema. */
export type ActivityWindow = 7 | 30 | 90;

export type ActivityPoint = {
  /** `YYYY-MM-DD`. A day bucket, never an instant — do not hand this to `new Date()` and format. */
  day: string;
  sessions: number;
  plans: number;
  messages: number;
};

export type ChatActivity = {
  days: number;
  points: ActivityPoint[];
  totals: { sessions: number; plans: number; messages: number };
  standing: { planned: number; inProgress: number; archived: number };
};

type Envelope<T> =
  { data: T } | { error: { code: string; message: string; details?: unknown } };

/** One page of a list endpoint — the shape every paged route answers with. */
export type Page<T> = { items: T[]; nextCursor: string | null; total: number };

type PagedEnvelope<T> =
  | { data: T[]; meta?: { nextCursor?: string | null; total?: number } }
  | { error: { code: string; message: string; details?: unknown } };

/** Every call needs the signed-in user's token; there is no anonymous chat. */
async function accessToken(): Promise<string> {
  const session = await auth();
  /*
   * `error` is checked alongside the token, not after it.
   *
   * A session whose refresh chain has broken still CARRIES an access token — the expired one.
   * Sending it produces a round trip that is guaranteed to 401, so the failure is the same
   * either way; the difference is that this one names the actual reason instead of surfacing
   * whatever the backend says about a token it has already rejected.
   *
   * ANY error, not one named value. This matched only `"RefreshFailed"` and so let a session
   * from a REFUSED sign-in straight through — a session that never held a working token at
   * all — to fail one layer further down with a less useful message.
   */
  if (!session?.accessToken || session.error != null) {
    throw new ApiError(
      "UNAUTHENTICATED",
      "Your session expired. Please sign in again.",
      401,
    );
  }
  return session.accessToken;
}

/**
 * The fetch-and-error-mapping core, shared by `call` (one resource) and `callPaged` (a page of
 * them). `T` is whatever envelope shape the caller expects back — `Envelope<X>` or
 * `PagedEnvelope<X>` — so this function stays agnostic of "data" vs "items"/"meta" and just
 * hands the parsed envelope up unopened.
 */
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await accessToken();

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
        ...init.headers,
      },
      cache: "no-store",
    });
  } catch (cause) {
    console.error(
      "[chat] %s %s failed to connect: %s",
      init.method ?? "GET",
      `${apiBaseUrl()}${path}`,
      cause instanceof Error ? cause.message : String(cause),
    );
    throw new ApiError(
      "NETWORK_ERROR",
      "Could not reach the server. Check that the API is running and try again.",
      0,
    );
  }

  // 204 has no body to parse — archiving returns one.
  if (response.status === 204) return undefined as T;

  const body = (await response.json().catch(() => null)) as
    | (T & { error?: { code: string; message: string; details?: unknown } })
    | null;

  if (!response.ok || body === null || "error" in body) {
    const error = body && "error" in body ? body.error : null;
    // The status and code, never the body — a chat response carries the founder's plan.
    console.error(
      "[chat] %s %s -> %d %s",
      init.method ?? "GET",
      path,
      response.status,
      error?.code ?? "no-error-code",
    );
    throw new ApiError(
      error?.code ?? "UNKNOWN",
      error?.message ?? "Something went wrong. Please try again.",
      response.status,
      error?.details,
    );
  }

  return body as T;
}

/**
 * Builds the thrown error from a backend `error` object.
 *
 * In practice `request` above has already thrown for every error `fetch` can actually produce
 * (non-2xx, an unparsable body, or `error` in the body — the same check regardless of status);
 * this only exists so `call`/`callPaged` can narrow `Envelope<T>`/`PagedEnvelope<T>` down to
 * their `data` arm without an unsound cast. `path` is unused at runtime for that reason — kept
 * so a future caller reached some other way still logs with it.
 */
function toApiError(
  error: { code: string; message: string; details?: unknown },
  _path: string,
): ApiError {
  return new ApiError(error.code, error.message, 200, error.details);
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const body = await request<Envelope<T>>(path, init);
  if (body === undefined) return undefined as T; // 204
  if ("error" in body) throw toApiError(body.error, path);
  return body.data;
}

async function callPaged<T>(path: string): Promise<Page<T>> {
  const body = await request<PagedEnvelope<T>>(path);
  if ("error" in body) throw toApiError(body.error, path);
  return {
    items: body.data,
    nextCursor: body.meta?.nextCursor ?? null,
    total: body.meta?.total ?? body.data.length,
  };
}

export function createSession(message?: string): Promise<ChatSession> {
  return call<ChatSession>("/chat/sessions", {
    method: "POST",
    body: JSON.stringify(message ? { message } : {}),
  });
}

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

export function getSession(id: string): Promise<ChatSessionDetail> {
  return call<ChatSessionDetail>(`/chat/sessions/${id}`);
}

export function renameSession(id: string, title: string): Promise<ChatSession> {
  return call<ChatSession>(`/chat/sessions/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });
}

/** Hides a session without destroying the plan behind it. */
export function archiveSession(id: string): Promise<void> {
  return call<void>(`/chat/sessions/${id}/archive`, { method: "POST" });
}

/** Brings an archived session back into the active rail. */
export function unarchiveSession(id: string): Promise<void> {
  return call<void>(`/chat/sessions/${id}/unarchive`, { method: "POST" });
}

/** Pins or unpins a session at the top of the rail. */
export function pinSession(id: string, pinned: boolean): Promise<ChatSession> {
  return call<ChatSession>(`/chat/sessions/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ pinned }),
  });
}

/** Toggles the advisor's search / think / research modes for a session. */
export function updateModes(id: string, modes: Partial<Modes>): Promise<ChatSession> {
  return call<ChatSession>(`/chat/sessions/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ modes }),
  });
}

/**
 * The plan as markdown — the same text the CLI writes to plan.md.
 *
 * Pass `version` to render an older revision instead of the current plan; omit it for the
 * current one.
 */
export async function getPlanMarkdown(id: string, version?: number): Promise<string> {
  const token = await accessToken();
  const search = version !== undefined ? `?version=${version}` : "";
  const response = await fetch(`${apiBaseUrl()}/chat/sessions/${id}/plan.md${search}`, {
    headers: { authorization: `Bearer ${token}`, accept: "text/markdown" },
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError("NOT_FOUND", "That session has no plan yet.", response.status);
  return response.text();
}

/** The plan's version history, newest first — what the version picker lists. */
export function listPlanRevisions(id: string): Promise<PlanRevisionView[]> {
  return call<PlanRevisionView[]>(`/chat/sessions/${id}/revisions`);
}

/**
 * The review's first half: plan and run the searches, streamed as SSE.
 *
 * No request body — the backend re-reads the current plan off the session itself. Returns the
 * raw `Response` like `openMessageStream`, for the same reason: the caller is a route handler
 * that pipes the body straight through rather than parsing it here and defeating the stream.
 */
export async function openReviewStream(sessionId: string): Promise<Response> {
  const token = await accessToken();
  return fetch(`${apiBaseUrl()}/chat/sessions/${sessionId}/plan/review`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, accept: "text/event-stream" },
    cache: "no-store",
  });
}

/** The review's second half: write it, store it, and stream the refreshed session back. */
export async function openReviewWriteStream(sessionId: string, runId: string): Promise<Response> {
  const token = await accessToken();
  return fetch(`${apiBaseUrl()}/chat/sessions/${sessionId}/plan/review/write`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
      accept: "text/event-stream",
    },
    body: JSON.stringify({ runId }),
    cache: "no-store",
  });
}

/** Removes the session, its transcript and its memory. Irreversible. */
export function deleteSession(id: string): Promise<void> {
  return call<void>(`/chat/sessions/${id}`, { method: "DELETE" });
}

export function getStats(): Promise<ChatStats> {
  return call<ChatStats>("/chat/stats");
}

/**
 * The dashboard's activity band.
 *
 * `days` is one of three fixed widths, matching the toggle and the backend's enum — anything
 * else is a 422, so the caller is not free to invent a window.
 */
export function getActivity(days: ActivityWindow = 30): Promise<ChatActivity> {
  return call<ChatActivity>(`/chat/activity?days=${days}`);
}

/**
 * Open the reply stream.
 *
 * Returns the raw `Response` rather than parsed data, because the caller is a route handler
 * that pipes the body straight through to the browser. Parsing here would buffer the whole
 * reply and defeat the point of streaming it.
 */
/**
 * Write the plan for a session.
 *
 * Separate from the message stream on purpose: this is the founder's explicit consent to turn
 * the conversation into a durable artefact, not a side effect of talking. Calling it again
 * rewrites the plan from the transcript as it now stands, which is how scope gets revised.
 */
/**
 * Mint a short-lived token the CLI can use to read this session's plan.
 *
 * Separate from the plan itself: this proves ownership while there is still a signed-in user to
 * prove it against, so the CLI never has to authenticate.
 */
/** One scaffolded project on a founder's machine, with whatever it has reported. */
export type Project = {
  id: string;
  name: string;
  kit: string;
  tier: number;
  stack: string;
  createdAt: string;
  lastSeenAt: string | null;
  steps: {
    stepId: string;
    /** PENDING | IN_PROGRESS | DONE | FAILED */
    state: string;
    /** VERIFIED (a machine checked) | ATTESTED (a person said so). */
    source: string;
    detail: string | null;
  }[];
};

/** A journey or gate step, as reported with the timestamp of its last update. */
export type ProjectStep = Project["steps"][number] & { updatedAt: string };

/** A single project's full detail: its plan, its owning session, and its checklist progress. */
export type ProjectDetail = Project & {
  session: { id: string; title: string; planVersion: number };
  plan: BuildPlan | null;
  journey: ProjectStep[];
  gates: { gate: string; steps: ProjectStep[] }[];
  reportKeyPrefix: string;
};

/**
 * One page of this founder's installed projects.
 *
 * Throws on failure like every other list call — a swallowed error here used to render as
 * "Nothing installed yet", which is a lie a founder who has three running projects would
 * reasonably read as data loss. Callers degrade explicitly instead (see `projects/page.tsx`).
 */
export async function listProjects(params: { limit?: number; cursor?: string } = {}): Promise<Page<Project>> {
  const search = new URLSearchParams({ limit: String(params.limit ?? 20) });
  if (params.cursor) search.set("cursor", params.cursor);
  return callPaged<Project>(`/projects?${search.toString()}`);
}

export function getProject(id: string): Promise<ProjectDetail> {
  return call<ProjectDetail>(`/projects/${id}`);
}

export function installToken(sessionId: string): Promise<string> {
  return call<{ token: string }>(`/chat/sessions/${sessionId}/install-token`, {
    method: "POST",
  }).then((r) => r.token);
}

/** Mints a short-lived install token scoped to one project, for re-installing or a new machine. */
export function projectInstallToken(id: string): Promise<{ token: string; expiresAt: string }> {
  return call<{ token: string; expiresAt: string }>(`/projects/${id}/install-token`, {
    method: "POST",
  });
}

export function generatePlan(sessionId: string): Promise<BuildPlan> {
  return call<{ plan: BuildPlan }>(`/chat/sessions/${sessionId}/plan`, {
    method: "POST",
  }).then((r) => r.plan);
}

export async function openMessageStream(
  sessionId: string,
  content: string,
  options: { modes?: Partial<Modes>; researchRunId?: string } = {},
): Promise<Response> {
  const token = await accessToken();
  return fetch(`${apiBaseUrl()}/chat/sessions/${sessionId}/messages`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
      accept: "text/event-stream",
    },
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
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
      accept: "text/event-stream",
    },
    body: JSON.stringify({ content }),
    cache: "no-store",
  });
}
