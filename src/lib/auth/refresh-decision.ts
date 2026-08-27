/**
 * Should this token be refreshed, left alone, or is it finished?
 *
 * Extracted from the `jwt` callback because the callback runs on EVERY request that touches the
 * session and its branching is where a refresh storm was hiding. Pulling the rule out makes it
 * testable without standing up NextAuth.
 *
 * The bug this exists to prevent:
 *
 *   The failure branch used to return `{ ...token, error: "RefreshFailed" }` — keeping the
 *   refresh token and leaving the expiry in the past. The next request therefore re-entered the
 *   refresh branch and presented THE SAME, ALREADY-ROTATED token again, and so did the one after
 *   that. Ten-plus refreshes a second, every one of them re-presenting a token the backend had
 *   already rotated.
 *
 *   That is not merely wasteful: re-presenting a rotated refresh token outside the rotation
 *   grace window is the exact signature of a stolen-token replay. The backend did what it is
 *   supposed to do and revoked the whole token family, which turned a recoverable blip into a
 *   permanent sign-out. The retry loop was not a symptom of the revocation — it caused it.
 *
 * So a terminal failure has to be terminal. `"expired"` is a one-way door.
 */

export type RefreshDecision = "keep" | "refresh" | "expired";

export type RefreshInput = {
  /** Absent on a token that has never been through sign-in. */
  accessTokenExpiresAt?: number;
  refreshToken?: string;
  /** Any value is terminal — see the check below. */
  error?: string;
};

/**
 * Refresh a little early. Without the skew a token expiring in 200ms passes the check and then
 * 401s mid-request; a minute of margin costs nothing and removes that whole class of flake.
 */
export const REFRESH_SKEW_MS = 60_000;

export function refreshDecision(
  token: RefreshInput,
  now: number = Date.now(),
): RefreshDecision {
  /*
   * Checked FIRST, before expiry or token presence. This is the whole fix: once the chain has
   * broken, no later condition may put us back on the refresh path. Ordering this after the
   * expiry check would restore the loop exactly.
   *
   * ANY error, not just "RefreshFailed". A token can also arrive here having never had a
   * successful sign-in at all — `GoogleSignInFailed` — and it carries no refresh token to
   * present, so attempting the refresh path with it would produce a second, more confusing
   * failure on top of the first. Matching on one specific string meant every new error value
   * silently re-opened the loop this module was written to close.
   */
  if (token.error) return "expired";

  // Never signed in, or a token shape we do not recognise: nothing to refresh, nothing to fail.
  if (!token.accessTokenExpiresAt) return "keep";

  if (now < token.accessTokenExpiresAt - REFRESH_SKEW_MS) return "keep";

  /*
   * Due for refresh but there is nothing to refresh WITH. Terminal rather than "keep": the
   * access token is inside the skew window and about to be rejected by the backend, so
   * pretending the session is healthy only defers the failure to a worse moment.
   */
  if (!token.refreshToken) return "expired";

  return "refresh";
}
