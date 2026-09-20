"use client";

import * as React from "react";
import { CheckIcon, CopyIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { copyText } from "@/lib/clipboard";
import type { PerOs } from "@/lib/docs/os";

/**
 * A command, lit up as the thing you are meant to do.
 *
 * The guide this replaced rendered its prose and its commands in the same grey bordered
 * box, which meant the one line the reader had to act on looked exactly like the sentence
 * explaining it. Here the command gets the accent, a `$` glyph and a copy button, and the
 * prose stays prose. Nothing else on the page is allowed that treatment.
 *
 * `caption` is for what the command proves rather than what it does — the expected output
 * of a verify step. "Install Node" is not actionable to someone who cannot tell whether it
 * worked.
 */
export function CommandBlock({
  command,
  caption,
  muted = false,
  className,
}: {
  command: string;
  caption?: React.ReactNode;
  /** A command carrying a placeholder: copyable, and visibly incomplete. */
  muted?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<number | null>(null);

  React.useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    await copyText(command);
    setCopied(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div
        className={cn(
          "group/cmd flex items-start gap-3 rounded-xl border py-2.5 pr-2 pl-3.5 transition-colors",
          muted
            ? "border-dashed border-border bg-background/40"
            : "border-primary/25 bg-[color-mix(in_oklab,var(--nexus-accent)_9%,transparent)] hover:border-primary/45",
        )}
      >
        <span
          aria-hidden
          className="mt-px shrink-0 font-mono text-[12.5px] leading-relaxed text-primary select-none"
        >
          $
        </span>

        {/* break-all, not a horizontal scroller. These run past the width of a phone, and a
            command you scroll sideways to finish reading looks truncated — the wrong
            feeling for a string you are about to run. */}
        <code
          className={cn(
            "min-w-0 flex-1 font-mono text-[12.5px] leading-relaxed break-all",
            muted ? "text-muted-foreground" : "text-foreground",
          )}
        >
          {command}
        </code>

        <button
          type="button"
          onClick={() => void copy()}
          aria-label={copied ? "Copied" : `Copy: ${command}`}
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-md transition-colors",
            "text-muted-foreground hover:bg-primary/15 hover:text-primary",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          )}
        >
          {copied ? (
            <CheckIcon className="size-3.5 text-primary" strokeWidth={3} />
          ) : (
            <CopyIcon className="size-3.5" />
          )}
        </button>
      </div>

      {caption && (
        <p className="pl-1 text-[12px] leading-relaxed text-muted-foreground">{caption}</p>
      )}

      <span role="status" aria-live="polite" className="sr-only">
        {copied ? "Copied to the clipboard" : ""}
      </span>
    </div>
  );
}

/**
 * The same command in both its forms, one of which is hidden.
 *
 * Both are in the DOM at all times and CSS decides which is displayed — see the `.os-macos`
 * / `.os-windows` rules in globals.css. That is what lets the page render the correct
 * command on the very first paint, before React has read anything.
 *
 * The cost is two copy buttons per command. Only one is ever visible, so only one is
 * reachable, and `display: none` takes the hidden one out of the tab order too.
 */
export function OsCommand({
  command,
  caption,
  className,
}: {
  command: PerOs<string | null>;
  caption?: PerOs<React.ReactNode>;
  className?: string;
}) {
  return (
    <>
      {command.macos && (
        <div className={cn("os-macos", className)}>
          <CommandBlock command={command.macos} caption={caption?.macos} />
        </div>
      )}
      {command.windows && (
        <div className={cn("os-windows", className)}>
          <CommandBlock command={command.windows} caption={caption?.windows} />
        </div>
      )}
    </>
  );
}
