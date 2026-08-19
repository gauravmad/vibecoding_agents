"use client";

import * as React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  ActivityIcon,
  BlocksIcon,
  DatabaseIcon,
  HardDriveIcon,
  MonitorSmartphoneIcon,
  RocketIcon,
  ShieldCheckIcon,
} from "lucide-react";

const NODES = [
  { title: "Your app", meta: "Next.js · installable", icon: MonitorSmartphoneIcon },
  { title: "API gate", meta: "auth · limits · validation", icon: ShieldCheckIcon },
  { title: "Services", meta: "payments · email · jobs", icon: BlocksIcon },
  { title: "Postgres", meta: "migrations only · RLS on", icon: DatabaseIcon },
  { title: "Files + AI", meta: "signed URLs · pgvector", icon: HardDriveIcon },
  { title: "Deploy", meta: "Vercel · preview per PR", icon: RocketIcon },
  { title: "Watch", meta: "errors · logs · uptime", icon: ActivityIcon },
];

/**
 * The whole backend as one left-to-right pipeline: seven nodes, a request
 * pulse that keeps travelling down the line. Stacks vertically on mobile.
 */
export function SystemFlow() {
  const root = React.useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".flow-node", {
          autoAlpha: 0,
          y: 16,
          duration: 0.45,
          stagger: 0.08,
          ease: "power2.out",
          scrollTrigger: { trigger: root.current, start: "top 80%", once: true },
        });

        // the pulse: each node lights, then hands off down the wire
        const loop = gsap.timeline({
          repeat: -1,
          repeatDelay: 1.1,
          scrollTrigger: { trigger: root.current, start: "top 85%", once: true },
        });

        NODES.forEach((_, i) => {
          const at = i * 0.36;
          loop.to(`.glow-${i}`, { autoAlpha: 1, duration: 0.22, ease: "power2.out" }, at);
          loop.to(`.glow-${i}`, { autoAlpha: 0, duration: 0.55, ease: "power2.in" }, at + 0.3);
          if (i < NODES.length - 1) {
            loop.fromTo(
              `.fill-${i}`,
              { scaleX: 0, scaleY: 0 },
              { scaleX: 1, scaleY: 1, duration: 0.3, ease: "none" },
              at + 0.18
            );
            loop.to(`.fill-${i}`, { autoAlpha: 0, duration: 0.3 }, at + 0.62);
            loop.set(`.fill-${i}`, { autoAlpha: 1, scaleX: 0, scaleY: 0 }, at + 0.95);
          }
        });
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set([".flow-node", ".flow-fill"], { clearProps: "all" });
      });
    },
    { scope: root }
  );

  return (
    <div ref={root}>
      <ol className="flex flex-col items-stretch lg:flex-row lg:items-center">
        {NODES.map((node, i) => (
          <li
            key={node.title}
            className="flex flex-col items-stretch lg:min-w-0 lg:flex-1 lg:flex-row lg:items-center"
          >
            <div className="flow-node vc-card relative flex-1 overflow-hidden rounded-2xl border border-border bg-card px-4 py-4 text-center lg:px-3 lg:py-5">
              {/* pulse glow */}
              <span
                className={`glow-${i} pointer-events-none absolute inset-0 rounded-2xl opacity-0`}
                style={{
                  background:
                    "radial-gradient(ellipse at 50% 0%, color-mix(in oklch, var(--brand) 26%, transparent), transparent 70%)",
                  boxShadow: "inset 0 0 0 1px color-mix(in oklch, var(--brand) 55%, transparent)",
                }}
                aria-hidden="true"
              />
              <span className="relative mx-auto flex size-9 items-center justify-center rounded-xl border border-border bg-background">
                <node.icon className="size-4 text-brand" />
              </span>
              <p className="relative mt-3 font-heading text-[13.5px] font-semibold tracking-tight">
                {node.title}
              </p>
              <p className="relative mt-1 font-mono text-[9.5px] leading-relaxed tracking-wide text-muted-foreground">
                {node.meta}
              </p>
              <span className="relative mt-2 block font-mono text-[8.5px] tracking-[0.2em] text-muted-foreground/50">
                {String(i + 1).padStart(2, "0")}
              </span>
            </div>

            {i < NODES.length - 1 && (
              <span
                className="relative mx-auto my-1 h-5 w-px shrink-0 bg-[oklch(1_0_0/20%)] lg:mx-1.5 lg:my-0 lg:h-px lg:w-7"
                aria-hidden="true"
              >
                <span
                  className={`fill-${i} flow-fill absolute inset-0 origin-top bg-brand shadow-[0_0_8px_var(--brand)] lg:origin-left`}
                  style={{ transform: "scale(0)" }}
                />
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
