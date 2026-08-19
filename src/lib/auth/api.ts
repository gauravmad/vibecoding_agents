import "server-only";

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

const API_BASE_URL = process.env.API_BASE_URL ?? "http://localhost:4000/api/v1";

/** Mirrors the backend's `publicUser` schema. */
export type ApiUser = {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  linkedinUrl: string | null;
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
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Envelope<T> = { data: T } | { error: { code: string; message: string } };

async function call<T>(
  path: string,
  init: RequestInit & { accessToken?: string } = {},
): Promise<T> {
  const { accessToken, ...rest } = init;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: {
        "content-type": "application/json",
        ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
        ...rest.headers,
      },
      // Auth responses are per-user and must never land in the Next.js data cache.
      cache: "no-store",
    });
  } catch {
    // A dead backend must not read as "wrong password" — that sends the user off resetting a
    // password that was fine all along.
    throw new ApiError(
      "NETWORK_ERROR",
      "Could not reach the server. Check that the API is running and try again.",
      0,
    );
  }

  const body = (await response.json().catch(() => null)) as Envelope<T> | null;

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
