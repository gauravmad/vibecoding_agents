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

declare module "next-auth" {
  interface Session {
    user: ApiUser & { id: string };
    accessToken: string;
    /** Set when the refresh chain broke — the UI reads it and forces a fresh sign-in. */
    error?: "RefreshFailed";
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
    error?: "RefreshFailed";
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
function expire(token: SessionToken): SessionToken {
  return { ...token, refreshToken: "", error: "RefreshFailed" as const };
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
    // There is no standalone /login page by design: signing in happens in a dialog anywhere on
    // the site. A proxy redirect therefore lands on the landing page with the dialog opened.
    signIn: "/?auth=signin",
    error: "/?auth=signin",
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
          return { ...token, error: "RefreshFailed" as const };
        }
        try {
          return { ...token, ...tokenFromSession(await api.loginWithGoogle(idToken)) };
        } catch (cause) {
          /*
           * This branch is why a *sign-in* failure reports itself as `RefreshFailed`: there is
           * one error slot on the token and the proxy turns it into `reason=expired`. So a
           * rejected id_token and a genuinely stale session look identical from the browser,
           * and the only way to tell them apart is this line.
           *
           * The likeliest cause is an audience mismatch — the backend verifies the token
           * against its own GOOGLE_CLIENT_ID, so if the two halves are configured with
           * different client IDs every login is refused with a perfectly valid token.
           */
          console.error(
            "[auth] Google sign-in rejected by the backend: %s",
            cause instanceof ApiError
              ? `${cause.code} (${cause.status}) ${cause.message}`
              : cause instanceof Error
                ? cause.message
                : String(cause),
          );
          return { ...token, error: "RefreshFailed" as const };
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
        return { ...token, ...tokenFromSession(await api.refresh(token.refreshToken!)), error: undefined };
      } catch (cause) {
        // Logged before the token is discarded. A bare catch here made this failure
        // invisible: the user is bounced to sign-in with `reason=expired`, and nothing
        // anywhere recorded whether the backend said 401, was unreachable, or returned
        // something unparseable — three different problems with three different fixes.
        console.error(
          "[auth] refresh failed, signing the session out: %s",
          cause instanceof ApiError
            ? `${cause.code} (${cause.status}) ${cause.message}`
            : cause instanceof Error
              ? cause.message
              : String(cause),
        );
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
        return expire(token);
      }
    },

    session({ session, token }) {
      if (token.apiUser) {
        session.user = { ...token.apiUser, id: token.apiUser.id, emailVerified: null };
      }
      session.accessToken = token.accessToken;
      if (token.error) session.error = token.error;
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
