import NextAuth from "next-auth";
import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
// Imported purely so the `declare module "next-auth/jwt"` augmentation below resolves —
// TypeScript will not augment a module the file never pulls into its graph.
import type { JWT } from "next-auth/jwt";

import { refreshDecision } from "@/lib/auth/refresh-decision";

import * as api from "@/lib/auth/api";
import { ApiError } from "@/lib/auth/api";
import type { ApiSession, ApiUser } from "@/lib/auth/api";

/**
 * NextAuth is the SESSION layer; the Express backend is the SOURCE OF TRUTH.
 *
 * Nothing about a user is decided here. Both providers end the same way — with a call to the
 * backend that verifies the credential and returns its own access/refresh pair — and those
 * tokens are then carried inside NextAuth's encrypted JWT cookie. The backend never has to
 * trust this app's opinion about who is signed in.
 *
 * The access token is put on the session so server actions can reach it, and is stripped from
 * the `/api/auth/session` response in that route handler, so it never reaches the browser.
 * If you add a field here that must not be public, redact it there too.
 *
 * Google is the one asymmetry worth knowing about: NextAuth performs the OAuth code exchange
 * (it holds the client secret) and hands us an `id_token`, which the backend independently
 * re-verifies against Google's JWKS before it will mint a session.
 */

/**
 * Why a session is no longer usable. The proxy turns this into the `reason` on the sign-in URL,
 * and the dialog turns that into a sentence — so these two values are the difference between
 * "you were signed out" and "that sign-in was refused".
 *
 * They used to be one value. A Google sign-in the backend rejected reported itself as
 * `RefreshFailed`, so a brand-new sign-in was announced to the user as an expired session, and
 * the only place the two could be told apart was a server log line nobody was reading.
 */
export type SessionError = "RefreshFailed" | "GoogleSignInFailed";

declare module "next-auth" {
  interface Session {
    user: ApiUser & { id: string };
    accessToken: string;
    /** Set when the session cannot be used — the UI reads it and forces a fresh sign-in. */
    error?: SessionError;
    /**
     * The backend's own error code for that failure (`RATE_LIMITED`, `UNAUTHENTICATED`, …).
     * Carried so the dialog can say something true and specific instead of "try again", and so
     * a user reporting a problem can quote something more useful than "it didn't work".
     */
    errorCode?: string;
  }

  interface User {
    apiSession?: ApiSession;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    apiUser: ApiUser;
    accessToken: string;
    refreshToken: string;
    /** Epoch ms. Compared against `Date.now()` to decide when to rotate. */
    accessTokenExpiresAt: number;
    error?: SessionError;
    /** The backend's `error.code` for whatever went wrong. */
    errorCode?: string;
  }
}


/** The augmented JWT, named for use at the one call site that needs to narrow it. */
type SessionToken = JWT;

/**
 * Mark the session finished, and make it stay finished.
 *
 * Clearing `refreshToken` is what makes the terminal state terminal: with no token to present,
 * the refresh path cannot be re-entered even if some later code path forgets to check `error`.
 * `refreshDecision` already refuses on `error` alone — this is the second lock on the same door,
 * because the failure mode it prevents is an account-wide lockout rather than a bad render.
 */
function expire(
  token: SessionToken,
  error: SessionError = "RefreshFailed",
  errorCode?: string,
): SessionToken {
  return { ...token, refreshToken: "", error, errorCode };
}

/** The backend's stable error code, when the failure came from the backend at all. */
function codeOf(cause: unknown): string | undefined {
  return cause instanceof ApiError ? cause.code : undefined;
}

/** One line describing a failure, whatever kind of thing was thrown. */
function describe(cause: unknown): string {
  if (cause instanceof ApiError) return `${cause.code} (${cause.status}) ${cause.message}`;
  return cause instanceof Error ? cause.message : String(cause);
}

function tokenFromSession(session: ApiSession) {
  return {
    apiUser: session.user,
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    accessTokenExpiresAt: Date.now() + session.expiresIn * 1000,
  };
}

