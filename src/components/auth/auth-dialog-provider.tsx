"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";

import { AuthDialog } from "@/components/auth/auth-dialog";
import { signInNotice, type SignInNotice } from "@/lib/auth/sign-in-notice";

/**
 * One dialog for the whole page.
 *
 * "Open the playbook" appears in the nav, the hero and the footer. Each rendering its own
 * <Dialog> would mean three copies of the form, three pieces of state, and three chances for
 * two of them to be open at once. They share this one instead.
 */

type AuthDialogContext = {
  open: (options?: { next?: string }) => void;
  close: () => void;
  isOpen: boolean;
};

const Context = React.createContext<AuthDialogContext | null>(null);

export function useAuthDialog(): AuthDialogContext {
  const context = React.useContext(Context);
  if (!context) {
    throw new Error("useAuthDialog must be used inside <AuthDialogProvider>");
  }
  return context;
}

/**
 * The `?auth=signin` entry point — how the proxy sends a signed-out user back from a protected
 * route with the prompt already showing, instead of dropping them on the landing page with no
 * explanation for why they are not where they asked to be.
 *
 * Isolated into its own component because `useSearchParams` opts the nearest Suspense boundary
 * into client-side rendering. Keeping it here means only this null-rendering leaf is affected,
 * rather than every page inside the provider.
 */
function AuthDialogUrlSync({
  onRequest,
}: {
  onRequest: (next: string | null, notice: SignInNotice | null) => void;
}) {
  const searchParams = useSearchParams();
  const authParam = searchParams.get("auth");
  const nextParam = searchParams.get("next");
  // Why the proxy sent them here (`reason`/`code`), or why NextAuth's own flow gave up
  // (`error`). Without these the dialog reappears with no explanation for why the user is not
  // where they asked to be, which is indistinguishable from the app losing their click.
  const reasonParam = searchParams.get("reason");
  const codeParam = searchParams.get("code");
  const errorParam = searchParams.get("error");

  React.useEffect(() => {
    // `error` opens the dialog too: NextAuth redirects failures to `/?error=…` with no `auth`
    // parameter of its own, and without this the user lands on the landing page with a message
    // they cannot see because nothing opened.
    if (authParam !== "signin" && !errorParam) return;
    onRequest(nextParam, signInNotice(reasonParam, codeParam, errorParam));
  }, [authParam, nextParam, reasonParam, codeParam, errorParam, onRequest]);

  return null;
}

export function AuthDialogProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [next, setNext] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<SignInNotice | null>(null);

  const handleUrlRequest = React.useCallback(
    (requestedNext: string | null, urlNotice: SignInNotice | null) => {
      setNext(requestedNext);
      setNotice(urlNotice);
      setIsOpen(true);
    },
    [],
  );

  const value = React.useMemo<AuthDialogContext>(
    () => ({
      open: (options) => {
        setNext(options?.next ?? null);
        // Someone who clicked "Open the playbook" is not recovering from anything, so a notice
        // left over from an earlier redirect must not greet them.
        setNotice(null);
        setIsOpen(true);
      },
      close: () => setIsOpen(false),
      isOpen,
    }),
    [isOpen],
  );

  return (
    <Context.Provider value={value}>
      <React.Suspense fallback={null}>
        <AuthDialogUrlSync onRequest={handleUrlRequest} />
      </React.Suspense>
      {children}
      <AuthDialog open={isOpen} onOpenChange={setIsOpen} next={next} notice={notice} />
    </Context.Provider>
  );
}
