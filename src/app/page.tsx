import type { Metadata } from "next";

import { auth } from "@/auth";
import { cn } from "@/lib/utils";
import { AuthCta } from "@/components/auth/auth-cta";
import { Finale } from "@/components/landing/finale";
import { HeroField } from "@/components/landing/hero-field";
import { HeroFx } from "@/components/landing/hero-fx";
import { KitExplorer } from "@/components/landing/kit-explorer";
import { SiteNav } from "@/components/landing/site-nav";
import { StackLoop } from "@/components/landing/stack-loop";
import { Story } from "@/components/landing/story/story";
import { VeilBackdrop } from "@/components/landing/veil-backdrop";
import { WorkflowCanvas } from "@/components/landing/workflow-canvas";
import ShinyText from "@/components/react-bits/shiny-text";
import { Wordmark } from "@/components/shared/logo";

export const metadata: Metadata = {
  title: { absolute: "Your AI CTO: a production-ready foundation for what you vibe-code" },
  description:
    "AI CTO plans what to build first, then installs a production-ready Next.js + Supabase project with the rules, guides and launch checks your coding agent follows.",
};

/*
 * The landing page: a scroll story, not a brochure.
 *
 * After the hero, the page is three scenes the reader plays with their thumb — nothing to click:
 *
 *   the story    one idea carried from a sentence, through the advisor's reasoning and the plan,
 *                to `npx mesa-ai-cto` and a coding agent building inside the kit's rules;
 *   the kit      what lands in the folder, opened in an editor one real file at a time;
 *   the workflow the same six mistakes run through a workflow twice — straight to your users,
 *                then through the kit's four gates — on an n8n-style node canvas.
 *
 * Each pins on wide screens and falls back to a stacked, self-playing layout on phones and for
 * reduced motion. Everything shown as output is the product's real output — see the header of
 * lib/guide/landing-story.ts before changing any of it.
 */

const HEADLINE_WORDS = ["Your", "AI", "writes", "the", "code."];
const HEADLINE_ACCENT = ["Now", "it", "has", "a", "CTO."];

// px-6 on phones so the two hero buttons still fit one row at 375px.
const BTN3D =
  "vc-btn3d inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold sm:px-7 [&_svg]:size-4";
const BTN3D_DARK =
  "vc-btn3d-dark inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-6 text-[15px] font-medium sm:px-7 [&_svg]:size-4";

