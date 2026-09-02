/**
 * Why the sign-in dialog just opened, in a sentence the user can act on.
 *
 * The proxy has always written a `reason` onto the redirect it sends people to. Nothing read
 * it. So the whole explanation for being thrown off `/dashboard` was a word in the address bar,
 * and the dialog that appeared said the same thing whether the session had quietly expired
 * overnight or the backend had just refused a sign-in completed four seconds earlier.
 *
 * Pure and separate from the component so the wording can be tested without rendering a dialog.
 */

export type SignInNotice = {
  /** Shown in the dialog. Written for a founder, not an engineer. */
  message: string;
  /**
   * `error` earns a red panel; `info` is a neutral one. An expired session is not a mistake
   * anyone made, and colouring it like a failure makes the product feel broken when it is
   * working exactly as designed.
   */
  tone: "error" | "info";
};

/**
 * Backend error codes worth their own wording. Anything absent falls through to the generic
 * refusal, which still names the code — a founder who can quote `PLAN_NOT_READY` at us is far
 * easier to help than one who can only say it did not work.
 */
const REFUSAL_MESSAGES: Record<string, string> = {
  // The one that produced this whole module: a shared rate-limit bucket refusing the volume,
  // reported to the user as an expired session.
  RATE_LIMITED: "Too many sign-in attempts just now. Give it a minute and try again.",
  NETWORK_ERROR: "We could not reach the server. Try again in a moment.",
  /*
   * Not a user problem at all — the deployment is calling the API over http://, which it
   * refuses. Worded so a founder reports something useful rather than retrying forever, since
   * no amount of retrying will change it.
   */
  HTTPS_REQUIRED:
    "Sign-in is misconfigured on our side, not yours. Please report this — the API is being called insecurely.",
  NO_ID_TOKEN: "Google did not complete the sign-in. Try again.",
  UPSTREAM_ERROR: "Google sign-in is unavailable right now. Use your email and password instead.",
  UNAUTHENTICATED:
    "Google could not verify that account. Try again, or sign in with your email and password.",
};

export function signInNotice(
  reason: string | null,
  code?: string | null,
  /** NextAuth's own `?error=` — present when its flow failed before ours was reached. */
  authError?: string | null,
): SignInNotice | null {
  if (reason === "refused") {
    const known = code ? REFUSAL_MESSAGES[code] : undefined;
    return {
      tone: "error",
      message:
        known ??
        `That sign-in was refused${code ? ` (${code})` : ""}. Try again, or use your email and password.`,
    };
  }

  if (reason === "expired") {
    return {
      tone: "info",
      message: "Your session ended. Sign in again to pick up where you left off.",
    };
  }

  if (authError) {
    /*
     * NextAuth reports its own failures as coarse types. `Configuration` is the one that
     * actually shows up: it is what NextAuth emits for anything thrown inside the auth config
     * that is not one of its own error classes. Nothing here can be more specific than the
     * server log, so this says so rather than guessing.
     */
    return {
      tone: "error",
      message: "Something went wrong signing you in. Please try again.",
    };
  }

  return null;
}
