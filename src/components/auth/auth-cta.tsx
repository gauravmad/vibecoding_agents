"use client";

import Link from "next/link";

import { useAuthDialog } from "@/components/auth/auth-dialog-provider";

/**
 * The landing page's one call to action, in its two forms.
 *
 * Signed in, it is a plain <Link> to the dashboard — a real anchor, so middle-click, ⌘-click
 * and "copy link address" all behave. Signed out, it is a <button> that opens the sign-in
 * dialog, because it does not navigate anywhere and pretending otherwise would be a lie the
 * browser exposes the moment someone opens it in a new tab.
 *
 * `signedIn` comes from the server's `auth()` rather than `useSession()`. The two states now
 * carry different labels ("Sign in" / "Dashboard"), and the client session starts as
 * "loading" on every page view — reading it here would paint one label and swap to the other
 * a moment later.
 */
export function AuthCta({
  signedIn,
  className,
  children,
}: {
  signedIn: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const { open } = useAuthDialog();

  if (signedIn) {
    return (
      <Link href="/dashboard" className={className}>
        {children}
      </Link>
    );
  }

  return (
    <button type="button" onClick={() => open({ next: "/dashboard" })} className={className}>
      {children}
    </button>
  );
}
