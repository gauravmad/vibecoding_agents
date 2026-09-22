"use client";

import * as React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { CheckIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { CHAPTERS, TOTAL_STEPS, type Chapter } from "@/lib/guide/landing-story";
import { PINNED_QUERY, usePlayOnView, useScrollStep } from "../use-scroll-step";
import { AgentScene } from "./agent-scene";
import { ChatScene } from "./chat-scene";
import { TerminalScene } from "./terminal-scene";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/*
 * "Watch it work" — one idea carried from a sentence to code, played by scrolling.
 *
 * Two layouts, one set of scenes:
 *
 *   pinned   (lg+, motion allowed) — a tall section with a sticky stage. Scroll position maps to
 *            one of TOTAL_STEPS steps; the caption column tracks the chapter and three windows
 *            stack over each other as the work moves from the workspace to the terminal to the
 *            coding agent.
 *   stacked  (everything else) — one block per chapter, each playing its own steps once it is
 *            in view. Pinning on touch screens is where scroll stories break, and reduced motion
 *            gets the finished state of each chapter instead.
 *
 * Both are in the DOM and CSS picks one; the hidden one's hooks stay inert (its ScrollTrigger is
 * only created under PINNED_QUERY, and an IntersectionObserver never fires for display:none).
 */

/** Scroll distance per step, in viewport heights. */
const STEP_VH = 30;

export function Story() {
  return (
    <>
      <Pinned />
      <Stacked />
    </>
  );
}

function chapterAt(step: number) {
  const i = CHAPTERS.findIndex((c) => step >= c.from && step < c.to);
  return i === -1 ? (step >= TOTAL_STEPS ? CHAPTERS.length - 1 : 0) : i;
}

/* ─────────────────────────────────────── pinned ─────────────────────────────────────── */

function Pinned() {
  const section = React.useRef<HTMLElement>(null);
  const stage = React.useRef<HTMLDivElement>(null);
  const step = useScrollStep(section, TOTAL_STEPS);
  const shown = Math.max(0, step);
  const active = chapterAt(shown);

  // The hand-off from the hero: the stage arrives tilted back and settles flat as the section
  // reaches the top, so the product rises out of the hero instead of sliding in under it.
  useGSAP(
    () => {
      gsap.matchMedia().add(PINNED_QUERY, () => {
        gsap.fromTo(
          stage.current,
          { rotateX: 24, y: 90, scale: 0.92, autoAlpha: 0.35 },
          {
            rotateX: 0,
            y: 0,
            scale: 1,
            autoAlpha: 1,
            ease: "none",
            scrollTrigger: { trigger: section.current, start: "top bottom", end: "top top", scrub: 0.5 },
          }
        );
      });
    },
    { scope: section }
  );

  return (
    <section
      ref={section}
      aria-label="How it works"
      className="relative hidden scroll-mt-0 lg:motion-safe:block"
      style={{ height: `${TOTAL_STEPS * STEP_VH + 100}vh` }}
    >
      <div className="sticky top-0 flex h-svh items-center overflow-hidden">
        {/* Light behind the stage, following the chapter across. */}
        <div
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-[8%] size-[46rem] rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--brand)_16%,transparent),transparent_65%)] blur-2xl transition-transform duration-1000"
          style={{ transform: `translate(${active * -2}%, -50%)` }}
        />

        <div className="relative mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,0.72fr)_minmax(0,1.5fr)] items-center gap-14 px-8 pt-16">
          <Captions step={shown} active={active} />

          <div className="perspective-[1600px]">
            <div ref={stage} className="relative h-[min(640px,76svh)] origin-top transform-3d">
              <Layer on className="inset-0 right-[6%] bottom-[7%]" behind={active >= 3}>
                <ChatScene step={shown} />
              </Layer>
              <Layer on={shown >= 12} className="top-[6%] right-[3%] bottom-[3%] left-[5%]" behind={active >= 4}>
                <TerminalScene step={shown} />
              </Layer>
              <Layer on={shown >= 15} className="top-[11%] right-0 bottom-0 left-[10%]">
                <AgentScene step={shown} />
              </Layer>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * One window in the stack. Arrives from below; once a later window covers it, it steps back —
 * smaller, dimmer, a little up and left — so the newest work is always in front.
 */
