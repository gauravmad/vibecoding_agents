import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { auth } from "@/auth";

/**
 * The route gate. (Next 16 renamed Middleware to Proxy; same execution point.)
 *
 * Two rules, and nothing else:
 *
 *   1. `/dashboard/**` needs a session. Without one, bounce to the landing page with the
 *      sign-in dialog open and remember where the user was headed.
 *   2. A session whose profile is incomplete — the state a fresh Google sign-in lands in,
 *      because Google never supplies a phone number — is held at `/register/complete`.
 *
 * This is an OPTIMISTIC check, per the Next.js guidance: it reads the signed session cookie
 * and redirects. It is not the authorization boundary. The backend re-verifies the access
 * token on every request it serves, which is what actually protects the data.
 */

const PROTECTED = "/dashboard";
const COMPLETE_PROFILE = "/register/complete";

export default auth((request) => {
  const { nextUrl } = request as NextRequest & { auth: unknown };
  const session = request.auth;
  const { pathname } = nextUrl;

  const isProtected = pathname === PROTECTED || pathname.startsWith(`${PROTECTED}/`);
  const isCompletingProfile = pathname === COMPLETE_PROFILE;

  /*
   * A session carrying an error counts as signed out.
   *
   * `session.user` survives a failed refresh — the identity is deliberately kept so the UI can
   * name the user — so gating on `session?.user` alone left someone sitting on /dashboard with
   * a dead access token, every request 401ing, and no way out but a manual reload. The error
   * flag was written by the jwt callback and, until now, read by nothing at all.
   */
  const failure = session?.error;
  const signedIn = session?.user != null && failure == null;

  // Signed out, heading somewhere private: open the sign-in dialog on the landing page and
  // keep the destination so the user resumes where they meant to go.
  if (!signedIn && (isProtected || isCompletingProfile)) {
    const url = new URL("/", nextUrl);
    url.searchParams.set("auth", "signin");
    url.searchParams.set("next", pathname);
    /*
     * Why the dialog is being shown, in words it can render.
     *
     * `expired` used to be the answer to every one of these, including "the backend refused the
     * sign-in you completed four seconds ago" — which is how a rate-limited Google login came to
     * announce itself as an expired session. `refused` is the honest answer for that case, and
     * `code` carries the backend's own reason so the dialog can be specific and the user has
     * something concrete to quote in a bug report.
     */
    if (failure === "GoogleSignInFailed") {
      url.searchParams.set("reason", "refused");
      if (session?.errorCode) url.searchParams.set("code", session.errorCode);
    } else if (failure) {
      url.searchParams.set("reason", "expired");
    }
    return NextResponse.redirect(url);
  }

  if (!signedIn) return NextResponse.next();

  const profileComplete = session.user.profileComplete === true;

  // Signed in but still missing a phone number: everything private funnels to the one form
  // that can fix it.
  if (!profileComplete && isProtected) {
    return NextResponse.redirect(new URL(COMPLETE_PROFILE, nextUrl));
  }

  // Already complete: the completion form has nothing left to ask.
  if (profileComplete && isCompletingProfile) {
    return NextResponse.redirect(new URL(PROTECTED, nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  /**
   * Only the routes that can redirect. Without a matcher this runs on every request including
   * `_next/static` and `public/`, and an auth redirect on a stylesheet request breaks the page
   * it was meant to protect.
   */
  matcher: ["/dashboard/:path*", "/register/complete"],
};
