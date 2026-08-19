"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";

import { useAuthDialog } from "@/components/auth/auth-dialog-provider";

/**
 * The "Open the playbook" control, in one place.
 *
 * Signed in, it is a plain <Link> to the dashboard — a real anchor, so middle-click, ⌘-click
 * and "copy link address" all behave. Signed out, it is a <button> that opens the sign-in
 * dialog, because it does not navigate anywhere and pretending otherwise would be a lie the
 * browser exposes the moment someone opens it in a new tab.
 *
 * While the session is still loading it renders as the link. That is the optimistic choice:
 * the proxy catches a signed-out user on arrival, so the worst case is one redirect — whereas
 * defaulting to the button would flash "sign in" at people who already are.
 */

export function PlaybookCta({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const { status } = useSession();
  const { open } = useAuthDialog();

  if (status === "authenticated" || status === "loading") {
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
