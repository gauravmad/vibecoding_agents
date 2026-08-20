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
 * `startSession` redirects on success, so the pending state is only ever cleared on failure —
 * on success this component unmounts mid-navigation and clearing it would be a state update on
 * an unmounted tree.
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
