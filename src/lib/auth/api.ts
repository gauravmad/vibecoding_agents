import "server-only";

import { apiBaseUrl } from "@/lib/api-base";

/**
 * The typed edge of the Express backend (`ai_cto_backend`).
 *
 * Every success body is `{ data, meta? }` and every failure is `{ error: { code, message } }`,
 * so this module unwraps exactly one shape and throws exactly one error type. Nothing above it
 * ever touches `fetch`, a status code, or an envelope.
 *
 * `server-only` is load-bearing: the backend is reached with the user's access token, and a
 * stray client import would ship that call — and the token — to the browser.
 */

/** Mirrors the backend's `publicUser` schema. */
export type ApiUser = {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  linkedinUrl: string | null;
  /**
   * A SIGNED, EXPIRING URL — the avatar lives in a private GCS bucket and the backend mints
   * this fresh on every read. Render it; never cache or persist it anywhere with a lifetime
   * longer than the session, or it will 403 once the signature lapses. The NextAuth token
   * rotation re-reads the user every ~15 minutes, which is what keeps it valid.
   */
  avatarUrl: string | null;
  role: "USER" | "MANAGER" | "ADMIN";
  /** False until a phone number is on file — the gate in front of the dashboard. */
  profileComplete: boolean;
  createdAt: string;
};

export type ApiSession = {
  user: ApiUser;
  accessToken: string;
  refreshToken: string;
  /** Seconds until `accessToken` expires. */
  expiresIn: number;
};

/**
 * A failure the backend described. `code` is the stable contract worth switching on
 * (`EMAIL_TAKEN`, `VALIDATION_ERROR`, …); `message` is already written for a human, so the UI
 * shows it verbatim rather than inventing its own wording.
 */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
    /**
     * The backend's `error.details`, when it sent any.
     *
     * Some refusals are only useful WITH it: PLAN_NOT_READY carries the list of things still
     * unsettled, and without that the founder is told no and not told why.
     */
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Envelope<T> =
  { data: T } | { error: { code: string; message: string; details?: unknown } };

async function call<T>(
  path: string,
  init: RequestInit & {
    accessToken?: string;
    contentType?: string | null;
  } = {},
): Promise<T> {
  const { accessToken, contentType, ...rest } = init;

  /**
   * Built as one explicit record rather than a spread of conditionals: `HeadersInit` also
   * admits an array and a `Headers`, and spreading those into an object literal produces a
   * type TypeScript cannot reconcile back to `HeadersInit`.
   *
   * `contentType: null` means "the caller sets it" — the avatar upload sends raw image bytes,
   * and defaulting to JSON there would make the backend's raw parser skip the body entirely.
   */
  const headers: Record<string, string> = {};
  if (contentType !== null)
    headers["content-type"] = contentType ?? "application/json";
  if (accessToken) headers.authorization = `Bearer ${accessToken}`;
  Object.assign(headers, rest.headers);

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}${path}`, {
      ...rest,
      headers,
      // Auth responses are per-user and must never land in the Next.js data cache.
      cache: "no-store",
    });
  } catch (cause) {
    // Logged with the URL it actually tried. The message shown to a user cannot name an
    // internal host, but a deployment log that says only "could not reach the server" is
    // indistinguishable between "the API is down" and "nobody set API_BASE_URL, so this
    // just tried to call localhost from a server in the cloud" — which have different fixes.
    console.error(
      "[auth] %s %s failed to connect: %s",
      init.method ?? "GET",
      `${apiBaseUrl()}${path}`,
      cause instanceof Error ? cause.message : String(cause),
    );
    // A dead backend must not read as "wrong password" — that sends the user off resetting a
    // password that was fine all along.
    throw new ApiError(
      "NETWORK_ERROR",
      "Could not reach the server. Check that the API is running and try again.",
      0,
    );
  }

  const body = (await response.json().catch(() => null)) as Envelope<T> | null;

  // Status and error CODE only — never the body, which on these routes carries tokens.
  if (!response.ok) {
    const code =
      body && typeof body === "object" && "error" in body
        ? (body as { error?: { code?: string } }).error?.code
        : undefined;
    console.error(
      "[auth] %s %s -> %d %s",
      init.method ?? "GET",
      path,
      response.status,
      code ?? "no-error-code",
    );
  }

  if (!response.ok || body === null || "error" in body) {
    const error = body && "error" in body ? body.error : null;
    throw new ApiError(
      error?.code ?? "UNKNOWN",
      error?.message ?? "Something went wrong. Please try again.",
      response.status,
    );
  }

  return body.data;
}

// ── endpoints ────────────────────────────────────────────────────────────────

export type RegisterPayload = {
  name: string;
  email: string;
  password: string;
  phone: string;
  linkedinUrl: string | null;
};

export function register(payload: RegisterPayload): Promise<ApiSession> {
  return call<ApiSession>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function login(email: string, password: string): Promise<ApiSession> {
  return call<ApiSession>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

/**
 * Trades a Google id_token for a backend session. The backend re-verifies the token against
 * Google's JWKS — it does not trust this app's say-so about who signed in.
 */
export function loginWithGoogle(idToken: string): Promise<ApiSession> {
  return call<ApiSession>("/auth/google", {
    method: "POST",
    body: JSON.stringify({ idToken }),
  });
}

export function refresh(refreshToken: string): Promise<ApiSession> {
  return call<ApiSession>("/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
}

export function logout(refreshToken: string): Promise<{ success: boolean }> {
  return call<{ success: boolean }>("/auth/logout", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
}

export function me(accessToken: string): Promise<ApiUser> {
  return call<ApiUser>("/auth/me", { accessToken });
}

export function completeProfile(
  accessToken: string,
  payload: { phone: string; linkedinUrl: string | null; name?: string },
): Promise<ApiUser> {
  return call<ApiUser>("/auth/me/complete-profile", {
    method: "POST",
    accessToken,
    body: JSON.stringify(payload),
  });
}

export type UpdateProfilePayload = {
  name?: string;
  phone?: string;
  linkedinUrl?: string | null;
};

export function updateProfile(
  accessToken: string,
  payload: UpdateProfilePayload,
): Promise<ApiUser> {
  return call<ApiUser>("/auth/me", {
    method: "PATCH",
    accessToken,
    body: JSON.stringify(payload),
  });
}

/**
 * The image goes up as a RAW body with its own image content-type — the backend parses it with
 * `express.raw`, not a multipart parser, so wrapping it in FormData here would be rejected.
 */
export function uploadAvatar(
  accessToken: string,
  bytes: Uint8Array,
  contentType: string,
): Promise<ApiUser> {
  return call<ApiUser>("/auth/me/avatar", {
    method: "PUT",
    accessToken,
    contentType,
    // Cast: `fetch` accepts a Uint8Array body, but TS's BodyInit does not name it directly
    // once the buffer is generic over ArrayBufferLike.
    body: bytes as unknown as BodyInit,
  });
}

export function removeAvatar(accessToken: string): Promise<ApiUser> {
  return call<ApiUser>("/auth/me/avatar", { method: "DELETE", accessToken });
}
