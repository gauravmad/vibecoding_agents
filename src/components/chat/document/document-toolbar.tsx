"use client";

import * as React from "react";
import { CheckIcon, CopyIcon, DownloadIcon, PrinterIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { copyText } from "@/lib/clipboard";
import type { PlanRevisionView } from "@/lib/chat/api";
import { VersionPicker } from "@/components/chat/document/version-picker";

const BUTTON =
  "nexus-btn-glass inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border/70 px-3 py-1.5 text-[12.5px] font-medium text-foreground/80 transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

/**
 * Everything a founder does WITH the plan rather than in it: pick a version, take the markdown
 * away, print it.
 *
 * Every control carries a text label, not an icon alone — this is the page a founder hands to
 * someone, and "the one with the arrow" is not an instruction anyone can follow.
 *
 * Copy and Download work from the markdown exactly as the server rendered it, which is the same
 * text the CLI writes to `plan.md`, so what leaves the page is what is on it.
 */
export function DocumentToolbar({
  sessionId,
  markdown,
  filename,
  revisions,
  version,
  currentVersion,
  reviewAction,
  className,
}: {
  sessionId: string;
  markdown: string;
  /** What the download is saved as — the plan title's slug plus the version. */
  filename: string;
  revisions: PlanRevisionView[];
  version: number;
  currentVersion: number;
  /**
   * The review control, rendered last, at the right end of the row. Empty until the review
   * runner exists; the toolbar does not decide when a review is offered, the slot's owner does.
   */
  reviewAction?: React.ReactNode;
  className?: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const [announcement, setAnnouncement] = React.useState("");
  const timer = React.useRef<number | null>(null);

  // A pending timer firing after unmount is a state update on a dead component.
  React.useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  /** Says what just happened, then clears — so the same action twice is announced twice. */
  function flash(message: string, didCopy: boolean) {
    setCopied(didCopy);
    setAnnouncement(message);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setCopied(false);
      setAnnouncement("");
    }, 1600);
  }

  async function copy() {
    await copyText(markdown);
    flash("Plan copied to the clipboard as markdown", true);
  }

  function download() {
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Not revoked synchronously: Safari can still be reading the blob after click() returns.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    flash(`Downloading ${filename}`, false);
  }

  return (
    <div className={cn("flex flex-wrap items-center justify-end gap-2", className)}>
      <VersionPicker
        key={version}
        sessionId={sessionId}
        revisions={revisions}
        version={version}
        currentVersion={currentVersion}
      />

      <button
        type="button"
        onClick={() => void copy()}
        title="Copy the plan as markdown"
        className={BUTTON}
      >
        {copied ? (
          <CheckIcon className="size-3.5 text-primary" strokeWidth={3} />
        ) : (
          <CopyIcon className="size-3.5" />
        )}
        {copied ? "Copied" : "Copy"}
      </button>

      <button type="button" onClick={download} title={`Download ${filename}`} className={BUTTON}>
        <DownloadIcon className="size-3.5" />
        Download
      </button>

      <button
        type="button"
        onClick={() => window.print()}
        title="Print, or save as PDF"
        className={BUTTON}
      >
        <PrinterIcon className="size-3.5" />
        Print
      </button>

      {reviewAction}

      {/* Announced rather than shown twice: the label swap already carries it visually. */}
      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </div>
  );
}
