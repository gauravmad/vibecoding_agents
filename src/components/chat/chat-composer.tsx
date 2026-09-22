"use client";

import * as React from "react";
import { ArrowUpIcon, SquareIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Textarea } from "@/components/ui/textarea";
import { useViewAs } from "@/components/playbook/view-as-provider";

/**
 * The composer.
 *
 * `nexus-animated-border` is the product's animated conic hairline — the same treatment the landing
 * page puts on its primary call to action. Using it here is the point: the input is where the
 * founder does the work, so it should be the most alive surface on the screen. It tightens on
 * focus, and globals.css disables the sweep under prefers-reduced-motion.
 *
 * Two placements, because the input has two jobs. `hero` sits in the middle of an empty
 * session, where it IS the page and should be looked at. `docked` pins to the bottom of a
 * running conversation, where it should stay out of the way of the transcript.
 *
 * Reads `useViewAs()` itself rather than taking a `disabled`/`viewing` prop: both call sites
 * (WorkspaceHome's hero and ChatSessionView's empty-state bare variant) live under the
 * dashboard layout's `ViewAsProvider`, so reading it here means neither call site can forget
 * to wire it. The hook has a safe `{ viewing: false, name: null }` default outside a provider,
 * so this stays inert if this component is ever reused off the dashboard shell.
 */
export function ChatComposer({
  value,
  onChange,
  onSend,
  onStop,
  busy = false,
  placeholder = "Answer in your own words…",
  variant = "docked",
  autoFocus = false,
}: {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop?: () => void;
  busy?: boolean;
  placeholder?: string;
  /**
   * `bare` drops the card entirely — no border, no fill, no animated ring — for when a parent
   * supplies them. The empty state wraps the composer in its own card so a header strip can
   * sit inside the same border; without this there would be two rings, one sweeping inside
   * the other.
   */
  variant?: "docked" | "hero" | "bare";
  autoFocus?: boolean;
}) {
  const hero = variant === "hero";
  const bare = variant === "bare";
  const { viewing, name } = useViewAs();

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, Shift+Enter newlines — the convention every chat user already has.
    if (viewing) return;
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      onSend();
    }
  }

  return (
    <div
      className={cn(
        "flex items-end gap-2 p-2",
        !bare &&
          "nexus-animated-border vc-card rounded-2xl border border-border/70 bg-card/80 backdrop-blur",
        hero &&
          "shadow-[0_28px_60px_-32px_color-mix(in_oklab,var(--nexus-accent)_45%,transparent)]",
      )}
    >
      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        rows={1}
        autoFocus={autoFocus}
        disabled={(busy && !onStop) || viewing}
        placeholder={viewing ? `Read-only while viewing ${name}` : busy ? "Thinking…" : placeholder}
        className={cn(
          "max-h-44 min-h-10 resize-none border-0 bg-transparent px-2.5 py-2 shadow-none",
          "field-sizing-content focus-visible:ring-0 dark:bg-transparent",
          hero || bare ? "text-[15px]" : "text-[14.5px]",
        )}
      />

      {busy && onStop ? (
        <button
          type="button"
          onClick={onStop}
          aria-label="Stop generating"
          className="grid size-9 shrink-0 place-items-center rounded-xl border border-border/80 bg-muted/60 text-muted-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <SquareIcon className="size-3 fill-current" />
        </button>
      ) : (
        /*
         * Hand-rolled rather than <Button>: `nexus-btn-3d` carries the lit top bevel, the shadowed
         * underside and the coloured spill beneath through box-shadow, which is what makes it
         * read as a raised surface. No button variant in this codebase expresses that.
         */
        <button
          type="button"
          onClick={onSend}
          disabled={busy || viewing || value.trim().length === 0}
          aria-label="Send"
          className={cn(
            "nexus-btn-3d grid size-9 shrink-0 place-items-center rounded-xl text-white",
            "transition-opacity disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          )}
        >
          <ArrowUpIcon className="size-4" />
        </button>
      )}
    </div>
  );
}