export const authConfig = {
  // Read explicitly so the NEXTAUTH_*-named variables keep working. NextAuth v5 prefers
  // AUTH_SECRET; supporting both means renaming the variable is optional, not urgent.
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,

  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID ?? process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET ?? process.env.GOOGLE_CLIENT_SECRET,
      // `id_token` is the whole point of this provider here: it is the artefact the backend can
      // verify on its own. Asking for offline access would add a Google refresh token we have
      // no use for, since the backend issues the session that actually matters.
      authorization: {
        params: { scope: "openid email profile", prompt: "select_account" },
      },
    }),

    /**
     * Handles BOTH signing in and signing up.
     *
     * Registering used to be two calls — create the account, then log in with the same
     * credentials — which meant a signup consumed two slots of the backend's deliberately
     * tight credential rate limit, and could half-succeed: account created, session not.
     * Users behind a shared IP hit that. One `authorize` call closes both holes, because the
     * backend's register endpoint already returns a live session.
     *
     * `mode` is not a trust boundary. A caller can post `mode: "register"` directly, but all
     * that gets them is the public signup endpoint, with the backend validating every field
     * exactly as it would otherwise.
     */
    Credentials({
      credentials: {
        mode: { label: "Mode", type: "text" },
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        name: { label: "Name", type: "text" },
        phone: { label: "Phone", type: "text" },
        linkedinUrl: { label: "LinkedIn", type: "text" },
      },
      async authorize(credentials) {
        type CredentialKey = "mode" | "email" | "password" | "name" | "phone" | "linkedinUrl";
        const str = (key: CredentialKey): string =>
          typeof credentials?.[key] === "string" ? credentials[key] : "";

        const email = str("email");
        const password = str("password");
        if (!email || !password) return null;

        try {
          const session =
            str("mode") === "register"
              ? await api.register({
                  name: str("name"),
                  email,
                  password,
                  phone: str("phone"),
                  linkedinUrl: str("linkedinUrl") || null,
                })
              : await api.login(email, password);

          // The returned object is handed to the `jwt` callback as `user` on first sign-in.
          return { id: session.user.id, email: session.user.email, name: session.user.name, apiSession: session };
        } catch (error) {
          if (error instanceof ApiError) {
            // Surfaced to the client as `signIn`'s error — thrown, because returning null
            // collapses every failure into a generic "CredentialsSignin" with no message.
            throw new CredentialsError(error.message, error.code);
          }
          throw error;
        }
      },
    }),
  ],

  session: { strategy: "jwt" },

  pages: {
    /*
     * There is no standalone /login page by design: signing in happens in a dialog anywhere on
     * the site, so both of these are the landing page.
     *
     * NO QUERY STRING HERE. NextAuth appends its own parameters by concatenation — it builds
     * `${page}?${params}` — so `"/?auth=signin"` produced
     *
     *   /?auth=signin?error=Configuration
     *
     * where the second `?` is just a character inside the value of `auth`. The error was
     * unreadable by anything, and the dialog opened on an `auth` parameter it could not match.
     * Plain `/` lets NextAuth build a valid URL, and `AuthDialogProvider` opens the dialog on
     * the `error` parameter as well as on `auth=signin`.
     *
     * The proxy is unaffected: it constructs its redirect with `URLSearchParams` and can keep
     * using `?auth=signin&next=…` safely.
     */
    signIn: "/",
    error: "/",
  },

  callbacks: {
    /**
     * Runs on every sign-in and every session read. Three distinct jobs, in order:
     * establish a session, keep it fresh, or report that it can no longer be kept.
     */
    async jwt({ token, user, account, trigger }) {
      // 1. Google sign-in: swap the id_token for a backend session.
      if (account?.provider === "google") {
        const idToken = account.id_token;
        if (!idToken) {
          console.error("[auth] Google returned no id_token — nothing to exchange");
          return expire(token, "GoogleSignInFailed", "NO_ID_TOKEN");
        }
        try {
          // `error`/`errorCode` are cleared explicitly. Spreading `token` first carries forward
          // whatever the previous attempt left behind, and a successful sign-in that still
          // reports an error is a session the proxy will bounce straight back out again.
          return {
            ...token,
            ...tokenFromSession(await api.loginWithGoogle(idToken)),
            error: undefined,
            errorCode: undefined,
          };
        } catch (cause) {
          /*
           * A REFUSED SIGN-IN, not an expired session — the two used to share `RefreshFailed`,
           * which is how a rate-limited login came to tell users their session had expired
           * seconds after they signed in. `GoogleSignInFailed` and the backend's own code now
           * travel as far as the dialog, so the screen says what the log says.
           *
           * Things that land here, in rough order of likelihood:
           *   RATE_LIMITED    — the backend refused the volume, not the identity
           *   UNAUTHENTICATED — the id_token did not verify; usually the two halves are
           *                     configured with different GOOGLE_CLIENT_IDs, so the audience
           *                     check fails on a perfectly valid token
           *   NETWORK_ERROR   — nobody set API_BASE_URL, or the backend is down
           */
          console.error("[auth] Google sign-in rejected by the backend: %s", describe(cause));
          return expire(token, "GoogleSignInFailed", codeOf(cause));
        }
      }

      // 2. Credentials sign-in: `authorize` already fetched the session.
      if (user?.apiSession) {
        return { ...token, ...tokenFromSession(user.apiSession) };
      }

      // 3. An explicit refresh (after profile completion). The cookie holds a snapshot of the
      //    user, so without re-reading it the app would still believe the profile is
      //    incomplete and bounce the user back to the form it just accepted.
      if (trigger === "update" && token.accessToken) {
        try {
          return { ...token, apiUser: await api.me(token.accessToken) };
        } catch {
          /* fall through to the refresh path below */
        }
      }

      // 4. Subsequent reads: rotate the access token shortly before it expires.
      const decision = refreshDecision(token);
      if (decision === "keep") return token;
      if (decision === "expired") return expire(token);

      try {
        return {
          ...token,
          ...tokenFromSession(await api.refresh(token.refreshToken!)),
          error: undefined,
          errorCode: undefined,
        };
      } catch (cause) {
        // Logged before the token is discarded. A bare catch here made this failure
        // invisible: the user is bounced to sign-in with `reason=expired`, and nothing
        // anywhere recorded whether the backend said 401, was unreachable, or returned
        // something unparseable — three different problems with three different fixes.
        console.error("[auth] refresh failed, signing the session out: %s", describe(cause));
        /*
         * The chain is broken — revoked, expired, or replayed.
         *
         * `expire` DROPS the refresh token rather than carrying it forward. Keeping it was the
         * bug: this callback runs on every request that touches the session, so a retained
         * token was re-presented on the next request, and the one after that, dozens of times a
         * minute. Re-presenting an already-rotated refresh token is the exact signature of a
         * replay attack, so the backend revoked the whole family — turning a transient failure
         * into a permanent sign-out that no amount of retrying could recover from.
         *
         * The identity is kept so the UI can say "your session expired" to a named user rather
         * than dumping them on a blank page.
         */
        return expire(token, "RefreshFailed", codeOf(cause));
      }
    },

    session({ session, token }) {
      if (token.apiUser) {
        session.user = { ...token.apiUser, id: token.apiUser.id, emailVerified: null };
      }
      session.accessToken = token.accessToken;
      if (token.error) session.error = token.error;
      if (token.errorCode) session.errorCode = token.errorCode;
      return session;
    },
  },

  events: {
    /**
     * Revoke the backend session on sign-out. Clearing the NextAuth cookie only ends the
     * browser's session — the refresh token would otherwise stay valid for its full lifetime,
     * so "sign out" on a shared machine would not actually sign anything out.
     */
    async signOut(message) {
      const token = "token" in message ? (message.token as SessionToken | null) : null;
      if (!token?.refreshToken) return;
      try {
        await api.logout(token.refreshToken);
      } catch {
        /* best effort — a failed revoke must never block the user from signing out */
      }
    },
  },
} satisfies NextAuthConfig;

/**
 * Carries the backend's own wording — and its stable error code — through to the form, instead
 * of the generic "CredentialsSignin" the client would otherwise see.
 */
export class CredentialsError extends Error {
  // NextAuth only forwards errors whose `type` it recognises; `CredentialsSignin` is the one
  // that reaches the client without leaking a stack trace.
  static type = "CredentialsSignin";
  type = "CredentialsSignin";
  /** The backend's `error.code`, e.g. EMAIL_TAKEN — what the form switches on. */
  apiCode: string;
  code: string;

  constructor(message: string, apiCode = "UNKNOWN") {
    super(message);
    this.apiCode = apiCode;
    this.code = message;
  }
}

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth(authConfig);

/**
 * Re-read the user from the backend and rewrite the session cookie. Named for what it does,
 * so call sites do not have to explain what an `unstable_` prefix means.
 */
export async function refreshSession() {
  await unstable_update({});
}
