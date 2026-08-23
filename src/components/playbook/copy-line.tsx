"use client";

import * as React from "react";
import { CheckIcon, CopyIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * A command, and a button that copies it.
 *
 * Selecting a terminal command by hand is where people lose a leading `$`, a trailing
 * newline, or half the flags — and the audience here is founders for whom a mistyped
 * command is an unexplained error rather than an obvious typo. So the text is never the
 * interaction; the button is.
 *
 * `muted` is for a command carrying a placeholder. It should look copyable and be visibly
 * incomplete, because copying `--token=…` and running it produces a confusing failure.
 */
export function CopyLine({
  command,
  label,
  muted = false,
}: {
  command: string;
  label?: string;
  muted?: boolean;
}) {
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
    } catch {
      // Clipboard access is refused in some browsers without a user gesture chain, and over
      // plain HTTP. Failing silently is right: the command is on screen and selectable, so
      // an error toast would be noise about something the reader can already do by hand.
    }
  }

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-lg border bg-background/60 py-2 pr-2 pl-3",
        muted && "border-dashed",
      )}
    >
      {label && (
        <span className="shrink-0 font-mono text-[10.5px] tracking-wider text-muted-foreground uppercase">
          {label}
        </span>
      )}
      <code
        className={cn(
          "min-w-0 flex-1 overflow-x-auto font-mono text-[12.5px] whitespace-nowrap",
          muted ? "text-muted-foreground" : "text-foreground",
        )}
      >
        {command}
      </code>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : `Copy: ${command}`}
        className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {copied ? (
          <CheckIcon className="size-3.5 text-primary" />
        ) : (
          <CopyIcon className="size-3.5" />
        )}
      </button>
    </div>
  );
}
