"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { ChatMark } from "@/components/chat/chat-mark";

/** After this long a silent wait starts to read as a hang, so the elapsed clock appears. */
const REASSURE_AFTER_MS = 6_000;

/**
 * The gap between sending and the first token.
 *
 * The advisor runs a multi-stage pipeline against a reasoning model, so this gap is routinely
 * several seconds and occasionally much longer — long enough that the founder starts wondering
 * whether the send worked. Three motions answer three different doubts:
 *
 *   the needle hunting  — something is being worked out
 *   the label shimmering — the page is alive, not frozen mid-paint
 *   the rail scanning    — time is passing and being spent on this
 *
 * The rail is deliberately indeterminate. There is no honest percentage to report, and a bar
 * that creeps to 90% and stalls is a lie the founder only has to catch once before they stop
 * believing any progress this product shows them.
 *
 * The elapsed clock is held back for six seconds. Showing it from the first frame would make a
 * fast reply look slow — a counter appearing at 0s draws the eye to a number that is about to
 * become irrelevant — while a wait long enough to worry about is a wait worth quantifying.
 */
export function ThinkingIndicator({ className }: { className?: string }) {
  const [elapsed, setElapsed] = React.useState(0);

  React.useEffect(() => {
    // Mount time, not a prop: this component is rendered exactly when the wait begins and
    // unmounted the moment the first token lands, so its own lifetime IS the wait.
    const startedAt = Date.now();
    const id = window.setInterval(() => setElapsed(Date.now() - startedAt), 500);
    return () => window.clearInterval(id);
  }, []);

  const reassuring = elapsed >= REASSURE_AFTER_MS;

  return (
    <div className={cn("flex gap-3 py-1", className)}>
      <ChatMark thinking className="mt-0.5" />

      {/*
        `aria-live="polite"` with `aria-busy` rather than a visually-hidden "loading" string:
        a screen reader announces the label once when it appears and again only if it changes,
        which is the same information the sighted reader gets from the shimmer.
      */}
      <div className="flex min-w-0 flex-col gap-2 pt-1.5" aria-live="polite" aria-busy="true">
        <div className="flex items-baseline gap-2.5">
          <span className="tk-label font-mono text-[11px] tracking-[0.16em] select-none">
            THINKING…
          </span>
          {reassuring && (
            <span className="font-mono text-[10.5px] text-muted-foreground/70 tabular-nums">
              {Math.floor(elapsed / 1000)}s
            </span>
          )}
        </div>

        {/* Sized to the label rather than the column: a full-width bar would read as a page
            loader, and what is loading is one reply. */}
        <span aria-hidden className="tk-rail w-[132px]" />
      </div>
    </div>
  );
}
