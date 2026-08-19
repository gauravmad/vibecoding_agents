import Link from "next/link";
import {
  ArrowRightIcon,
  CheckIcon,
  XIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { MARQUEE_ITEMS } from "@/lib/guide/marquee";
import { AFTERNOON, GAP_STATS, IN_THE_BOX } from "@/lib/guide/landing";
import { PlaybookCta } from "@/components/auth/playbook-cta";
import { Comparison } from "@/components/landing/comparison";
import { Faq } from "@/components/landing/faq";
import { HeroFx } from "@/components/landing/hero-fx";
import { LogoGlyph, Wordmark } from "@/components/shared/logo";
import { Reveal } from "@/components/landing/reveal";
import { ScrollStory } from "@/components/landing/scroll-story";
import { SiteNav } from "@/components/landing/site-nav";
import { StackHologram } from "@/components/landing/stack-hologram";
import { StatCounter } from "@/components/landing/stat-counter";
import { SystemFlow } from "@/components/landing/system-flow";
import { Terminal } from "@/components/landing/terminal";
import { TierConfigurator } from "@/components/landing/tier-configurator";

const HEADLINE_WORDS = ["Anyone", "can", "vibe", "code.", "Almost", "nobody"];

const BTN3D =
  "vc-btn3d inline-flex h-11 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold [&_svg]:size-4";
const BTN3D_DARK =
  "vc-btn3d-dark inline-flex h-11 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-medium [&_svg]:size-4";

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-mono text-[11px] font-medium tracking-[0.28em] text-brand">
      {children}
    </p>
  );
}

