import "server-only";

import { apiBaseUrl } from "@/lib/api-base";
import { ApiError } from "@/lib/auth/api";

/**
 * The generic HTTP-call primitive shared by every typed API client in this app: build the URL,
 * attach a bearer token, parse the backend's `{ data }` / `{ data, meta }` / `{ error }`
 * envelope, and map failures to `ApiError`.
 *
 * A LEAF module on purpose. `lib/chat/api.ts` and `lib/auth/view-as.ts` both need this —
 * the former for every dashboard read, the latter to mint a view-as token — and each also needs
 * the OTHER: `chat/api.ts` reads `view-as.ts`'s `readViewAs()` to decide whose token to send,
 * and `view-as.ts` needs a way to call the backend at all. Putting the actual fetch here, with
 * the token PASSED IN rather than looked up, means neither of those two files has to import the
 * other's caller. This module never decides which token to send, only sends the one it is
 * given, so it never imports `@/auth` or `@/lib/auth/view-as` and cannot re-enter either.
 */

export type Envelope<T> =
  { data: T } | { error: { code: string; message: string; details?: unknown } };

/** One page of a list endpoint — the shape every paged route answers with. */
export type Page<T> = { items: T[]; nextCursor: string | null; total: number };

type PagedEnvelope<T> =
  | { data: T[]; meta?: { nextCursor?: string | null; total?: number } }
  | { error: { code: string; message: string; details?: unknown } };

/**
 * The fetch-and-error-mapping core, shared by `call` (one resource) and `callPaged` (a page of
 * them). `T` is whatever envelope shape the caller expects back — `Envelope<X>` or
 * `PagedEnvelope<X>` — so this function stays agnostic of "data" vs "items"/"meta" and just
 * hands the parsed envelope up unopened.
 *
 * `logPrefix` names the caller in the log line (`chat`, `view-as`, …) — the bracket tag callers
 * used to hardcode when each had its own copy of this function.
 */
async function request<T>(
  path: string,
  token: string,
  init: RequestInit = {},
  logPrefix = "api",
): Promise<T> {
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
      "[%s] %s %s failed to connect: %s",
      logPrefix,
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
      "[%s] %s %s -> %d %s",
      logPrefix,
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

/** Narrows `Envelope<T>`/`PagedEnvelope<T>` down to their `data` arm without an unsound cast. */
function toApiError(error: { code: string; message: string; details?: unknown }): ApiError {
  return new ApiError(error.code, error.message, 200, error.details);
}

export async function call<T>(
  path: string,
  token: string,
  init: RequestInit = {},
  logPrefix = "api",
): Promise<T> {
  const body = await request<Envelope<T>>(path, token, init, logPrefix);
  if (body === undefined) return undefined as T; // 204
  if ("error" in body) throw toApiError(body.error);
  return body.data;
}

export async function callPaged<T>(
  path: string,
  token: string,
  logPrefix = "api",
): Promise<Page<T>> {
  const body = await request<PagedEnvelope<T>>(path, token, {}, logPrefix);
  if ("error" in body) throw toApiError(body.error);
  return {
    items: body.data,
    nextCursor: body.meta?.nextCursor ?? null,
    total: body.meta?.total ?? body.data.length,
  };
}