function Layer({
  on,
  behind = false,
  className,
  children,
}: {
  on: boolean;
  behind?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      aria-hidden={!on || behind}
      className={cn(
        "absolute transition-[translate,scale,opacity,filter] duration-700 ease-[cubic-bezier(0.23,1,0.32,1)]",
        !on && "pointer-events-none translate-y-16 opacity-0",
        on && !behind && "translate-y-0 opacity-100",
        on && behind && "pointer-events-none -translate-x-[3%] -translate-y-[4%] scale-[0.94] opacity-40 blur-[1.5px]",
        className
      )}
    >
      {children}
    </div>
  );
}

function Captions({ step, active }: { step: number; active: number }) {
  const progress = (step + 1) / TOTAL_STEPS;
  return (
    <div>
      <p className="font-mono text-[12px] text-brand tabular-nums">
        {String(active + 1).padStart(2, "0")} <span className="text-muted-foreground">/ 05</span>
      </p>

      {/* Stacked in one grid cell so the column keeps the height of the tallest caption and
          nothing below it jumps when the chapter changes. */}
      <div className="mt-5 grid">
        {CHAPTERS.map((c, i) => (
          <div
            key={c.id}
            aria-hidden={i !== active}
            className={cn(
              "[grid-area:1/1] transition-[opacity,translate,filter] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]",
              i === active ? "opacity-100" : "pointer-events-none opacity-0 blur-sm",
              i < active && "-translate-y-6",
              i > active && "translate-y-6"
            )}
          >
            <h2 className="font-heading text-[clamp(2rem,3.4vw,3rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-balance">
              {c.title}
            </h2>
            <p className="mt-5 max-w-sm text-[15.5px] leading-relaxed text-muted-foreground">{c.body}</p>
          </div>
        ))}
      </div>

      <ol className="relative mt-14 flex flex-col gap-3.5 pl-5">
        <span aria-hidden className="absolute top-1 bottom-1 left-0 w-px bg-border" />
        <span
          aria-hidden
          className="absolute top-1 left-0 w-px bg-brand transition-[height] duration-500"
          style={{ height: `calc(${progress * 100}% - 0.5rem)` }}
        />
        {CHAPTERS.map((c, i) => (
          <li
            key={c.id}
            className={cn(
              "flex items-center gap-2 text-[13px] transition-colors duration-300",
              i === active ? "text-foreground" : i < active ? "text-muted-foreground" : "text-muted-foreground/50"
            )}
          >
            {i < active ? <CheckIcon className="size-3.5 text-brand" /> : <span className="size-3.5" />}
            {LABELS[c.id]}
          </li>
        ))}
      </ol>
    </div>
  );
}

const LABELS: Record<Chapter["id"], string> = {
  describe: "Describe",
  think: "Think",
  plan: "Plan",
  install: "Install",
  build: "Build",
};

/* ─────────────────────────────────────── stacked ─────────────────────────────────────── */

function Stacked() {
  return (
    <section aria-label="How it works" className="relative lg:motion-safe:hidden">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-20 px-5 py-24 md:px-8">
        {CHAPTERS.map((c, i) => (
          <StackedChapter key={c.id} chapter={c} index={i} />
        ))}
      </div>
    </section>
  );
}

function StackedChapter({ chapter, index }: { chapter: Chapter; index: number }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const played = usePlayOnView(ref, chapter.from, chapter.to);
  // Before it starts, a chapter shows where the previous one left off.
  const step = Math.max(played, chapter.from === 0 ? 0 : chapter.from - 1);

  return (
    <div ref={ref}>
      <p className="font-mono text-[12px] text-brand tabular-nums">
        {String(index + 1).padStart(2, "0")} <span className="text-muted-foreground">/ 05</span>
      </p>
      <h2 className="mt-3 font-heading text-[1.85rem] leading-[1.1] font-semibold tracking-[-0.025em] text-balance">
        {chapter.title}
      </h2>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{chapter.body}</p>

      <div className={cn("mt-7", chapter.id === "install" ? "" : chapter.id === "build" ? "h-[38rem]" : "h-[30rem]")}>
        {chapter.id === "install" ? (
          <TerminalScene step={step} compact />
        ) : chapter.id === "build" ? (
          <AgentScene step={step} />
        ) : (
          <ChatScene step={step} compact />
        )}
      </div>
    </div>
  );
}
