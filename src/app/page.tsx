import Link from "next/link";
import {
  ArrowRightIcon,
  BellIcon,
  CreditCardIcon,
  DatabaseIcon,
  KeyRoundIcon,
  MailIcon,
  RocketIcon,
  ShieldCheckIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { MARQUEE_ITEMS } from "@/lib/guide/marquee";
import { Faq } from "@/components/landing/faq";
import { LogoGlyph, Wordmark } from "@/components/shared/logo";
import { Reveal } from "@/components/landing/reveal";
import { SiteNav } from "@/components/landing/site-nav";
import { StackHologram } from "@/components/landing/stack-hologram";
import { Terminal } from "@/components/landing/terminal";
import { TierConfigurator } from "@/components/landing/tier-configurator";

const MODULE_PREVIEW = [
  { icon: KeyRoundIcon, name: "Auth", desc: "Login, roles, permissions — never hand-rolled" },
  { icon: DatabaseIcon, name: "Database", desc: "Postgres + migrations, RLS on before launch" },
  { icon: CreditCardIcon, name: "Payments", desc: "Checkout + verified webhooks, test-mode first" },
  { icon: MailIcon, name: "Email", desc: "Transactional mail that lands in inboxes" },
  { icon: BellIcon, name: "Push + PWA", desc: "Phone notifications without an app store" },
  { icon: RocketIcon, name: "Deployment", desc: "One git push, previews per PR, rollback plan" },
];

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
      <SiteNav />

      {/* ================= HERO ================= */}
      <section className="vc-noise relative">
        <div className="vc-grid-bg absolute inset-0 mask-[radial-gradient(ellipse_75%_65%_at_50%_35%,#000_35%,transparent_100%)]" />
        <div className="absolute inset-x-0 top-0 h-140 bg-[radial-gradient(ellipse_55%_45%_at_70%_20%,color-mix(in_oklch,var(--brand)_8%,transparent),transparent_70%)]" />

        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-10 px-5 pt-32 pb-16 md:grid-cols-[1.05fr_0.95fr] md:px-8 md:pt-40 md:pb-24">
          <div>
            <div
              className="vc-hero-in inline-flex items-center gap-3 rounded-full border border-border bg-card/60 py-1.5 pr-4 pl-2 backdrop-blur"
              style={{ "--vc-delay": "0ms" } as React.CSSProperties}
            >
              <span className="rounded-full bg-brand px-2 py-0.5 font-mono text-[9px] font-semibold tracking-[0.14em] text-brand-ink">
                v1
              </span>
              <span className="font-mono text-[10.5px] tracking-[0.18em] text-muted-foreground">
                THE FOUNDER&apos;S BUILD PLAYBOOK
              </span>
            </div>

            <h1
              className="vc-hero-in mt-6 font-heading text-[clamp(2.5rem,6.2vw,4.35rem)] leading-[1.04] font-semibold tracking-tight text-balance"
              style={{ "--vc-delay": "90ms" } as React.CSSProperties}
            >
              Ship a{" "}
              <span className="text-brand shimmer shimmer-duration-3500">
                real product
              </span>{" "}
              without writing a line of code.
            </h1>

            <p
              className="vc-hero-in mt-6 max-w-xl text-[15px] leading-relaxed text-muted-foreground md:text-lg"
              style={{ "--vc-delay": "180ms" } as React.CSSProperties}
            >
              A step-by-step playbook you install and follow. Pick a tier,
              brief your AI coding agent, wire modules one at a time, and pass
              the launch gates. Written for founders who can read English, not
              TypeScript.
            </p>

            <div
              className="vc-hero-in mt-8 flex flex-wrap items-center gap-3.5"
              style={{ "--vc-delay": "270ms" } as React.CSSProperties}
            >
              <a
                href="#tiers"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-11 rounded-full px-6 text-[15px] font-semibold shadow-[0_0_36px_color-mix(in_oklch,var(--brand)_30%,transparent)]"
                )}
              >
                Choose your tier
              </a>
              <Link
                href="/dashboard"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-11 rounded-full bg-transparent px-6 text-[15px]"
                )}
              >
                Open the playbook
                <ArrowRightIcon data-icon="inline-end" />
              </Link>
            </div>

            <p
              className="vc-hero-in mt-8 font-mono text-[11px] tracking-[0.14em] text-muted-foreground"
              style={{ "--vc-delay": "360ms" } as React.CSSProperties}
            >
              4 TIERS · 14 MODULES · 3 LAUNCH GATES ·{" "}
              <span className="text-foreground/80">
                EXTRACTED FROM A LIVE TIER-3 PLATFORM
              </span>
            </p>
          </div>

          <div
            className="vc-hero-in relative"
            style={{ "--vc-delay": "220ms" } as React.CSSProperties}
          >
            <StackHologram />
          </div>
        </div>

        {/* stack marquee */}
        <div className="relative border-y border-border bg-background/60 py-4">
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

      {/* ================= THE ONE IDEA ================= */}
      <section id="idea" className="relative scroll-mt-24">
        <div className="mx-auto w-full max-w-6xl px-5 py-24 md:px-8 md:py-32">
          <div className="grid gap-12 md:grid-cols-[0.9fr_1.1fr] md:gap-16">
            <Reveal>
              <Eyebrow>01 — THE ONE IDEA</Eyebrow>
              <h2 className="mt-4 font-heading text-3xl font-semibold tracking-tight text-balance md:text-[2.6rem] md:leading-[1.12]">
                A product is not one thing. It's a stack of{" "}
                <span className="text-brand">14 modules</span>.
              </h2>
              <p className="mt-5 max-w-md text-[15px] leading-relaxed text-muted-foreground">
                You don't build all of them. You pick the ones your product
                actually needs, at the scale you actually have, and wire them
                in one at a time — with the exact words to say to your agent.
              </p>
            </Reveal>

            <div className="grid gap-4 sm:grid-cols-2">
              <Reveal delay={80}>
                <div className="h-full rounded-2xl border border-border bg-card/60 p-6">
                  <p className="font-mono text-[10px] tracking-[0.22em] text-destructive">
                    FAILURE MODE A
                  </p>
                  <h3 className="mt-3 font-heading text-lg font-semibold">
                    Under-building
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Ships in a weekend, breaks the day a real user logs in. No
                    auth, no backups, secrets in the repo.
                  </p>
                  <p className="mt-4 border-t border-border pt-3 font-mono text-[11px] tracking-wider text-brand">
                    THE FIX → THE GATES
                  </p>
                </div>
              </Reveal>
              <Reveal delay={160}>
                <div className="h-full rounded-2xl border border-border bg-card/60 p-6">
                  <p className="font-mono text-[10px] tracking-[0.22em] text-destructive">
                    FAILURE MODE B
                  </p>
                  <h3 className="mt-3 font-heading text-lg font-semibold">
                    Over-building
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Six weeks in, still setting up Kubernetes for zero users.
                    Never launches.
                  </p>
                  <p className="mt-4 border-t border-border pt-3 font-mono text-[11px] tracking-wider text-brand">
                    THE FIX → THE TIERS
                  </p>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* ================= TIER CONFIGURATOR ================= */}
      <section id="tiers" className="relative scroll-mt-24">
        <div className="vc-grid-bg absolute inset-0 mask-[radial-gradient(ellipse_60%_70%_at_50%_50%,#000_20%,transparent_100%)]" />
        <div className="relative mx-auto w-full max-w-6xl px-5 pb-24 md:px-8 md:pb-32">
          <Reveal className="mx-auto max-w-2xl text-center">
            <Eyebrow>02 — CHOOSE YOUR TIER</Eyebrow>
            <h2 className="mt-4 font-heading text-3xl font-semibold tracking-tight text-balance md:text-[2.6rem]">
              How much product do you actually need?
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              The rule: build one tier below where your ego says. You can
              always move up — you can't get back six weeks spent on
              infrastructure for users who never arrived.
            </p>
          </Reveal>
          <Reveal delay={120} className="mt-12">
            <TierConfigurator />
          </Reveal>
        </div>
      </section>

      {/* ================= HOW IT WORKS + TERMINAL ================= */}
      <section id="how" className="relative scroll-mt-24 border-y border-border bg-[oklch(0.085_0.004_50)]">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-14 px-5 py-24 md:grid-cols-[1fr_1.05fr] md:px-8 md:py-32">
          <div>
            <Reveal>
              <Eyebrow>03 — HOW IT WORKS</Eyebrow>
              <h2 className="mt-4 font-heading text-3xl font-semibold tracking-tight text-balance md:text-[2.6rem] md:leading-[1.12]">
                Install the playbook. Follow it step by step.
              </h2>
            </Reveal>

            <div className="mt-10 space-y-8">
              {[
                {
                  num: "01",
                  title: "Answer the 6 questions",
                  body: "What it is, who it's for, the one thing it must do. You answer before a single line of code exists — the playbook won't let you skip this.",
                },
                {
                  num: "02",
                  title: "One command installs your tier",
                  body: "The boilerplate lands locally with the 14 module cards and an AGENTS.md brief — everything your coding agent needs to build it your way.",
                },
                {
                  num: "03",
                  title: "Build through the gates",
                  body: "Your agent writes, tests, and ships each module. You hold it to three launch gates: pre-build, security, and pre-launch. Gates you pass through — not documents you file away.",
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
          </div>

          <Reveal delay={150}>
            <Terminal />
          </Reveal>
        </div>
      </section>

      {/* ================= MODULES (compact) ================= */}
      <section id="modules" className="relative scroll-mt-24">
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-24 md:grid-cols-[0.95fr_1.05fr] md:gap-16 md:px-8 md:py-32">
          <Reveal>
            <Eyebrow>04 — THE MODULES</Eyebrow>
            <h2 className="mt-4 font-heading text-3xl font-semibold tracking-tight text-balance md:text-[2.6rem] md:leading-[1.12]">
              One card per capability. Read it the day you need it.
            </h2>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-muted-foreground">
              Fourteen cards cover everything a real product ever needs — each
              with the stack choice per tier, the exact brief to hand your
              agent, and a "done when" checklist. Your product is a subset.
            </p>
            <Link
              href="/dashboard/modules"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "mt-8 h-11 rounded-full bg-transparent px-6"
              )}
            >
              Browse all 14 in the playbook
              <ArrowRightIcon data-icon="inline-end" />
            </Link>
          </Reveal>

          <div className="grid gap-3 sm:grid-cols-2">
            {MODULE_PREVIEW.map((mod, i) => (
              <Reveal key={mod.name} delay={(i % 2) * 70 + Math.floor(i / 2) * 60}>
                <div className="group flex h-full items-start gap-4 rounded-2xl border border-border bg-card/50 p-5 transition-colors hover:border-brand/40 hover:bg-card">
                  <mod.icon className="mt-0.5 size-5 shrink-0 text-muted-foreground transition-colors group-hover:text-brand" />
                  <div>
                    <h3 className="font-heading text-[15px] font-semibold tracking-tight">
                      {mod.name}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {mod.desc}
                    </p>
                  </div>
                </div>
              </Reveal>
            ))}
            <Reveal delay={200} className="sm:col-span-2">
              <Link
                href="/dashboard/modules"
                className="group flex items-center justify-between gap-4 rounded-2xl border border-brand/35 bg-brand/6 p-5 transition-colors hover:bg-brand/12"
              >
                <p className="font-mono text-[11px] tracking-[0.18em] text-brand">
                  + 8 MORE CARDS — STORAGE · JOBS · AI · OBSERVABILITY …
                </p>
                <ArrowRightIcon className="size-4 shrink-0 text-brand transition-transform group-hover:translate-x-1" />
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ================= HONESTY / GATES ================= */}
      <section className="relative border-y border-border bg-[oklch(0.085_0.004_50)]">
        <div className="vc-grid-bg absolute inset-0 opacity-60 mask-[linear-gradient(to_bottom,transparent,#000,transparent)]" />
        <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-5 py-24 md:grid-cols-[1.1fr_0.9fr] md:gap-16 md:px-8 md:py-32">
          <Reveal>
            <Eyebrow>05 — A WORD ON HONESTY</Eyebrow>
            <blockquote className="mt-6 font-heading text-2xl leading-snug font-medium tracking-tight text-balance md:text-[2.1rem]">
              "AI coding agents are extraordinarily good — and they will
              confidently hand you{" "}
              <span className="text-brand">broken things</span>. Not out of
              malice. They optimise for 'looks done.'"
            </blockquote>
            <p className="mt-6 max-w-md text-[15px] leading-relaxed text-muted-foreground">
              The playbook is the difference between a demo and a product. The
              least exciting pages save you the most money.
            </p>
          </Reveal>

          <Reveal delay={120}>
            <div className="space-y-3">
              {[
                {
                  num: "GATE 01",
                  name: "Pre-build",
                  desc: "Before you write line one.",
                },
                {
                  num: "GATE 02",
                  name: "Security",
                  desc: "Non-negotiable. Do not skip. Read it twice.",
                },
                {
                  num: "GATE 03",
                  name: "Pre-launch",
                  desc: "Between 'works on my laptop' and 'live'.",
                },
              ].map((gate) => (
                <div
                  key={gate.num}
                  className="flex items-center gap-5 rounded-2xl border border-border bg-card/70 p-5"
                >
                  <ShieldCheckIcon className="size-6 shrink-0 text-brand" />
                  <div>
                    <p className="font-mono text-[9.5px] tracking-[0.22em] text-muted-foreground">
                      {gate.num}
                    </p>
                    <p className="font-heading text-base font-semibold">
                      {gate.name}
                    </p>
                    <p className="text-xs text-muted-foreground">{gate.desc}</p>
                  </div>
                </div>
              ))}
              <p className="pt-2 font-mono text-[11px] tracking-[0.16em] text-muted-foreground">
                GATES YOU PASS THROUGH — NOT DOCUMENTS YOU FILE AWAY.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ================= PROOF ================= */}
      <section className="relative">
        <div className="mx-auto w-full max-w-6xl px-5 py-24 md:px-8 md:py-32">
          <Reveal className="mx-auto max-w-2xl text-center">
            <Eyebrow>06 — NOT A THEORY</Eyebrow>
            <h2 className="mt-4 font-heading text-3xl font-semibold tracking-tight text-balance md:text-[2.6rem]">
              Extracted from a real Tier-3 platform.
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              Every card in the playbook is distilled from a production
              platform serving multiple user roles daily — not a demo repo
              built for a screenshot.
            </p>
          </Reveal>

          <div className="mt-12 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["4", "user roles", "in production today"],
              ["~40", "backend modules", "auth to audit-trail"],
              ["~50", "feature slices", "a real frontend, organised"],
              ["1", "install command", "playbook + boilerplate"],
            ].map(([num, label, sub], i) => (
              <Reveal key={label} delay={i * 70}>
                <div className="h-full rounded-2xl border border-border bg-card/50 p-6 text-center">
                  <p className="font-heading text-4xl font-semibold tracking-tight text-brand md:text-5xl">
                    {num}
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
            <Eyebrow>07 — FAQ</Eyebrow>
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
        <div className="absolute inset-x-0 bottom-0 h-105 bg-[radial-gradient(ellipse_60%_70%_at_50%_110%,color-mix(in_oklch,var(--brand)_13%,transparent),transparent_70%)]" />
        <div className="relative mx-auto flex w-full max-w-4xl flex-col items-center px-5 py-28 text-center md:py-36">
          <Reveal>
            <LogoGlyph className="mx-auto size-11" />
            <h2 className="mt-8 font-heading text-[clamp(2rem,5.4vw,3.6rem)] leading-[1.06] font-semibold tracking-tight text-balance">
              Your ego says Tier 3.
              <br />
              Ship <span className="text-brand">Tier 1</span> this week.
            </h2>
            <p className="mx-auto mt-5 max-w-lg text-[15px] leading-relaxed text-muted-foreground md:text-lg">
              Install the playbook, follow it step by step, and let your agent
              build through the gates. Move up when a checkbox forces you —
              not when it feels small.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
              <a
                href="#tiers"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-12 rounded-full px-7 text-[15px] font-semibold shadow-[0_0_44px_color-mix(in_oklch,var(--brand)_35%,transparent)]"
                )}
              >
                Start with your tier
              </a>
              <Link
                href="/dashboard"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-12 rounded-full bg-transparent px-7 text-[15px]"
                )}
              >
                Browse the playbook
                <ArrowRightIcon data-icon="inline-end" />
              </Link>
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
            <a href="#idea" className="transition-colors hover:text-foreground">THE IDEA</a>
            <a href="#tiers" className="transition-colors hover:text-foreground">TIERS</a>
            <a href="#modules" className="transition-colors hover:text-foreground">MODULES</a>
            <Link href="/dashboard" className="transition-colors hover:text-brand">PLAYBOOK ↗</Link>
          </div>
        </div>
        <div className="border-t border-border">
          <p className="mx-auto w-full max-w-6xl px-5 py-5 font-mono text-[10px] tracking-[0.18em] text-muted-foreground/70 md:px-8">
            © 2026 VIBE CODING PLAYBOOK — SHIP HONEST SOFTWARE. BUILT WITH AN AI AGENT, OBVIOUSLY.
          </p>
        </div>
      </footer>
    </div>
  );
}
