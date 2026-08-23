import { ArrowRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { PlaybookCta } from "@/components/auth/playbook-cta";
import { HeroFx } from "@/components/landing/hero-fx";
import { Reveal } from "@/components/landing/reveal";
import { SiteNav } from "@/components/landing/site-nav";
import { TierConfigurator } from "@/components/landing/tier-configurator";
import { VeilBackdrop } from "@/components/landing/veil-backdrop";
import { LogoGlyph, Wordmark } from "@/components/shared/logo";

/*
 * The landing page.
 *
 * Four sections. The previous version had nine, and the count was itself the problem: a page
 * that explains itself nine times is a page that does not trust its own first sentence.
 *
 * The composition is deliberately the same as the workspace home — one shader field centred
 * behind the type, a single column, everything else negative space. A founder who signs in
 * should not feel they have arrived somewhere else; the marketing page and the product are
 * the same object seen from two sides.
 *
 * Cut from the previous version and still on disk under components/landing/: StackHologram,
 * SystemFlow, Terminal, Comparison, StatCounter, ScrollStory, Faq. Each was good work. None
 * of them survived the question "does the page fail without this?".
 */

/*
 * Two arrays because the accent half is gradient-filled and the entrance staggers per word —
 * one span around the whole clause would land as a single block.
 */
const HEADLINE_WORDS = ["AI", "builds", "anything", "you", "ask", "for."];
const HEADLINE_ACCENT = ["Knowing", "what", "to", "ask", "is", "the", "job."];

const BTN3D =
  "vc-btn3d inline-flex h-12 items-center justify-center gap-2 rounded-full px-7 text-[15px] font-semibold [&_svg]:size-4";
const BTN3D_DARK =
  "vc-btn3d-dark inline-flex h-12 items-center justify-center gap-2 rounded-full px-7 text-[15px] font-medium [&_svg]:size-4";

/*
 * One rhythm, applied everywhere.
 *
 * The old page set padding per section and the values had drifted apart — py-24, py-28,
 * py-32, pb-24 — which is what makes a long page feel assembled rather than composed. On a
 * page this short the spacing IS the design, so it gets a constant.
 */
const SECTION = "relative mx-auto w-full max-w-5xl px-6 py-28 md:px-8 md:py-40";

const HEADING =
  "mt-5 font-heading text-[clamp(1.85rem,4.4vw,2.9rem)] leading-[1.1] font-semibold tracking-[-0.025em] text-balance";

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-mono text-[10.5px] font-medium tracking-[0.3em] text-brand uppercase">
      {children}
    </p>
  );
}

