"use client";

import { cn } from "@/lib/utils";
import { Sparkle } from "@/components/chat/workspace-brand";

/**
 * The loading state, and the reason there is no spinner anywhere in this workspace.
 *
 * A spinner says "waiting"; the mark breathing with rings pushing outward says "something is on
 * its way" — and using the product's own sparkle for the wait means the wait is still the
 * product rather than a gap in it.
 *
 * Markup only, carrying `data-launch` hooks. The caller animates it, because on the dashboard
 * it has to arrive exactly as the hero clears out of the way; two independent timelines racing
 * each other would show both at once.
 */
export function WorkspaceLoaderMark({ className }: { className?: string }) {
  return (
    <div className={cn("relative grid size-28 place-items-center", className)}>
      <span
        aria-hidden
        data-launch="ring-a"
        className="absolute size-28 rounded-full border border-primary/50 opacity-0"
      />
      <span
        aria-hidden
        data-launch="ring-b"
        className="absolute size-28 rounded-full border border-primary/40 opacity-0"
      />
      <span
        aria-hidden
        data-launch="mark"
        className="relative block size-14 opacity-0"
        style={{
          filter:
            "drop-shadow(0 0 0.75rem color-mix(in oklab, var(--nexus-accent-bright) 80%, transparent)) drop-shadow(0 0 2rem color-mix(in oklab, var(--nexus-accent) 50%, transparent))",
        }}
      >
        <Sparkle className="size-full" />
      </span>
    </div>
  );
}
