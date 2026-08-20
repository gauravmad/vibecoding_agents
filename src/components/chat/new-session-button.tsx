"use client";

import * as React from "react";
import { PlusIcon } from "lucide-react";

import { startSession } from "@/lib/chat/actions";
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
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function onClick() {
    setError(null);
    setPending(true);
    const result = await startSession();
    // Only reached when the action returned instead of redirecting — i.e. it failed.
    if (result && !result.ok) {
      setError(result.message);
      setPending(false);
    }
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
