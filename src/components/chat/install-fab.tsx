"use client";

import * as React from "react";
import { CheckIcon, CopyIcon, TerminalIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { BuildPlan } from "@/lib/chat/api";
import { installCommand } from "@/lib/chat/install-command";

/**
 * The floating install action.
 *
 * Appears only once a plan exists, and stays with the founder as they scroll back through the
 * conversation — the command is the one thing they leave this screen to go and use, and hunting
 * for it inside a card they have scrolled past is exactly the friction worth removing.
 *
 * Collapsed it is a pill showing the command; on narrow screens it shrinks to the icon, because
 * a 60-character command in a floating element on a phone covers the transcript it floats over.
 */
export function InstallFab({
  plan,
  sessionId,
  className,
}: {
  plan: BuildPlan;
  sessionId: string;
  className?: string;
}) {
  const command = installCommand(plan, sessionId);
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<number | null>(null);

  // A pending timer firing after unmount is a state update on a dead component.
  React.useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
    } catch {
      /*
       * The clipboard API needs a secure context and a permission that can be refused. Falling
       * back to a hidden textarea keeps the button working on plain http and in locked-down
       * browsers, where the alternative is a button that silently does nothing.
       */
      const field = document.createElement("textarea");
      field.value = command;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      document.execCommand("copy");
      document.body.removeChild(field);
    }

    setCopied(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className={cn("pointer-events-none absolute right-4 bottom-4 z-20 md:right-6", className)}>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={copied ? "Command copied" : `Copy install command: ${command}`}
        className={cn(
          "nexus-btn-3d pointer-events-auto group flex max-w-[min(78vw,34rem)] items-center gap-2.5",
          "rounded-full py-2.5 pr-3.5 pl-4 text-white",
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        )}
      >
        <TerminalIcon className="size-4 shrink-0" />

        {/* The command itself, hidden on phones where it would cover the transcript. */}
        <code className="hidden truncate font-mono text-[12px] sm:block">{command}</code>
        <span className="font-medium sm:hidden">Copy install command</span>

        <span className="grid size-5 shrink-0 place-items-center">
          {copied ? <CheckIcon className="size-4" strokeWidth={3} /> : <CopyIcon className="size-3.5" />}
        </span>
      </button>

      {/* Announced rather than shown: the icon swap already carries it visually. */}
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? "Install command copied to the clipboard" : ""}
      </span>
    </div>
  );
}
