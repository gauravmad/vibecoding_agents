import { cn } from "@/lib/utils";

/**
 * The compass mark. The product's whole promise is direction — everyone
 * already has the map, a CTO knows which turns to skip — so the logo is a
 * compass needle: the leading half lit in brand, the tail left quiet.
 *
 * `animated` is opt-in rather than the default: the mark appears in places
 * that already carry their own motion (ChatMark's thinking pulse, the hero's
 * orbit rings), and stacking a second animation on the same glyph reads as a
 * glitch rather than as detail. Only the sidebar brand asks for it.
 */
export function LogoGlyph({
  className,
  animated = false,
}: {
  className?: string;
  /** Needle drifts a few degrees, as a real compass hunts around north. */
  animated?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("size-7", className)}
    >
      {/* bezel */}
      <circle
        cx="16"
        cy="16"
        r="13.2"
        stroke="currentColor"
        strokeOpacity="0.24"
        strokeWidth="1.7"
      />
      {/* cardinal ticks */}
      <path
        d="M16 1.4v3.1M16 27.5v3.1M1.4 16h3.1M27.5 16h3.1"
        stroke="currentColor"
        strokeOpacity="0.4"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      {/*
        Both halves rotate as one group — the needle is a single rigid piece,
        and animating the halves separately would tear it apart mid-sweep.
      */}
      <g className={animated ? "lg-needle" : undefined}>
        {/* needle — leading half */}
        <path
          d="M23.6 8.4 L18.6 18.6 L16 16 L13.4 13.4 Z"
          fill="var(--brand)"
        />
        {/* needle — trailing half */}
        <path
          d="M8.4 23.6 L18.6 18.6 L16 16 L13.4 13.4 Z"
          fill="currentColor"
          fillOpacity="0.38"
        />
      </g>
      {/* hub — outside the group, so the needle turns about it rather than with it */}
      <circle cx="16" cy="16" r="1.35" fill="var(--brand)" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoGlyph />
      <span className="font-heading text-[15px] font-semibold tracking-tight">
        <span className="text-muted-foreground font-normal">your </span>
        AI CTO
      </span>
    </span>
  );
}
