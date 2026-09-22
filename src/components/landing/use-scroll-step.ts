"use client";

import * as React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/** Where the scroll stories run pinned. Anything else gets the stacked, self-playing layout. */
export const PINNED_QUERY = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";

/**
 * Which of `count` steps the reader has scrolled to inside a tall section.
 *
 * The section is `count` steps of scroll tall with a sticky stage inside; progress runs from the
 * section's top meeting the viewport's top to its bottom meeting the viewport's bottom — the
 * stretch during which the stage is stuck.
 *
 * Steps, not progress, on purpose. A re-render per scroll frame would re-run every scene; a
 * re-render per step boundary costs nothing, and each new step's arrival animates itself on
 * mount (`.lp-in`). Scrolling back up lowers the step and the later elements simply unmount —
 * the story rewinds with no extra code.
 *
 * Returns -1 until the section is reached, so a scene can tell "not started" from step 0.
 */
export function useScrollStep(ref: React.RefObject<HTMLElement | null>, count: number) {
  const [step, setStep] = React.useState(-1);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const mm = gsap.matchMedia();
    mm.add(PINNED_QUERY, () => {
      const update = (progress: number, isActive: boolean) => {
        if (!isActive && progress === 0) return setStep(-1);
        setStep(Math.min(count - 1, Math.floor(progress * count)));
      };
      const st = ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => update(self.progress, self.isActive),
        // A reload mid-page restores the scroll position before this runs; without this the
        // stage would sit at -1 until the first scroll event.
        onRefresh: (self) => update(self.progress, self.isActive),
      });
      return () => st.kill();
    });
    return () => mm.revert();
  }, [ref, count]);

  return step;
}

/**
 * The stacked layout's stand-in for scrolling: once the block is mostly in view, walk from
 * `from` to `to - 1` on a timer. With reduced motion it simply shows the last step.
 */
export function usePlayOnView(
  ref: React.RefObject<HTMLElement | null>,
  from: number,
  to: number,
  interval = 900
) {
  const [step, setStep] = React.useState(from - 1);
  const [started, setStarted] = React.useState(false);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStep(to - 1);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStarted(true);
          io.disconnect();
        }
      },
      { threshold: 0.45 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, to]);

  React.useEffect(() => {
    if (!started || step >= to - 1) return;
    const t = window.setTimeout(() => setStep(step + 1), step < from ? 150 : interval);
    return () => window.clearTimeout(t);
  }, [started, step, from, to, interval]);

  return step;
}
