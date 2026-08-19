"use client";

import * as React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * Counts a numeric stat up when it scrolls into view ("6 weeks", "40+", "4 min").
 * Non-numeric values render untouched.
 */
export function StatCounter({ value, className }: { value: string; className?: string }) {
  const ref = React.useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const match = value.match(/^(\D*?)(\d+)(.*)$/);
      if (!match) return;
      const [, prefix, num, suffix] = match;
      const target = Number(num);

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const state = { n: 0 };
        gsap.to(state, {
          n: target,
          duration: 1.5,
          ease: "power2.out",
          scrollTrigger: { trigger: el, start: "top 85%", once: true },
          onStart: () => {
            el.textContent = `${prefix}0${suffix}`;
          },
          onUpdate: () => {
            el.textContent = `${prefix}${Math.round(state.n)}${suffix}`;
          },
        });
      });
    },
    { scope: ref }
  );

  return (
    <span ref={ref} className={className}>
      {value}
    </span>
  );
}
