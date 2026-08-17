import { cn } from "@/lib/utils";

export function LogoGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("size-7", className)}
    >
      <path
        d="M16 3 29 10.5 16 18 3 10.5 16 3Z"
        fill="var(--brand)"
        stroke="var(--brand)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M29 16 16 23.5 3 16"
        stroke="currentColor"
        strokeOpacity="0.75"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M29 21.5 16 29 3 21.5"
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoGlyph />
      <span className="font-heading text-[15px] font-semibold tracking-tight">
        vibecoding
        <span className="text-muted-foreground font-normal">/playbook</span>
      </span>
    </span>
  );
}
