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
   * A session whose refresh chain has broken counts as signed out.
   *
   * `session.user` survives a failed refresh — the identity is deliberately kept so the UI can
   * name the user — so gating on `session?.user` alone left someone sitting on /dashboard with
   * a dead access token, every request 401ing, and no way out but a manual reload. The error
   * flag was written by the jwt callback and, until now, read by nothing at all.
   */
  const expired = session?.error === "RefreshFailed";
  const signedIn = session?.user != null && !expired;

  // Signed out, heading somewhere private: open the sign-in dialog on the landing page and
  // keep the destination so the user resumes where they meant to go.
  if (!signedIn && (isProtected || isCompletingProfile)) {
    const url = new URL("/", nextUrl);
    url.searchParams.set("auth", "signin");
    url.searchParams.set("next", pathname);
    // Distinguishes "you were signed out" from "please sign in", so the dialog can say which.
    if (expired) url.searchParams.set("reason", "expired");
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
