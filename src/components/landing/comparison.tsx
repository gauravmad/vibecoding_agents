"use client";

import * as React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { CheckIcon, XIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { COMPARE_ROWS } from "@/lib/guide/landing";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * Section 02 — the head-to-head. One row per thing a founder weighs, the
 * playbook column carried as a single highlighted band down the whole table.
 * Rows stagger in on scroll; nothing is pinned.
 */
export function Comparison() {
  const root = React.useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".cmp-row", {
          autoAlpha: 0,
          y: 18,
          duration: 0.5,
          stagger: 0.07,
          ease: "power2.out",
          scrollTrigger: { trigger: root.current, start: "top 78%", once: true },
        });
      });
    },
    { scope: root }
  );

  return (
    <div ref={root} className="vc-card overflow-hidden rounded-3xl border border-border bg-card">
      {/* column headers */}
      <div className="grid grid-cols-2 border-b border-border sm:grid-cols-[1.15fr_1fr_1fr]">
        <div className="hidden px-6 py-5 sm:block">
          <p className="font-mono text-[10px] tracking-[0.24em] text-muted-foreground">
            HEAD TO HEAD
          </p>
        </div>
        <div className="px-5 py-5 sm:px-6">
          <p className="font-heading text-[15px] font-semibold tracking-tight text-foreground/75">
            Traditional build
          </p>
          <p className="mt-0.5 font-mono text-[9.5px] tracking-[0.16em] text-muted-foreground">
            AGENCY OR IN-HOUSE
          </p>
        </div>
        <div className="relative border-l border-brand/25 bg-[color-mix(in_oklch,var(--brand)_14%,var(--card))] px-5 py-5 sm:px-6">
          <span className="absolute inset-x-0 top-0 h-0.5 bg-brand" />
          <p className="font-heading text-[15px] font-semibold tracking-tight text-brand">
            The playbook
          </p>
          <p className="mt-0.5 font-mono text-[9.5px] tracking-[0.16em] text-muted-foreground">
            YOU AND YOUR AGENT
          </p>
        </div>
      </div>

      {/* rows */}
      <div className="grid grid-cols-2 sm:grid-cols-[1.15fr_1fr_1fr]">
        {COMPARE_ROWS.map((row) => (
          <React.Fragment key={row.label}>
            <div className="cmp-row col-span-2 border-t border-border px-5 pt-4 pb-1 sm:col-span-1 sm:border-t sm:px-6 sm:py-4">
              <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase sm:text-[11px] sm:normal-case sm:tracking-normal sm:font-sans sm:text-[13.5px] sm:font-medium sm:text-foreground">
                {row.label}
              </p>
            </div>

            <div className="cmp-row flex items-start gap-2.5 px-5 pb-4 sm:border-t sm:border-border sm:px-6 sm:py-4">
              <XIcon className="mt-0.5 size-3.5 shrink-0 text-destructive/70" />
              <span
                className={cn(
                  "text-[13px] leading-snug text-muted-foreground",
                  row.hero && "font-heading text-[15px] font-medium text-foreground/70"
                )}
              >
                {row.trad}
              </span>
            </div>

            <div className="cmp-row flex items-start gap-2.5 border-l border-brand/25 bg-[color-mix(in_oklch,var(--brand)_14%,var(--card))] px-5 pb-4 sm:border-t sm:border-t-border sm:px-6 sm:py-4">
              <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-brand" />
              <span
                className={cn(
                  "text-[13px] leading-snug text-foreground/90",
                  row.hero && "font-heading text-[15px] font-semibold text-brand"
                )}
              >
                {row.play}
              </span>
            </div>
          </React.Fragment>
        ))}
      </div>

      {/* footnote */}
      <div className="border-t border-border px-5 py-4 sm:px-6">
        <p className="text-[12.5px] leading-relaxed text-muted-foreground">
          <span className="text-foreground">The catch:</span> you are the CTO
          now. Thirty minutes a day of briefing and checking, and the launch
          gates are not optional. That is the whole trade.
        </p>
      </div>
    </div>
  );
}
