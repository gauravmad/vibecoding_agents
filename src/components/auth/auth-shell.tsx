import Link from "next/link";

import { LogoGlyph, Wordmark } from "@/components/shared/logo";

/**
 * The frame the register and profile-completion pages sit in.
 *
 * `vc` is the landing page's dark scope — these pages are the seam between the marketing site
 * and the dashboard, and reaching them should not feel like landing in a different product.
 */
export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow: string;
  title: React.ReactNode;
  description: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="vc relative flex min-h-svh flex-1 flex-col overflow-x-clip">
      <div className="vc-aurora" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="vc-veil" aria-hidden="true" />

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center px-5 py-6 md:px-8">
        <Link href="/" className="transition-opacity hover:opacity-80">
          <Wordmark />
        </Link>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-5 pb-16 md:px-8">
        <div className="rounded-2xl border border-border bg-card/70 p-6 backdrop-blur-xl sm:p-8">
          <span className="inline-flex size-11 items-center justify-center rounded-2xl border border-border bg-background/60">
            <LogoGlyph className="size-6" />
          </span>

          <p className="mt-5 font-mono text-[11px] font-medium tracking-[0.28em] text-brand">
            {eyebrow}
          </p>
          <h1 className="mt-2 font-heading text-[1.75rem] leading-tight font-semibold tracking-tight">
            {title}
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
            {description}
          </p>

          <div className="mt-7">{children}</div>
        </div>

        {footer ? (
          <p className="mt-5 text-center text-[13px] text-muted-foreground">{footer}</p>
        ) : null}
      </main>
    </div>
  );
}
