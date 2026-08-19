"use client";

import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";

/**
 * "Continue with Google", used by both the dialog and the register page.
 *
 * The mark is inlined rather than fetched: Google's brand guidelines require the four-colour
 * logo be shown unaltered, and an <img> to a remote host would flash, fail offline, and leak a
 * request to Google before the user has chosen anything.
 */

function GoogleMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3.01h3.88c2.27-2.09 3.58-5.17 3.58-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.08 7.94-2.91l-3.88-3.01c-1.08.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.73-4.95H1.28v3.11A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.28a7.2 7.2 0 0 1 0-4.56V6.61H1.28a12 12 0 0 0 0 10.78l3.99-3.11Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.35.61 4.6 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l3.99 3.11C6.22 6.88 8.87 4.77 12 4.77Z"
      />
    </svg>
  );
}

export function GoogleButton({
  onClick,
  pending = false,
  disabled = false,
  label = "Continue with Google",
}: {
  onClick: () => void;
  pending?: boolean;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || pending}
      className={cn(
        "vc-btn3d-dark inline-flex h-11 w-full items-center justify-center gap-2.5",
        "rounded-full px-5 text-[14.5px] font-medium",
        "disabled:pointer-events-none disabled:opacity-60",
      )}
    >
      {pending ? <Spinner className="size-4" /> : <GoogleMark className="size-[18px]" />}
      {pending ? "Redirecting to Google…" : label}
    </button>
  );
}
