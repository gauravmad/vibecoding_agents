"use client";

import * as React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const CHAPTERS = [
  { id: "hero", n: "00", label: "Your AI CTO" },
  { id: "idea", n: "01", label: "The problem" },
  { id: "how", n: "02", label: "Old way vs this" },
  { id: "tiers", n: "03", label: "Choose your size" },
  { id: "architecture", n: "04", label: "Under the hood" },
  { id: "build", n: "05", label: "How it works" },
  { id: "afternoon", n: "06", label: "What you get" },
  { id: "proof", n: "07", label: "Not a theory" },
  { id: "faq", n: "08", label: "FAQ" },
];

/**
 * The thread that ties the page together: a gradient progress bar at the top
 * and a chapter rail that tracks where you are. Reading chrome, not spectacle.
 */
export function ScrollStory() {
  const [active, setActive] = React.useState("hero");
  const root = React.useRef<HTMLDivElement>(null);

  useGSAP(() => {
    // page-progress idiom: measure the scroller itself, not a trigger element
    gsap.to(".sp-bar", {
      scaleX: 1,
      ease: "none",
      scrollTrigger: {
        start: 0,
        end: () => ScrollTrigger.maxScroll(window),
        scrub: 0.3,
        invalidateOnRefresh: true,
      },
    });

    CHAPTERS.forEach((chapter) => {
      const el = document.getElementById(chapter.id);
      if (!el) return;
      ScrollTrigger.create({
        trigger: el,
        start: "top 45%",
        end: "bottom 45%",
        onToggle: (self) => self.isActive && setActive(chapter.id),
      });
    });
  });

  return (
    <div ref={root}>
      {/* progress bar */}
      <div className="fixed inset-x-0 top-0 z-60 h-0.5 bg-transparent" aria-hidden="true">
        <div className="sp-bar h-full origin-left scale-x-0 bg-linear-to-r from-brand via-[color-mix(in_oklch,var(--brand)_50%,white_50%)] to-brand shadow-[0_0_12px_color-mix(in_oklch,var(--brand)_70%,transparent)]" />
      </div>

      {/* chapter rail */}
      <nav
        aria-label="Page sections"
        className="fixed top-1/2 right-6 z-50 hidden -translate-y-1/2 flex-col items-end gap-3.5 xl:flex"
      >
        {CHAPTERS.map((chapter) => (
          <a
            key={chapter.id}
            href={`#${chapter.id}`}
            data-active={active === chapter.id}
            className="vc-chapter group flex items-center gap-3"
            aria-current={active === chapter.id ? "true" : undefined}
          >
            <span className="vc-chapter-label flex items-center gap-2 font-mono text-[9.5px] tracking-[0.18em] whitespace-nowrap text-muted-foreground">
              <span className="text-brand">{chapter.n}</span>
              {chapter.label.toUpperCase()}
            </span>
            <span className="vc-chapter-dot" />
            <span className="sr-only">{chapter.label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}
