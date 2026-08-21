"use client";

import * as React from "react";
import { PlusIcon } from "lucide-react";

import { useRouter } from "next/navigation";

import { startSession, sessionHref } from "@/lib/chat/start-session";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

/**
 * Start a session and go to it.
 *
 * Creates the session with a direct POST and navigates — no server action, no revalidation,
 * so the wait is the ~40ms the backend actually needs rather than the ~2s the action path cost.
 */
export function NewSessionButton({
  size = "default",
  className,
}: {
  size?: "default" | "sm" | "lg";
  className?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function onClick() {
    setError(null);
    setPending(true);
    const result = await startSession();
    if (!result.ok) {
      setError(result.message);
      setPending(false);
      return;
    }
    router.push(sessionHref(result.id));
    // Same reason as the sidebar's copy: on the session index this button is re-rendered rather
    // than unmounted, so the pending state has to be cleared explicitly.
    setPending(false);
  }

  return (
    <div className={className}>
      <Button size={size} onClick={onClick} disabled={pending}>
        {pending ? (
          <>
            <Spinner /> Starting…
          </>
        ) : (
          <>
            <PlusIcon data-icon="inline-start" />
            New session
          </>
        )}
      </Button>
      {error && (
        <p role="alert" className="mt-1.5 text-[12.5px] text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
