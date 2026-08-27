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
};

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
};

export type ChatSessionDetail = ChatSession & { messages: ChatMessage[] };

export type ChatStats = {
  sessions: number;
  plansReady: number;
  messages: number;
  currentTier: number | null;
  currentStack: string | null;
};

type Envelope<T> =
  { data: T } | { error: { code: string; message: string; details?: unknown } };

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

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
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

  const body = (await response.json().catch(() => null)) as Envelope<T> | null;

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

  return body.data;
}

export function createSession(message?: string): Promise<ChatSession> {
  return call<ChatSession>("/chat/sessions", {
    method: "POST",
    body: JSON.stringify(message ? { message } : {}),
  });
}

/**
 * The founder's sessions, newest first.
 *
 * `limit` has a default and callers should almost always take it. Next memoises identical
 * fetches within one render pass, so a layout and its page asking for the SAME url costs one
 * backend request — and asking for different limits costs two. The sidebar wanted 12, the
 * index wanted 30 and the home wanted 8, which meant every dashboard navigation made two or
 * three calls for overlapping data and contributed to a 429 under nothing more than a founder
 * clicking around.
 *
 * Ask for the default and slice locally.
 */
export function listSessions(limit = 30): Promise<ChatSession[]> {
  return call<ChatSession[]>(`/chat/sessions?limit=${limit}`);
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

/** Removes the session, its transcript and its memory. Irreversible. */
export function deleteSession(id: string): Promise<void> {
  return call<void>(`/chat/sessions/${id}`, { method: "DELETE" });
}

export function getStats(): Promise<ChatStats> {
  return call<ChatStats>("/chat/stats");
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

/**
 * Every project this founder has installed.
 *
 * Never throws for the caller's benefit: the projects list is a secondary surface, and a
 * backend hiccup should render an empty page rather than take the whole dashboard down.
 */
export async function listProjects(): Promise<Project[]> {
  try {
    return await call<Project[]>("/projects");
  } catch {
    return [];
  }
}

export function installToken(sessionId: string): Promise<string> {
  return call<{ token: string }>(`/chat/sessions/${sessionId}/install-token`, {
    method: "POST",
  }).then((r) => r.token);
}

export function generatePlan(sessionId: string): Promise<BuildPlan> {
  return call<{ plan: BuildPlan }>(`/chat/sessions/${sessionId}/plan`, {
    method: "POST",
  }).then((r) => r.plan);
}

export async function openMessageStream(
  sessionId: string,
  content: string,
): Promise<Response> {
  const token = await accessToken();
  return fetch(`${apiBaseUrl()}/chat/sessions/${sessionId}/messages`, {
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
