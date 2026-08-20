import { cn } from "@/lib/utils";
import { LogoGlyph } from "@/components/shared/logo";

/**
 * The workspace mark and wordmark, ported from Mesa-LMS's Nexus AI.
 *
 * Same composition: the product's own mark with an AI sparkle badged on the corner. The mark
 * itself stays AI CTO's compass rather than Mesa's tile, because the compass IS this product's
 * argument — everybody has the map, a CTO knows which turns to skip — and swapping it for a
 * borrowed glyph would copy the wrapper and throw away the point.
 */

/** The four-point sparkle. The shorthand the whole industry reads as AI. */
const SPARKLE =
  "M12 1 C12.7 6.9 17.1 11.3 23 12 C17.1 12.7 12.7 17.1 12 23 C11.3 17.1 6.9 12.7 1 12 C6.9 11.3 11.3 6.9 12 1 Z";

/**
 * The sparkle alone, filled with the accent gradient.
 *
 * An SVG paint server rather than a Tailwind gradient utility: this fills a path, and
 * background utilities cannot reach inside SVG geometry. Sizing comes from the caller so it can
 * be expressed in `em` and track the type it sits on.
 */
export function Sparkle({
  className,
  tone = "gradient",
}: {
  className?: string;
  /** `current` fills from currentColor — for when the sparkle sits ON the accent. */
  tone?: "gradient" | "current";
}) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={cn("block", className)}>
      {tone === "gradient" ? (
        <defs>
          <linearGradient id="workspace-sparkle-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--nexus-grad-from)" />
            <stop offset="55%" stopColor="var(--nexus-grad-via)" />
            <stop offset="100%" stopColor="var(--nexus-grad-to)" />
          </linearGradient>
        </defs>
      ) : null}
      <path
        d={SPARKLE}
        fill={tone === "gradient" ? "url(#workspace-sparkle-gradient)" : "currentColor"}
      />
    </svg>
  );
}

/**
 * The mark: compass, with the sparkle straddling the top-right corner.
 *
 * The sparkle carries a `--background` halo drawn via `paint-order: stroke`, so it stays
 * legible on the sidebar wash, on a dark canvas, or clipped inside an avatar — no per-surface
 * variant needed.
 */
export function WorkspaceMark({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="AI CTO"
      className={cn("relative inline-block shrink-0", className ?? "size-9")}
    >
      <LogoGlyph className="size-full" />
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="absolute top-[-12%] right-[-10%] size-[42%] text-primary"
      >
        <path
          d={SPARKLE}
          fill="currentColor"
          stroke="var(--background)"
          strokeWidth="3.5"
          strokeLinejoin="round"
          paintOrder="stroke"
        />
      </svg>
    </span>
  );
}

/**
 * Sidebar brand block — the mark plus a two-line lockup.
 *
 * Mirrors the landing page's own typography (the same 0.18em tracked subheading) so the
 * marketing site and the workspace feel like one product with two doors.
 */
export function WorkspaceBrand({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-3", className)}>
      <WorkspaceMark className="size-10" />
      <span className="flex flex-col leading-none">
        <span className="text-[0.625rem] font-medium tracking-[0.18em] text-muted-foreground uppercase">
          your
        </span>
        <span className="mt-1.5 font-heading text-sm font-semibold tracking-tight text-foreground">
          AI CTO
        </span>
      </span>
    </span>
  );
}
