import { cn } from "@/lib/utils";

/**
 * One numbered step, on a spine.
 *
 * The connecting line is what the old guide was missing. Seven equally-weighted sections
 * stacked down a page do not read as a sequence — they read as seven things, all of which
 * might apply. A reader who cannot see the order cannot see how much is left, and "how much
 * is left" is the question someone setting up a machine for the first time is actually
 * asking.
 *
 * Drawn as a border on the marker column rather than a pseudo-element, so it stretches with
 * the content and stops on its own at the last step — no `:last-child` rule to keep in sync.
 */
export function Step({
  n,
  title,
  last = false,
  children,
}: {
  n: number;
  title: string;
  last?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="flex gap-4">
      <div className="flex shrink-0 flex-col items-center">
        <span
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-full font-mono text-[11px] font-semibold",
            "border border-primary/35 bg-[color-mix(in_oklab,var(--nexus-accent)_14%,transparent)] text-primary",
            "shadow-[inset_0_1px_0_0_oklch(1_0_0/0.10)]",
          )}
        >
          {n}
        </span>
        {!last && <span aria-hidden className="mt-2 w-px flex-1 bg-border" />}
      </div>

      <div className={cn("flex min-w-0 flex-1 flex-col gap-3", last ? "pb-0" : "pb-9")}>
        <h3 className="font-heading text-[15px] font-semibold tracking-tight">{title}</h3>
        {children}
      </div>
    </section>
  );
}

/** The heading that opens a tab. Same shape on all three, so they feel like one document. */
export function TabIntro({
  eyebrow,
  title,
  children,
  aside,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-border pb-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-[10px] tracking-[0.22em] text-primary uppercase">
            {eyebrow}
          </p>
          <h2 className="mt-2 font-heading text-xl font-semibold tracking-tight">{title}</h2>
        </div>
        {aside}
      </div>
      <p className="max-w-prose text-[13.5px] leading-relaxed text-muted-foreground">
        {children}
      </p>
    </div>
  );
}