export default function Home() {
  return (
    <div className="vc relative flex-1 overflow-x-clip">
      {/* One atmosphere layer, not three. The aurora blobs that used to sit here fought the
          shader for the same pixels, and the composite came out muddy. */}
      <div className="vc-veil" aria-hidden="true" />

      <SiteNav />

      {/* ═══════════════ HERO ═══════════════ */}
      <section
        id="hero"
        className="vc-noise relative grid min-h-[92svh] place-items-center overflow-hidden"
      >
        <HeroFx />
        <VeilBackdrop />
        <div className="vc-grid-bg absolute inset-0 mask-[radial-gradient(ellipse_60%_55%_at_50%_45%,#000_20%,transparent_100%)]" />

        <div
          id="hero-copy"
          className="relative mx-auto flex w-full max-w-3xl flex-col items-center px-6 pt-28 pb-20 text-center md:pt-32"
        >
          <div
            className="vc-hero-in inline-flex items-center gap-2.5 rounded-full border border-border bg-card/50 px-4 py-1.5 backdrop-blur"
            style={{ "--vc-delay": "0ms" } as React.CSSProperties}
          >
            <span className="size-1.5 rounded-full bg-brand" />
            <span className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground">
              YOUR AI CTO
            </span>
          </div>

          <h1 className="mt-8 font-heading text-[clamp(2.6rem,7.2vw,4.75rem)] leading-[1.02] font-semibold tracking-[-0.03em] text-balance perspective-[900px]">
            {HEADLINE_WORDS.map((word, i) => (
              <span
                key={`${word}-${i}`}
                className="hero-word inline-block origin-bottom"
              >
                {word}&nbsp;
              </span>
            ))}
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
            className="vc-hero-in mt-7 max-w-lg text-[15px] leading-relaxed text-muted-foreground md:text-[17px]"
            style={{ "--vc-delay": "200ms" } as React.CSSProperties}
          >
            It settles how big the thing needs to be, cuts the scope, and hands
            you a plan in plain English — before a line is written.
          </p>

          <div
            className="vc-hero-in mt-10 flex flex-wrap items-center justify-center gap-3"
            style={{ "--vc-delay": "300ms" } as React.CSSProperties}
          >
            <a href="#tiers" className={cn(BTN3D, "vc-grad-ring")}>
              Choose your size
            </a>
            <PlaybookCta className={cn(BTN3D_DARK, "cursor-pointer")}>
              Open the playbook
              <ArrowRightIcon />
            </PlaybookCta>
          </div>
        </div>
      </section>

      {/* ═══════════════ THE GAP ═══════════════ */}
      <section id="gap" className="relative scroll-mt-24 border-t border-border">
        <div className={SECTION}>
          <Reveal className="mx-auto max-w-3xl text-center">
            <Eyebrow>The gap</Eyebrow>
            <h2 className={HEADING}>
              A general model knows everything and holds no position.{" "}
              <span className="vc-grad-text">This one holds a position.</span>
            </h2>
          </Reveal>

          {/*
            A bento, not a pair of matching boxes.

            Two equal panels said the two things carry equal weight, which is the opposite of
            the argument: one of them is what you already have and the other is the product.
            So the grid is 0.85/1.15, the right panel gets the gradient ring, a corner glow and
            the elevation, and the left one is recessed to card/40. The reading order does the
            arguing before a word is read.

            The claim then spans the full width underneath, which is what makes this a bento
            rather than three cards in a row — the wide cell resolves the two above it.
          */}
          <div className="mx-auto mt-16 grid max-w-4xl gap-4 lg:grid-cols-[0.85fr_1.15fr]">
            <Reveal delay={100}>
              <div className="relative h-full overflow-hidden rounded-3xl border border-border bg-card/40 p-8 md:p-9">
                <span className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase">
                  What you already have
                </span>
                <p className="mt-5 font-heading text-lg leading-snug font-medium tracking-tight md:text-xl">
                  A builder that never says no
                </p>
                <p className="mt-3 text-[13.5px] leading-relaxed text-muted-foreground">
                  It writes anything you describe, in seconds, for almost
                  nothing.
                </p>
              </div>
            </Reveal>

            <Reveal delay={180}>
              <div className="vc-ring relative h-full overflow-hidden rounded-3xl bg-[color-mix(in_oklch,var(--brand)_9%,var(--card))] p-8 md:p-9">
                {/* Corner glow. Sits under the text and inside the card's overflow-hidden, so
                    it reads as light coming from the panel rather than a pasted-on blob. */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--brand)_38%,transparent),transparent_70%)] blur-2xl"
                />
                <span className="relative font-mono text-[10px] tracking-[0.22em] text-brand uppercase">
                  What nobody hands you
                </span>
                <p className="relative mt-5 font-heading text-xl leading-snug font-semibold tracking-tight md:text-2xl">
                  Someone who decides what{" "}
                  <span className="vc-grad-text">not</span> to build
                </p>
                <p className="relative mt-3 max-w-md text-[13.5px] leading-relaxed text-muted-foreground">
                  What comes first, how solid it needs to be, and what is
                  quietly about to break.
                </p>
              </div>
            </Reveal>

            <Reveal delay={260} className="lg:col-span-2">
              <div className="relative flex flex-col gap-5 overflow-hidden rounded-3xl border border-border bg-card/40 p-8 md:flex-row md:items-center md:gap-10 md:p-9">
                <p className="shrink-0 font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase md:w-52">
                  Where that comes from
                </p>
                {/* Hairline rule, vertical on wide screens. Cheaper than a divider element and
                    it collapses to nothing on mobile, where the stacked order already reads. */}
                <span
                  aria-hidden
                  className="hidden w-px self-stretch bg-border md:block"
                />
                <p className="text-[14.5px] leading-relaxed text-muted-foreground">
                  One operator&apos;s judgment rather than the internet&apos;s
                  consensus — and you don&apos;t have to take that on faith.{" "}
                  <span className="text-foreground">
                    The tier tree below is that judgment, written down.
                  </span>
                </p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══════════════ TIERS ═══════════════ */}
      <section id="tiers" className="relative scroll-mt-24 border-t border-border">
        <div className={cn(SECTION, "max-w-6xl")}>
          <Reveal className="mx-auto max-w-xl text-center">
            <Eyebrow>What it decides</Eyebrow>
            <h2 className={HEADING}>
              First, how big this actually needs to be.
            </h2>
            <p className="mt-5 text-[15px] leading-relaxed text-muted-foreground">
              Not how many people will use it — how many{" "}
              <span className="font-medium text-foreground">
                different kinds
              </span>{" "}
              of people, and whether money changes hands.
            </p>
          </Reveal>
          <Reveal delay={120} className="mt-14">
            <TierConfigurator />
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ THE LOOP + CTA ═══════════════ */}
      <section
        id="how"
        className="relative scroll-mt-24 overflow-hidden border-t border-border"
      >
        <div className="absolute inset-x-0 bottom-0 h-105 bg-[radial-gradient(ellipse_55%_65%_at_50%_112%,color-mix(in_oklch,var(--brand)_15%,transparent),transparent_70%)]" />

        <div className={SECTION}>
          <Reveal className="mx-auto max-w-xl text-center">
            <Eyebrow>How you use it</Eyebrow>
            <h2 className={HEADING}>
              Three things from you. That is the whole job.
            </h2>
          </Reveal>

          {/*
            A spine, not a stack of rules.

            These are not three features, they are an order of operations, and stacked
            hairlines said "list" where the content means "sequence". A single line running
            through three nodes says it without a word — and it is the one place on the page
            where a decorative element is carrying actual meaning.

            The line fades out after the last node rather than stopping dead: the sequence ends
            with the thing going live, so it should read as continuing, not terminating.
          */}
          <ol className="relative mx-auto mt-16 max-w-2xl pl-1">
            <span
              aria-hidden
              /* via-80% pins the fade to AFTER the third node. Without the explicit stop the
                 ramp is spread evenly over the whole line, so it had already reached
                 transparent above node 3 and the sequence looked like it stopped at two. */
              className="absolute top-3 bottom-0 left-[9px] w-px bg-linear-to-b from-brand/60 via-border via-80% to-transparent"
            />
            {[
              [
                "01",
                "Say what you want",
                "Six questions, twenty minutes, ordinary English.",
              ],
              [
                "02",
                "Say how big",
                "A few yes/no answers settle scope, cost and build order.",
              ],
              [
                "03",
                "Add the parts, one at a time",
                "Read the plan, check it in your browser, ship it live.",
              ],
            ].map(([num, title, body], i) => (
              /*
                The spacing lives on the Reveal, not the <li>.

                `last:pb-0` on the li matched ALL THREE of them: each li is the only child of
                its own Reveal wrapper, so every one of them is also a last-child. The Reveals
                are the real siblings in the <ol>, so not-last: only resolves correctly here.
              */
              <Reveal key={num} delay={i * 110} className="not-last:pb-12">
                <li className="relative flex gap-6 md:gap-8">
                  {/* bg-background, not transparent: the node has to occlude the spine passing
                      behind it, otherwise the line shows through the middle of the dot. */}
                  <span
                    aria-hidden
                    className="relative z-10 mt-1 size-[19px] shrink-0 rounded-full border-2 border-brand/70 bg-background"
                  />
                  <div className="flex-1 pt-px">
                    <span className="font-mono text-[10px] tracking-[0.24em] text-brand">
                      {num}
                    </span>
                    <h3 className="mt-2 font-heading text-lg font-medium tracking-tight md:text-xl">
                      {title}
                    </h3>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
                      {body}
                    </p>
                  </div>
                </li>
              </Reveal>
            ))}
          </ol>

          {/* The end card. The page closed on a loose paragraph and a button floating in the
              bottom glow, which read as the page running out rather than arriving. */}
          <Reveal delay={200}>
            <div className="vc-ring relative mx-auto mt-16 max-w-2xl overflow-hidden rounded-3xl bg-[color-mix(in_oklch,var(--brand)_8%,var(--card))] px-8 py-12 text-center md:px-12">
              <span
                aria-hidden
                className="pointer-events-none absolute -top-28 left-1/2 size-72 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--brand)_30%,transparent),transparent_70%)] blur-2xl"
              />
              <LogoGlyph className="relative mx-auto size-9" />
              <p className="relative mx-auto mt-7 max-w-md font-heading text-xl leading-snug font-medium text-balance md:text-2xl">
                A plan you can read beats four hundred lines of code you
                can&apos;t.
              </p>
              <div className="relative mt-9 flex justify-center">
                <PlaybookCta className={cn(BTN3D, "vc-grad-ring cursor-pointer")}>
                  Open the playbook
                  <ArrowRightIcon />
                </PlaybookCta>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ FOOTER ═══════════════ */}
      <footer className="relative border-t border-border">
        <div className="mx-auto flex w-full max-w-5xl flex-col items-start justify-between gap-6 px-6 py-10 md:flex-row md:items-center md:px-8">
          <Wordmark />
          <div className="flex flex-wrap gap-x-7 gap-y-2 font-mono text-[10.5px] tracking-[0.16em] text-muted-foreground uppercase">
            <a href="#gap" className="transition-colors hover:text-foreground">
              The gap
            </a>
            <a href="#tiers" className="transition-colors hover:text-foreground">
              Tiers
            </a>
            <a href="#how" className="transition-colors hover:text-foreground">
              How it works
            </a>
            <PlaybookCta className="cursor-pointer uppercase transition-colors hover:text-brand">
              Playbook ↗
            </PlaybookCta>
          </div>
        </div>
        <div className="border-t border-border">
          <p className="mx-auto w-full max-w-5xl px-6 py-5 font-mono text-[10px] tracking-[0.18em] text-muted-foreground/60 md:px-8">
            © 2026 YOUR AI CTO — SHIP HONEST SOFTWARE.
          </p>
        </div>
      </footer>
    </div>
  );
}
