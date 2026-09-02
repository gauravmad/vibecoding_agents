import "server-only";

/**
 * Where the backend is, and a loud complaint when nobody said.
 *
 * This exists because the previous arrangement — `process.env.API_BASE_URL ?? "localhost:4000"`,
 * written out separately in two files — fails in the worst possible way in production. A
 * deployment with the variable unset does not crash and does not warn: it quietly tries to
 * reach localhost, from a server where nothing is listening, and every call comes back as
 * "Could not reach the server". That reads as "the backend is down" when the truth is "nobody
 * told the frontend where the backend is", and those have completely different fixes.
 *
 * So the localhost fallback now applies in development ONLY, where it is genuinely convenient,
 * and production says so on the first call.
 */

const DEV_FALLBACK = "http://localhost:4000/api/v1";

/** Logged once each, not per request — a failing page would otherwise emit these dozens of times. */
let warnedMissing = false;
let warnedScheme = false;

/** A local backend is reached over plain http on purpose; only real hosts must be https. */
function isLocal(host: string): boolean {
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host.endsWith(".local");
}

/**
 * An `http://` base pointed at a real host is a total outage, so it is corrected here.
 *
 * The backend runs `forceHttps`, which answers any plaintext request with
 * `403 HTTPS_REQUIRED` — it will not serve one and cannot safely redirect a POST that carries a
 * body. So a single missing "s" in `API_BASE_URL` does not degrade the product, it stops it
 * dead: every login, every Google sign-in, every chat call, all 403, all of them reported to
 * the user as "your session expired".
 *
 * That is exactly what happened in production, and it was invisible from the outside: the
 * requests left, arrived, and were refused at the door, so every "is the backend up?" check
 * passed while nothing worked. Upgrading the scheme is a smaller surprise than an outage, and
 * the log line below says what to fix so the deployment config does not stay wrong.
 */
function requireHttps(url: string): string {
  if (!url.startsWith("http://")) return url;

  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return url; // Not parseable — leave it be and let the fetch fail with its own message.
  }
  if (isLocal(host)) return url;

  if (!warnedScheme) {
    warnedScheme = true;
    console.error(
      "[api] API_BASE_URL is http:// for a non-local host (%s). The API refuses plaintext " +
        "with 403 HTTPS_REQUIRED, so EVERY backend call would fail — sign-in included. " +
        "Using https:// instead; fix the environment variable to make this permanent.",
      host,
    );
  }
  return `https://${url.slice("http://".length)}`;
}

export function apiBaseUrl(): string {
  const configured = process.env.API_BASE_URL?.trim();

  if (configured) return requireHttps(configured.replace(/\/+$/, ""));

  if (process.env.NODE_ENV === "production" && !warnedMissing) {
    warnedMissing = true;
    console.error(
      "[api] API_BASE_URL is not set. Falling back to %s, which will not resolve in " +
        "production — every backend call will fail as a network error. Set API_BASE_URL to " +
        "your API origin including the /api/v1 suffix.",
      DEV_FALLBACK,
    );
  }

  return DEV_FALLBACK;
}

/**
 * One line, on boot, naming what is missing.
 *
 * Deliberately reports presence rather than values, and never the secrets themselves. The
 * point is to answer "is this environment configured" without becoming a way to read the
 * configuration out of a log aggregator.
 */
export function logApiEnvironment(): void {
  const required = ["API_BASE_URL", "NEXTAUTH_URL"] as const;
  const secrets = ["NEXTAUTH_SECRET", "AUTH_SECRET"] as const;
  const optional = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"] as const;

  const missing = required.filter((k) => !process.env[k]?.trim());
  // Either name works — next-auth v5 accepts AUTH_SECRET, v4 wanted NEXTAUTH_SECRET.
  const hasSecret = secrets.some((k) => process.env[k]?.trim());
  const googleMissing = optional.filter((k) => !process.env[k]?.trim());

  console.info(
    "[api] base=%s  auth-secret=%s  google=%s",
    process.env.API_BASE_URL?.trim() ?? `UNSET (using ${DEV_FALLBACK})`,
    hasSecret ? "set" : "MISSING",
    googleMissing.length === 0
      ? "configured"
      : `MISSING ${googleMissing.join(", ")}`,
  );

  if (missing.length > 0) {
    console.error(
      "[api] missing required environment variables: %s",
      missing.join(", "),
    );
  }
  if (!hasSecret) {
    console.error(
      "[api] neither AUTH_SECRET nor NEXTAUTH_SECRET is set — sessions cannot be signed",
    );
  }
  if (googleMissing.length > 0) {
    console.warn(
      "[api] Google sign-in is offered in the UI but %s not set — the button will fail",
      googleMissing.join(" and "),
    );
  }
}
