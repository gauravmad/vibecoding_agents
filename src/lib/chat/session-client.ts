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
