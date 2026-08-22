"use client";

import { cn } from "@/lib/utils";
import { LogoGlyph } from "@/components/shared/logo";

/**
 * The advisor's presence: the compass mark, doing the work a spinner would.
 *
 * There are no spinners in this workspace. A spinner says "waiting"; the mark hunting for a
 * bearing says "something is on its way" — and using the product's own logo for the wait means
 * the wait is still the product rather than a gap in it.
 *
 * The compass is the whole argument of this product in one shape: everybody has the map, a CTO
 * knows which turns to skip. Reaching for a generic loading glyph here would throw that away at
 * the exact moment the user is looking hardest at the screen.
 */

/** The mark as an avatar beside a reply. Still, unless the reply is still arriving. */
export function ChatMark({
  thinking = false,
  className,
}: {
  thinking?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative grid size-8 shrink-0 place-items-center rounded-full",
        "border border-primary/25 bg-[color-mix(in_oklab,var(--nexus-accent)_10%,var(--card))]",
        // `lg-hunting` is what re-points the needle's animation from the sidebar's idle drift
        // to the search. The glyph itself is identical in both places.
        thinking && "lg-hunting border-primary/45",
        className,
      )}
    >
      {thinking && (
        <>
          {/* Two rings, offset by half a period, so the pulse reads as continuous rather than
              as a repeating blink. Both are decorative and hidden from assistive tech. */}
          <span aria-hidden className="tk-ring absolute inset-0 rounded-full border border-primary/40" />
          <span
            aria-hidden
            className="tk-ring absolute inset-0 rounded-full border border-primary/25 [animation-delay:1.2s]"
          />
        </>
      )}
      {/*
        The needle carries the motion now, so the opacity pulse that used to stand in for it is
        gone: a glyph that fades while its own needle sweeps reads as a rendering fault rather
        than as two deliberate effects.
      */}
      <LogoGlyph className="relative size-4.5" animated={thinking} />
    </span>
  );
}

/**
 * The large mark, for the empty state.
 *
 * The glow is a `drop-shadow` on the mark itself rather than a blurred box behind it, so it
 * follows the compass silhouette instead of haloing a square.
 */
export function ChatMarkHero({ className }: { className?: string }) {
  return (
    <div className={cn("relative grid size-24 place-items-center", className)}>
      <span
        aria-hidden
        className="absolute size-24 rounded-full border border-primary/20"
        style={{ animation: "vc-float 6s ease-in-out infinite" }}
      />
      <span
        aria-hidden
        className="absolute size-16 rounded-full border border-primary/30"
        style={{ animation: "vc-float 6s ease-in-out infinite reverse" }}
      />
      {/* The glow lives on a wrapper because LogoGlyph takes only a className — and a
          drop-shadow on the SVG follows the compass silhouette, where a blurred box behind it
          would halo a square. */}
      <span
        className="relative block size-11"
        style={{
          filter:
            "drop-shadow(0 0 0.7rem color-mix(in oklab, var(--nexus-accent-bright) 60%, transparent)) drop-shadow(0 0 2rem color-mix(in oklab, var(--nexus-accent) 35%, transparent))",
        }}
      >
        <LogoGlyph className="size-full" animated />
      </span>
    </div>
  );
}
