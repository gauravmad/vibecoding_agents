import { cn } from "@/lib/utils";

/**
 * The compass mark. The product's whole promise is direction — everyone
 * already has the map, a CTO knows which turns to skip — so the logo is a
 * compass needle: the leading half lit in brand, the tail left quiet.
 */
export function LogoGlyph({ className }: { className?: string }) {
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
      {/* hub */}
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
