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

  // Signed out, heading somewhere private: open the sign-in dialog on the landing page and
  // keep the destination so the user resumes where they meant to go.
  if (!session?.user && (isProtected || isCompletingProfile)) {
    const url = new URL("/", nextUrl);
    url.searchParams.set("auth", "signin");
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (!session?.user) return NextResponse.next();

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