export default function Home() {
  return (
    <div className="vc relative flex-1 overflow-x-clip">
      {/* atmosphere: drifting aurora under a dark veil, behind every section */}
      <div className="vc-aurora" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="vc-veil" aria-hidden="true" />

      <SiteNav />
      <ScrollStory />

      {/* ================= HERO ================= */}
      <section id="hero" className="vc-noise relative">
        <HeroFx />
        <div className="vc-grid-bg absolute inset-0 mask-[radial-gradient(ellipse_75%_65%_at_50%_35%,#000_35%,transparent_100%)]" />
        <div className="absolute inset-x-0 top-0 h-140 bg-[radial-gradient(ellipse_55%_45%_at_70%_20%,color-mix(in_oklch,var(--brand)_9%,transparent),transparent_70%)]" />

        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-10 px-5 pt-32 pb-16 md:grid-cols-[1.05fr_0.95fr] md:px-8 md:pt-40 md:pb-20">
          <div id="hero-copy">
            <div
              className="vc-hero-in inline-flex items-center gap-3 rounded-full border border-border bg-card/60 py-1.5 pr-4 pl-2 backdrop-blur"
              style={{ "--vc-delay": "0ms" } as React.CSSProperties}
            >
              <span className="rounded-full bg-brand px-2 py-0.5 font-mono text-[9px] font-semibold tracking-[0.14em] text-primary-foreground">
                v1
              </span>
              <span className="font-mono text-[10.5px] tracking-[0.18em] text-muted-foreground">
                THE AI CTO — A FOUNDER&apos;S BUILD PLAYBOOK
              </span>
            </div>

            <h1 className="mt-6 font-heading text-[clamp(2.5rem,6.2vw,4.3rem)] leading-[1.05] font-semibold tracking-tight text-balance perspective-[900px]">
              {HEADLINE_WORDS.map((word, i) => (
                <span
                  key={`${word}-${i}`}
                  className="hero-word inline-block origin-bottom opacity-0"
                >
                  {word}&nbsp;
                </span>
              ))}
              <span className="hero-word vc-grad-text inline-block origin-bottom opacity-0">
                ships.
              </span>
            </h1>

            <p
              className="vc-hero-in mt-6 max-w-xl text-[15px] leading-relaxed text-muted-foreground md:text-lg"
              style={{ "--vc-delay": "180ms" } as React.CSSProperties}
            >
              A system that turns &ldquo;I have an idea&rdquo; into a real,
              working product in an afternoon — without hiring a developer,
              and without reading a single line of code.
            </p>

            <div
              className="vc-hero-in mt-8 flex flex-wrap items-center gap-3.5"
              style={{ "--vc-delay": "270ms" } as React.CSSProperties}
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

          <div
            id="hero-scene"
            className="vc-hero-in relative"
            style={{ "--vc-delay": "220ms" } as React.CSSProperties}
          >
            <StackHologram />
          </div>
        </div>

        {/* stack marquee */}
        <div className="relative border-y border-border bg-background py-4">
          <div className="vc-marquee mx-auto max-w-6xl">
            <div className="vc-marquee-track">
              {[0, 1].map((copy) => (
                <div key={copy} className="flex items-center gap-11" aria-hidden={copy === 1}>
                  {MARQUEE_ITEMS.map((item) => (
                    <span
                      key={`${copy}-${item}`}
                      className="flex items-center gap-11 font-mono text-[11.5px] tracking-[0.18em] whitespace-nowrap text-muted-foreground"
                    >
                      {item.toUpperCase()}
                      <span className="text-brand/60">✦</span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================= 01 THE GAP ================= */}
      <section id="idea" className="relative scroll-mt-24">
        <div className="mx-auto w-full max-w-6xl px-5 py-24 md:px-8 md:py-32">
          <Reveal className="max-w-3xl">
            <Eyebrow>01 — THE PROBLEM</Eyebrow>
            <h2 className="mt-4 font-heading text-3xl font-semibold tracking-tight text-balance md:text-[2.6rem] md:leading-[1.12]">
              The tools got extraordinary. The directions didn&apos;t.
            </h2>
            <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
              Today an AI will write any code you ask for, in seconds, for
              free. That is no longer the hard part. The hard part moved — to{" "}
              <span className="font-medium text-foreground">knowing what to ask for.</span>
            </p>
          </Reveal>

          <div className="mt-12 grid gap-4 md:grid-cols-2">
            <Reveal delay={60}>
              <div className="vc-card vc-card-brand h-full rounded-3xl border border-brand/30 bg-[color-mix(in_oklch,var(--brand)_14%,var(--card))] p-7">
                <p className="font-mono text-[9.5px] tracking-[0.22em] text-brand">
                  WHAT EVERY FOUNDER ALREADY HAS
                </p>
                <h3 className="mt-3 font-heading text-xl font-semibold tracking-tight">
                  An AI that writes perfect code
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  …for whatever you happen to describe.
                </p>
                <ul className="mt-5 space-y-2.5">
                  {[
                    "Builds a screen in four minutes",
                    "Never tired, never bills by the hour",
                    "Explains anything, as many times as you ask",
                    "Costs roughly nothing",
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2.5 text-[13.5px] text-foreground/85">
                      <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-brand" />
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>

            <Reveal delay={140}>
              <div className="vc-card h-full rounded-3xl border border-destructive/30 bg-[color-mix(in_oklch,var(--destructive)_12%,var(--card))] p-7">
                <p className="font-mono text-[9.5px] tracking-[0.22em] text-destructive">
                  WHAT NOBODY HANDS THEM
                </p>
                <h3 className="mt-3 font-heading text-xl font-semibold tracking-tight">
                  Someone who knows where to point it
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  …which is the entire job of a CTO.
                </p>
                <ul className="mt-5 space-y-2.5">
                  {[
                    "What to build first — and what to leave out",
                    "How solid it needs to be, for your size",
                    "What 'finished' means before real people use it",
                    "What is quietly about to break",
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2.5 text-[13.5px] text-foreground/85">
                      <XIcon className="mt-0.5 size-3.5 shrink-0 text-destructive/80" />
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {GAP_STATS.map((stat, i) => (
              <Reveal key={stat.n} delay={i * 80}>
                <div
                  className={cn(
                    "h-full rounded-2xl border p-5",
                    "bad" in stat && stat.bad
                      ? "border-destructive/30 bg-[color-mix(in_oklch,var(--destructive)_12%,var(--card))]"
                      : "border-border bg-card"
                  )}
                >
                  <p
                    className={cn(
                      "font-heading text-3xl font-semibold tracking-tight",
                      "bad" in stat && stat.bad ? "text-destructive" : "text-brand"
                    )}
                  >
                    <StatCounter value={stat.n} />
                  </p>
                  <p className="mt-1.5 text-[12.5px] leading-snug text-muted-foreground">
                    {stat.label}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal delay={120}>
            <p className="mt-10 border-l-2 border-brand pl-5 font-heading text-lg leading-snug font-medium text-balance md:text-xl">
              AI removed the cost of writing software. It did not remove the
              cost of building the wrong thing.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ================= 02 THE COMPARISON ================= */}
      <section id="how" className="relative scroll-mt-24 border-y border-border bg-[oklch(0.088_0.007_262)]">
        <div className="mx-auto w-full max-w-5xl px-5 py-24 md:px-8 md:py-32">
          <Reveal className="mx-auto max-w-2xl text-center">
            <Eyebrow>02 — THE OLD WAY VS THIS</Eyebrow>
            <h2 className="mt-4 font-heading text-3xl font-semibold tracking-tight text-balance md:text-[2.6rem]">
              Same product. Two very different bills.
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              This is the honest side-by-side — the one a founder actually
              needs before deciding how to build.
            </p>
          </Reveal>
          <Reveal delay={100} className="mt-12">
            <Comparison />
          </Reveal>
        </div>
      </section>

      {/* ================= 03 TIERS ================= */}
      <section id="tiers" className="relative scroll-mt-24">
        <div className="vc-grid-bg absolute inset-0 mask-[radial-gradient(ellipse_60%_70%_at_50%_50%,#000_20%,transparent_100%)]" />
        <div className="relative mx-auto w-full max-w-6xl px-5 py-24 md:px-8 md:py-32">
          <Reveal className="mx-auto max-w-2xl text-center">
            <Eyebrow>03 — CHOOSE YOUR SIZE</Eyebrow>
            <h2 className="mt-4 font-heading text-3xl font-semibold tracking-tight text-balance md:text-[2.6rem]">
              First, decide how big this actually needs to be.
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              Not how many people will use it — how many{" "}
              <span className="font-medium text-foreground">different kinds</span>{" "}
              of people, and whether money changes hands. That one answer
              decides what gets built, what it costs, and how long it takes.
            </p>
          </Reveal>
          <Reveal delay={120} className="mt-12">
            <TierConfigurator />
          </Reveal>
        </div>
      </section>

      {/* ================= 04 HOW IT'S BUILT ================= */}
      <section id="architecture" className="relative scroll-mt-24 border-y border-border bg-[oklch(0.088_0.007_262)]">
        <div className="mx-auto w-full max-w-6xl px-5 py-24 md:px-8 md:py-32">
          <Reveal className="mx-auto max-w-2xl text-center">
            <Eyebrow>04 — UNDER THE HOOD</Eyebrow>
            <h2 className="mt-4 font-heading text-3xl font-semibold tracking-tight text-balance md:text-[2.6rem]">
              Real engineering. You never have to touch it.
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              Every tier scaffolds the same seven-part backbone — schema in
              migrations, security on before launch, webhooks verified,
              uploads signed. Your agent builds it while you answer questions.
            </p>
          </Reveal>

          <div className="mt-12">
            <SystemFlow />
          </div>
        </div>
      </section>

      {/* ================= 05 HOW IT WORKS + TERMINAL ================= */}
      <section id="build" className="relative scroll-mt-24 border-y border-border bg-[oklch(0.088_0.007_262)]">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-14 px-5 py-24 md:grid-cols-[1fr_1.05fr] md:px-8 md:py-32">
          <div>
            <Reveal>
              <Eyebrow>05 — HOW IT WORKS</Eyebrow>
              <h2 className="mt-4 font-heading text-3xl font-semibold tracking-tight text-balance md:text-[2.6rem] md:leading-[1.12]">
                Three things from you. That is the whole job.
              </h2>
            </Reveal>

            <div className="mt-10 space-y-8">
              {[
                {
                  num: "01",
                  title: "Say what you want",
                  body: "Six questions, twenty minutes, ordinary English. Who signs in, the one thing it does, whether money moves. You get a written brief.",
                },
                {
                  num: "02",
                  title: "Say how big",
                  body: "A few yes/no questions settle scope, cost and build order in thirty seconds — including what you're deliberately leaving out.",
                },
                {
                  num: "03",
                  title: "Add the parts, one at a time",
                  body: "Copy the words, read the plan, try it in your browser, clear the checklist. It goes live after every single part.",
                },
              ].map((step, i) => (
                <Reveal key={step.num} delay={i * 100}>
                  <div className="flex gap-5">
                    <span className="font-mono text-sm font-medium text-brand">
                      {step.num}
                    </span>
                    <div>
                      <h3 className="font-heading text-lg font-semibold tracking-tight">
                        {step.title}
                      </h3>
                      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">
                        {step.body}
                      </p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>

            <Reveal delay={200}>
              <p className="mt-9 border-l-2 border-brand pl-5 text-[13.5px] leading-relaxed text-muted-foreground">
                The one habit that changes everything: it shows you the plan in
                plain English first, and waits.{" "}
                <span className="text-foreground">
                  A plan you can read beats four hundred lines of code you
                  can&apos;t.
                </span>
              </p>
            </Reveal>
          </div>

          <Reveal delay={150}>
            <Terminal />
          </Reveal>
        </div>
      </section>

      {/* ================= 06 THE AFTERNOON ================= */}
      <section id="afternoon" className="relative scroll-mt-24">
        <div className="mx-auto w-full max-w-6xl px-5 py-24 md:px-8 md:py-32">
          <Reveal className="max-w-3xl">
            <Eyebrow>06 — WHAT YOU GET</Eyebrow>
            <h2 className="mt-4 font-heading text-3xl font-semibold tracking-tight text-balance md:text-[2.6rem] md:leading-[1.12]">
              The afternoon you&apos;re buying.
            </h2>
          </Reveal>

          <div className="mt-12 grid gap-5 lg:grid-cols-[0.95fr_1.05fr]">
            <Reveal delay={80}>
              <div className="vc-card vc-card-brand h-full rounded-3xl border border-brand/30 bg-[color-mix(in_oklch,var(--brand)_14%,var(--card))] p-7 md:p-8">
                <p className="font-mono text-[10px] tracking-[0.24em] text-brand">
                  ONE AFTERNOON, START TO LIVE
                </p>
                <ol className="mt-6 space-y-4">
                  {AFTERNOON.map((row) => (
                    <li
                      key={row.t}
                      className={cn(
                        "flex items-baseline gap-4 rounded-xl px-3 py-2",
                        "hit" in row && row.hit && "border border-brand/40 bg-[color-mix(in_oklch,var(--brand)_14%,var(--card))]"
                      )}
                    >
                      <span
                        className={cn(
                          "w-10 shrink-0 font-mono text-[12px] font-semibold",
                          "hit" in row && row.hit ? "text-brand" : "text-foreground/70"
                        )}
                      >
                        {row.t}
                      </span>
                      <span
                        className={cn(
                          "text-[13.5px] leading-snug",
                          "hit" in row && row.hit
                            ? "font-medium text-foreground"
                            : "text-muted-foreground"
                        )}
                      >
                        {row.text}
                      </span>
                    </li>
                  ))}
                </ol>
                <p className="mt-5 font-mono text-[9px] tracking-[0.14em] text-muted-foreground/70">
                  ASSUMES THE ONE-TIME 90-MINUTE SETUP IS DONE.
                </p>
              </div>
            </Reveal>

            <Reveal delay={160}>
              <div className="vc-card flex h-full flex-col rounded-3xl border border-border bg-card p-7 md:p-8">
                <p className="font-mono text-[10px] tracking-[0.24em] text-muted-foreground">
                  IN THE BOX
                </p>
                <ul className="mt-4 flex-1 divide-y divide-border">
                  {IN_THE_BOX.map((item) => (
                    <li
                      key={item.name}
                      className={cn(
                        "flex items-start gap-5 py-3",
                        "hit" in item && item.hit && "-mx-3 rounded-lg border-y-0 bg-[color-mix(in_oklch,var(--brand)_14%,var(--card))] px-3"
                      )}
                    >
                      <span
                        className={cn(
                          "w-32 shrink-0 pt-0.5 font-heading text-[13px] font-semibold",
                          "hit" in item && item.hit && "text-brand"
                        )}
                      >
                        {item.name}
                      </span>
                      <span className="text-[12.5px] leading-relaxed text-muted-foreground">
                        {item.what}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-border bg-background p-4 text-center">
                    <p className="font-heading text-2xl font-semibold text-brand">31</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                      pages, none assume you can code
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-background p-4 text-center">
                    <p className="font-heading text-2xl font-semibold text-brand">0</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                      developers hired for version one
                    </p>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ================= 07 PROOF ================= */}
      <section id="proof" className="relative scroll-mt-24 border-t border-border">
        <div className="mx-auto w-full max-w-6xl px-5 py-24 md:px-8 md:py-32">
          <Reveal className="mx-auto max-w-2xl text-center">
            <Eyebrow>07 — NOT A THEORY</Eyebrow>
            <h2 className="mt-4 font-heading text-3xl font-semibold tracking-tight text-balance md:text-[2.6rem]">
              It&apos;s how a real platform was actually built.
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              A live Tier-3 platform runs on this playbook today, used daily by
              four kinds of people. Every warning in it is something that went
              wrong there first — and was written down so it never has to go
              wrong for you.
            </p>
          </Reveal>

          <div className="mt-12 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["4", "kinds of user", "each sees only what they may"],
              ["40+", "working parts", "every one the same pattern"],
              ["50+", "screens & features", "each one self-contained"],
              ["LIVE", "today", "watched · backed up · tested"],
            ].map(([num, label, sub], i) => (
              <Reveal key={label} delay={i * 70}>
                <div className="vc-card h-full rounded-2xl border border-border bg-card p-6 text-center">
                  <p className="font-heading text-4xl font-semibold tracking-tight text-brand md:text-5xl">
                    <StatCounter value={num} />
                  </p>
                  <p className="mt-2 font-heading text-sm font-medium">{label}</p>
                  <p className="mt-1 font-mono text-[10px] tracking-wide text-muted-foreground">
                    {sub}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ================= FAQ ================= */}
      <section id="faq" className="relative scroll-mt-24 border-t border-border">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-24 md:grid-cols-[0.8fr_1.2fr] md:px-8 md:py-32">
          <Reveal>
            <Eyebrow>08 — FAQ</Eyebrow>
            <h2 className="mt-4 font-heading text-3xl font-semibold tracking-tight text-balance md:text-[2.4rem]">
              Asked by every founder. Answered honestly.
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <Faq />
          </Reveal>
        </div>
      </section>

      {/* ================= FINAL CTA ================= */}
      <section className="relative overflow-hidden border-t border-border">
        <div className="vc-grid-bg absolute inset-0 mask-[radial-gradient(ellipse_65%_90%_at_50%_100%,#000_30%,transparent_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-105 bg-[radial-gradient(ellipse_60%_70%_at_50%_110%,color-mix(in_oklch,var(--brand)_14%,transparent),transparent_70%)]" />
        <div className="relative mx-auto flex w-full max-w-4xl flex-col items-center px-5 py-28 text-center md:py-36">
          <Reveal>
            <LogoGlyph className="mx-auto size-11" />
            <h2 className="mt-8 font-heading text-[clamp(2rem,5.4vw,3.5rem)] leading-[1.08] font-semibold tracking-tight text-balance">
              The map was never the hard part.
              <br />
              Knowing <span className="vc-grad-text">which turns to skip</span> is.
            </h2>
            <p className="mx-auto mt-5 max-w-lg text-[15px] leading-relaxed text-muted-foreground md:text-lg">
              That&apos;s the difference between vibe coding and having a CTO.
              Tell it what you&apos;re building, say how big — and ship it,
              checked, this afternoon.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
              <a href="#tiers" className={cn(BTN3D, "vc-grad-ring h-12 px-7")}>
                Start with your size
              </a>
              <PlaybookCta className={cn(BTN3D_DARK, "h-12 cursor-pointer px-7")}>
                Browse the playbook
                <ArrowRightIcon />
              </PlaybookCta>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ================= FOOTER ================= */}
      <footer className="relative border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-8 px-5 py-12 md:flex-row md:items-center md:px-8">
          <div>
            <Wordmark />
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-muted-foreground">
              A build manual for non-technical founders who ship real products
              with AI coding agents. Extracted from a production Tier-3
              codebase.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-8 gap-y-3 font-mono text-[11px] tracking-[0.14em] text-muted-foreground">
            <a href="#idea" className="transition-colors hover:text-foreground">THE GAP</a>
            <a href="#how" className="transition-colors hover:text-foreground">COMPARISON</a>
            <a href="#tiers" className="transition-colors hover:text-foreground">TIERS</a>
            <a href="#architecture" className="transition-colors hover:text-foreground">ARCHITECTURE</a>
            <PlaybookCta className="cursor-pointer transition-colors hover:text-brand">PLAYBOOK ↗</PlaybookCta>
          </div>
        </div>
        <div className="border-t border-border">
          <p className="mx-auto w-full max-w-6xl px-5 py-5 font-mono text-[10px] tracking-[0.18em] text-muted-foreground/70 md:px-8">
            © 2026 YOUR AI CTO — SHIP HONEST SOFTWARE. BUILT WITH AN AI AGENT, OBVIOUSLY.
          </p>
        </div>
      </footer>
    </div>
  );
}