export default async function Home() {
  const session = await auth();
  const signedIn = Boolean(session?.user);

  return (
    <div className="vc relative flex-1 overflow-x-clip">
      <div className="vc-veil" aria-hidden="true" />

      <SiteNav signedIn={signedIn} />

      {/* ═══════════════ HERO ═══════════════ */}
      <section
        id="hero"
        className="vc-noise relative grid min-h-[88svh] place-items-center overflow-hidden"
      >
        <HeroFx />
        <VeilBackdrop />
        <div className="vc-grid-bg absolute inset-0 mask-[radial-gradient(ellipse_60%_55%_at_50%_45%,#000_20%,transparent_100%)]" />
        <HeroField />

        <div
          id="hero-copy"
          className="relative mx-auto flex w-full max-w-5xl flex-col items-center px-5 pt-24 pb-14 text-center md:pt-32 md:pb-16"
        >
          <div
            className="vc-hero-in inline-flex items-center gap-2.5 rounded-full border border-border bg-card/50 px-4 py-1.5 backdrop-blur"
            style={{ "--vc-delay": "0ms" } as React.CSSProperties}
          >
            <span className="size-1.5 rounded-full bg-brand" />
            <ShinyText
              text="Tier 1 kits are live: Next.js + Supabase"
              speed={3}
              delay={1.5}
              color="var(--muted-foreground)"
              shineColor="var(--foreground)"
              className="text-[12.5px] font-medium"
            />
          </div>

          <h1 className="mt-8 font-heading text-[clamp(2.1rem,9.8vw,2.5rem)] sm:text-[clamp(2.5rem,7vw,4.6rem)] leading-[1.03] font-semibold tracking-[-0.03em] text-balance perspective-[900px]">
            {HEADLINE_WORDS.map((word, i) => (
              <span key={`${word}-${i}`} className="hero-word inline-block origin-bottom">
                {word}&nbsp;
              </span>
            ))}
            {/* Always a break: on a phone the first sentence wraps on its own, and without this the
                second starts at the end of that line ("…the code. Now / it has a CTO."). */}
            <br />
            {HEADLINE_ACCENT.map((word, i) => (
              <span
                key={`accent-${word}-${i}`}
                className="hero-word vc-grad-text inline-block origin-bottom"
              >
                {word}&nbsp;
              </span>
            ))}
          </h1>

          <p
            className="vc-hero-in mt-7 max-w-xl text-[15px] leading-relaxed text-muted-foreground md:text-[17px]"
            style={{ "--vc-delay": "200ms" } as React.CSSProperties}
          >
            AI CTO decides what to build first, then sets up a production-ready project with the
            structure, rules and launch checks already in place. The agent you already use
            builds on that, not on an empty folder.
          </p>

          <div
            className="vc-hero-in mt-10 flex flex-wrap items-center justify-center gap-3"
            style={{ "--vc-delay": "300ms" } as React.CSSProperties}
          >
            <AuthCta signedIn={signedIn} className={cn(BTN3D, "vc-grad-ring")}>
              {signedIn ? "Go to dashboard" : "Get started"}
            </AuthCta>
            <a href="#how" className={BTN3D_DARK}>
              See how it works
            </a>
          </div>

          <p
            className="vc-hero-in mt-6 text-[13px] text-muted-foreground"
            style={{ "--vc-delay": "400ms" } as React.CSSProperties}
          >
            Works with Claude Code, Cursor and Codex CLI.
          </p>
        </div>
      </section>

      {/* ═══════════════ STACK ═══════════════ */}
      <section aria-label="The stack" className="relative border-y border-border bg-background/60">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 py-6 md:flex-row md:items-center md:gap-10 md:px-8">
          <p className="shrink-0 text-[13px] text-muted-foreground md:w-52">
            Every Tier 1 project starts on
          </p>
          <div className="min-w-0 flex-1">
            <StackLoop />
          </div>
        </div>
      </section>

      {/* ═══════════════ THE STORY ═══════════════ */}
      <div id="how" className="scroll-mt-0">
        <Story />
      </div>

      {/* ═══════════════ THE KIT ═══════════════ */}
      <KitExplorer />

      {/* ═══════════════ SAME AI, DIFFERENT FOUNDATION ═══════════════ */}
      <WorkflowCanvas />

      {/* ═══════════════ CLOSE ═══════════════ */}
      <Finale signedIn={signedIn} buttonClassName={cn(BTN3D, "vc-grad-ring")} />

      {/* ═══════════════ FOOTER ═══════════════ */}
      <footer className="relative border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-6 px-5 py-10 md:flex-row md:items-center md:px-8">
          <Wordmark />
          <div className="flex flex-wrap gap-x-7 gap-y-2 text-[13px] text-muted-foreground">
            <a href="#how" className="transition-colors hover:text-foreground">
              How it works
            </a>
            <a href="#kit" className="transition-colors hover:text-foreground">
              What you get
            </a>
            <a href="#compare" className="transition-colors hover:text-foreground">
              Compared
            </a>
            <AuthCta signedIn={signedIn} className="cursor-pointer transition-colors hover:text-brand">
              {signedIn ? "Dashboard" : "Sign in"}
            </AuthCta>
          </div>
        </div>
        <div className="border-t border-border">
          <p className="mx-auto w-full max-w-6xl px-5 py-5 text-[12px] text-muted-foreground/60 md:px-8">
            © 2026 Your AI CTO
          </p>
        </div>
      </footer>
    </div>
  );
}
