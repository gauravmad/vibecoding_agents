"use client";

import * as React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  CheckIcon,
  DatabaseIcon,
  FileTextIcon,
  FolderIcon,
  KeyRoundIcon,
  MailIcon,
  PencilLineIcon,
  RadarIcon,
  RocketIcon,
  SparklesIcon,
  SquareTerminalIcon,
  WorkflowIcon,
} from "lucide-react";
import type { IconType } from "react-icons";
import {
  SiClaude,
  SiCursor,
  SiGithub,
  SiNextdotjs,
  SiPostgresql,
  SiReactquery,
  SiShadcnui,
  SiSupabase,
  SiTailwindcss,
  SiTypescript,
  SiVercel,
  SiZod,
} from "react-icons/si";

import { cn } from "@/lib/utils";
import { ThinkingShimmer } from "@/components/agents/loading-states/thinking-shimmer";
import { ChatMark } from "@/components/chat/chat-mark";
import { LogoGlyph } from "@/components/shared/logo";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/*
 * The hero's background: the agent system the product runs, drifting around the headline.
 *
 * Three kinds of piece, all true to the product: live workflow cards (a gate chain, a coding
 * agent's tool calls, `doctor`, a plan, the advisor researching), orbs for the Tier 1 stack and
 * the agents it works with, and the kit's real module guides as badges. A ring of connectors
 * links them, with items running along it.
 *
 * Everything sits on a ring around the copy, and a radial mask fades whatever strays toward the
 * centre — the headline is the message and nothing here is allowed to compete with it.
 *
 * Depth is three bands (far, mid, near): size, blur, brightness and how far each piece moves
 * with the mouse and the scroll. Each piece also drifts on its own loop, with its own period, so
 * the field never moves in unison. Reduced motion stills all of it.
 */

type Depth = 0 | 1 | 2;
type Piece = {
  id: string;
  /** Centre, as a percentage of the hero. For an edge-pinned piece, x only feeds the ring. */
  x: number;
  y: number;
  depth: Depth;
  show: "md" | "lg" | "xl" | "all" | "phone";
  /** Pin to a side of the hero by a pixel inset instead of centring on x. */
  edge?: { side: "left" | "right"; inset: number };
};

const DEPTH = [
  { scale: 0.8, blur: 0.6, opacity: 0.55, parallax: 6 },
  { scale: 0.9, blur: 0.4, opacity: 0.72, parallax: 12 },
  { scale: 1, blur: 0, opacity: 0.95, parallax: 20 },
] as const;

// Phone orbs need spare height above and below the copy, which only taller phones have.
const SHOW = { all: "block", phone: "hidden max-md:[@media(min-height:780px)]:block", md: "hidden md:block", lg: "hidden lg:block", xl: "hidden xl:block" } as const;

/* ───────────────────────────────────────── layout ───────────────────────────────────────── */

/*
 * The cards are pinned to the sides by a pixel inset, not placed by percentage: the headline has
 * a fixed maximum width, so the free margin beside it is a fixed number of pixels, and a
 * percentage position drifts into the copy on a 1280px screen. The top pair also sits above the
 * headline's first line, so they cannot meet it at any width.
 */
const CARDS: (Piece & { kind: "workflow" | "calls" | "terminal" | "plan" | "thinking" })[] = [
  { id: "workflow", kind: "workflow", x: 10, y: 21, depth: 2, show: "xl", edge: { side: "left", inset: 28 } },
  { id: "calls", kind: "calls", x: 90, y: 20, depth: 2, show: "xl", edge: { side: "right", inset: 28 } },
  { id: "terminal", kind: "terminal", x: 10, y: 71, depth: 1, show: "xl", edge: { side: "left", inset: 36 } },
  { id: "plan", kind: "plan", x: 90, y: 71, depth: 1, show: "xl", edge: { side: "right", inset: 36 } },
  { id: "thinking", kind: "thinking", x: 60, y: 12, depth: 1, show: "lg" },
];

const ORBS: (Piece & { icon: IconType; label: string; color: string })[] = [
  { id: "next", icon: SiNextdotjs, label: "Next.js", color: "#f5f5f5", x: 23, y: 55, depth: 2, show: "xl" },
  { id: "supabase", icon: SiSupabase, label: "Supabase", color: "#3ecf8e", x: 77.5, y: 55, depth: 2, show: "xl" },
  { id: "postgres", icon: SiPostgresql, label: "Postgres", color: "#6d93f0", x: 4, y: 51, depth: 1, show: "md" },
  { id: "typescript", icon: SiTypescript, label: "TypeScript", color: "#4b93e0", x: 96, y: 49, depth: 1, show: "md" },
  { id: "claude", icon: SiClaude, label: "Claude Code", color: "#d97757", x: 31, y: 14, depth: 1, show: "lg" },
  { id: "cursor", icon: SiCursor, label: "Cursor", color: "#f5f5f5", x: 50, y: 95, depth: 1, show: "lg" },
  { id: "tailwind", icon: SiTailwindcss, label: "Tailwind", color: "#38bdf8", x: 29, y: 88, depth: 1, show: "lg" },
  { id: "shadcn", icon: SiShadcnui, label: "shadcn/ui", color: "#f5f5f5", x: 71, y: 88, depth: 1, show: "lg" },
  { id: "tanstack", icon: SiReactquery, label: "TanStack Query", color: "#ff5a6a", x: 37, y: 95, depth: 0, show: "lg" },
  { id: "zod", icon: SiZod, label: "Zod", color: "#7c9cf0", x: 63, y: 95, depth: 0, show: "lg" },
  { id: "vercel", icon: SiVercel, label: "Vercel", color: "#f5f5f5", x: 4, y: 93, depth: 0, show: "md" },
  { id: "github", icon: SiGithub, label: "GitHub", color: "#f5f5f5", x: 96, y: 92, depth: 0, show: "md" },
];

/*
 * Phones get their own small set: the copy fills the width there, so the only free space is a
 * band above the badge and one below "Works with…". Unlabelled, so they read as texture.
 */
const PHONE_ORBS: (Piece & { icon: IconType; label: string; color: string })[] = [
  { id: "p-next", icon: SiNextdotjs, label: "Next.js", color: "#f5f5f5", x: 9, y: 15, depth: 1, show: "phone" },
  { id: "p-supabase", icon: SiSupabase, label: "Supabase", color: "#3ecf8e", x: 30, y: 11, depth: 1, show: "phone" },
  { id: "p-typescript", icon: SiTypescript, label: "TypeScript", color: "#4b93e0", x: 70, y: 11, depth: 1, show: "phone" },
  { id: "p-claude", icon: SiClaude, label: "Claude Code", color: "#d97757", x: 91, y: 15, depth: 1, show: "phone" },
  { id: "p-postgres", icon: SiPostgresql, label: "Postgres", color: "#6d93f0", x: 10, y: 92, depth: 1, show: "phone" },
  { id: "p-cursor", icon: SiCursor, label: "Cursor", color: "#f5f5f5", x: 50, y: 95, depth: 1, show: "phone" },
  { id: "p-vercel", icon: SiVercel, label: "Vercel", color: "#f5f5f5", x: 90, y: 92, depth: 1, show: "phone" },
];

/** The kit's Tier 1 module guides (chat.kits.ts). Numbers are the guides' own. */
const MODULES: (Piece & { icon: typeof KeyRoundIcon; label: string })[] = [
  { id: "m-auth", icon: KeyRoundIcon, label: "04 · Auth", x: 14, y: 40, depth: 0, show: "xl" },
  { id: "m-db", icon: DatabaseIcon, label: "03 · Database", x: 8, y: 84, depth: 0, show: "xl" },
  { id: "m-files", icon: FolderIcon, label: "06 · Files", x: 83, y: 44, depth: 0, show: "xl" },
  { id: "m-email", icon: MailIcon, label: "07 · Email", x: 95, y: 10, depth: 0, show: "xl" },
  { id: "m-obs", icon: RadarIcon, label: "12 · Observability", x: 18, y: 97, depth: 0, show: "xl" },
  { id: "m-deploy", icon: RocketIcon, label: "14 · Deploy", x: 82, y: 97, depth: 0, show: "xl" },
];

/** The connector ring, clockwise from the workflow card. Each pair is [from, to]. */
const RING: [string, string][] = [
  ["workflow", "claude"],
  ["claude", "thinking"],
  ["thinking", "calls"],
  ["calls", "typescript"],
  ["typescript", "supabase"],
  ["supabase", "plan"],
  ["plan", "shadcn"],
  ["shadcn", "zod"],
  ["zod", "cursor"],
  ["cursor", "tanstack"],
  ["tanstack", "tailwind"],
  ["tailwind", "terminal"],
  ["terminal", "postgres"],
  ["postgres", "next"],
  ["next", "workflow"],
];
/** Ring edges that carry a travelling item, and how long a lap of that edge takes. */
const FLOWING: Record<number, number> = { 0: 3.2, 2: 2.6, 4: 3.6, 6: 3, 9: 3.4, 12: 2.8, 14: 3.1 };

const POINTS: Record<string, Pick<Piece, "x" | "y" | "edge">> = Object.fromEntries(
  [...CARDS, ...ORBS].map((p) => [p.id, { x: p.x, y: p.y, edge: p.edge }])
);

/** Half a card's width, for finding the middle of an edge-pinned card. */
const CARD_HALF = 124;

/* ───────────────────────────────────────── field ───────────────────────────────────────── */

export function HeroField() {
  const root = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState({ w: 0, h: 0 });

  React.useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The mouse leans the whole field a little, nearer pieces further. Written to two custom
  // properties, once per frame at most; every piece reads them in CSS.
  React.useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (!window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty("--mx", ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
        el.style.setProperty("--my", ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  // On scroll the field lifts away faster than the copy, which HeroFx sinks — the two moving
  // apart is what reads as depth.
  useGSAP(() => {
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      gsap.to(root.current, {
        y: -110,
        autoAlpha: 0.25,
        ease: "none",
        scrollTrigger: { trigger: "#hero", start: "top top", end: "bottom top", scrub: 0.6 },
      });
    });
  });

  return (
    <div
      ref={root}
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      style={{
        // Clear the middle for the headline; everything fades in toward the edges.
        maskImage: "radial-gradient(ellipse 33% 34% at 50% 50%, transparent 35%, #000 88%)",
        WebkitMaskImage: "radial-gradient(ellipse 33% 34% at 50% 50%, transparent 35%, #000 88%)",
      }}
    >
      {size.w > 0 && <Connectors w={size.w} h={size.h} />}

      {MODULES.map((m, i) => (
        <Float key={m.id} piece={m} index={i}>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[oklch(1_0_0/12%)] bg-[oklch(0.17_0.012_262/80%)] px-2.5 py-1 font-mono text-[11px] whitespace-nowrap text-foreground/80">
            <m.icon className="size-3 text-brand" />
            {m.label}
          </span>
        </Float>
      ))}

      {ORBS.map((o, i) => (
        <Float key={o.id} piece={o} index={i + 3}>
          <span className="flex flex-col items-center gap-1.5">
            <span className="grid size-12 place-items-center rounded-2xl border border-[oklch(1_0_0/12%)] bg-[oklch(0.17_0.012_262/85%)] shadow-[0_12px_30px_-12px_oklch(0_0_0/80%),inset_0_1px_0_oklch(1_0_0/8%)]">
              <o.icon className="size-5.5" style={{ color: o.color }} />
            </span>
            {o.depth > 0 && <span className="text-[10.5px] whitespace-nowrap text-muted-foreground">{o.label}</span>}
          </span>
        </Float>
      ))}

      {PHONE_ORBS.map((o, i) => (
        <Float key={o.id} piece={o} index={i + 5}>
          <span className="grid size-10 place-items-center rounded-xl border border-[oklch(1_0_0/12%)] bg-[oklch(0.17_0.012_262/85%)] shadow-[0_10px_24px_-12px_oklch(0_0_0/80%)]">
            <o.icon className="size-[18px]" style={{ color: o.color }} />
          </span>
        </Float>
      ))}

      {CARDS.map((c, i) => (
        <Float key={c.id} piece={c} index={i + 1}>
          {c.kind === "workflow" && <WorkflowCard />}
          {c.kind === "calls" && <CallsCard />}
          {c.kind === "terminal" && <TerminalCard />}
          {c.kind === "plan" && <PlanCard />}
          {c.kind === "thinking" && <ThinkingChip />}
        </Float>
      ))}
    </div>
  );
}

/**
 * Places a piece by its centre, leans it with the mouse, and drifts it. Three wrappers because
 * each owns one transform: centring, parallax (the `translate` property) and the drift keyframes.
 */
function Float({ piece, index, children }: { piece: Piece; index: number; children: React.ReactNode }) {
  const d = DEPTH[piece.depth];
  return (
    <div
      className={cn("absolute", SHOW[piece.show])}
      style={{
        ...(piece.edge
          ? { [piece.edge.side]: piece.edge.inset, transformOrigin: piece.edge.side }
          : { left: `${piece.x}%` }),
        top: `${piece.y}%`,
        transform: piece.edge ? `translateY(-50%) scale(${d.scale})` : `translate(-50%, -50%) scale(${d.scale})`,
        opacity: d.opacity,
        filter: d.blur ? `blur(${d.blur}px)` : undefined,
      }}
    >
      <div
        className="transition-[translate] duration-700 ease-out"
        style={{ translate: `calc(var(--mx, 0) * ${d.parallax}px) calc(var(--my, 0) * ${d.parallax}px)` }}
      >
        <div
          className={index % 2 ? "lp-drift-a" : "lp-drift-b"}
          style={{ "--lp-dur": `${10 + ((index * 7) % 9)}s`, "--lp-delay": `${-((index * 13) % 11)}s` } as React.CSSProperties}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/** The ring, drawn in pixels from the measured field so curves and items stay round. */
function Connectors({ w, h }: { w: number; h: number }) {
  const reduce = React.useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const px = (id: string) => {
    const { x, y, edge } = POINTS[id];
    const cx = !edge ? (x / 100) * w : edge.side === "left" ? edge.inset + CARD_HALF : w - edge.inset - CARD_HALF;
    return { x: cx, y: (y / 100) * h };
  };

  return (
    <svg className="absolute inset-0 hidden lg:block" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <defs>
        <radialGradient id="lp-item">
          <stop offset="0%" stopColor="oklch(0.85 0.12 250)" />
          <stop offset="100%" stopColor="oklch(0.67 0.185 262 / 0)" />
        </radialGradient>
      </defs>
      {RING.map(([a, b], i) => {
        const p = px(a);
        const q = px(b);
        // Bow each connector away from the centre so the ring goes around the copy.
        const mx = (p.x + q.x) / 2;
        const my = (p.y + q.y) / 2;
        const cx = mx + (mx - w / 2) * 0.35;
        const cy = my + (my - h / 2) * 0.35;
        const d = `M ${p.x} ${p.y} Q ${cx} ${cy} ${q.x} ${q.y}`;
        const dur = FLOWING[i];
        return (
          <g key={`${a}-${b}`}>
            <path d={d} fill="none" stroke="oklch(0.75 0.1 255 / 0.16)" strokeWidth={1} strokeDasharray="3 5" />
            {dur && !reduce && (
              <circle r={5} fill="url(#lp-item)">
                <animateMotion dur={`${dur}s`} repeatCount="indefinite" path={d} begin={`${-(i % 3)}s`} />
              </circle>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/* ───────────────────────────────────────── cards ───────────────────────────────────────── */

const CARD =
  "w-[15.5rem] overflow-hidden rounded-2xl border border-[oklch(1_0_0/11%)] bg-[oklch(0.16_0.012_262/82%)] shadow-[0_24px_60px_-24px_oklch(0_0_0/90%),inset_0_1px_0_oklch(1_0_0/7%)] backdrop-blur-md";

function CardHead({ icon, title, meta }: { icon: React.ReactNode; title: string; meta?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 border-b border-[oklch(1_0_0/8%)] px-3 py-2 text-[11px]">
      {icon}
      <span className="truncate font-medium text-foreground/85">{title}</span>
      {meta ? <span className="ml-auto shrink-0 text-muted-foreground">{meta}</span> : null}
    </div>
  );
}

/** Loops 0 → n-1 on a timer; still at the last value with reduced motion. */
function useTicker(n: number, every: number) {
  const [i, setI] = React.useState(n - 1);
  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setI(0);
    const t = window.setInterval(() => setI((v) => (v + 1) % n), every);
    return () => window.clearInterval(t);
  }, [n, every]);
  return i;
}

function WorkflowCard() {
  const nodes = [
    { icon: <LogoGlyph className="size-4" />, label: "Agent" },
    { icon: <FileTextIcon className="size-3.5" />, label: "Rules" },
    { icon: <SquareTerminalIcon className="size-3.5" />, label: "Check" },
    { icon: <RocketIcon className="size-3.5" />, label: "Deploy" },
  ];
  return (
    <div className={CARD}>
      <CardHead
        icon={<WorkflowIcon className="size-3.5 text-muted-foreground" />}
        title="ship-weekly-menu"
        meta={
          <span className="inline-flex items-center gap-1 text-emerald-300">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" /> Active
          </span>
        }
      />
      <div className="relative px-3 pt-4 pb-3">
        <svg className="absolute top-[29px] right-6 left-6 h-2 w-[calc(100%-3rem)]" preserveAspectRatio="none" viewBox="0 0 100 2">
          <line x1="0" y1="1" x2="100" y2="1" className="lp-flow stroke-brand" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="relative flex justify-between">
          {nodes.map((n, i) => (
            <div key={n.label} className="flex flex-col items-center gap-1.5">
              <span
                className={cn(
                  "relative grid size-8 place-items-center rounded-lg border-2 bg-[oklch(0.2_0.012_262)]",
                  i === 0 ? "rounded-l-2xl border-[oklch(1_0_0/16%)]" : "border-brand/55 text-brand"
                )}
              >
                {n.icon}
                {i === nodes.length - 1 && (
                  <span className="absolute -top-1.5 -right-1.5 grid size-3.5 place-items-center rounded-full bg-emerald-500 text-white">
                    <CheckIcon className="size-2.5" />
                  </span>
                )}
              </span>
              <span className="text-[10px] text-muted-foreground">{n.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const CALLS = [
  { icon: FileTextIcon, label: "Read", chip: "AGENTS.md" },
  { icon: SparklesIcon, label: "Thinking", chip: "Planning the menu…" },
  { icon: PencilLineIcon, label: "Write", chip: "0002_menus.sql", add: 38 },
  { icon: SquareTerminalIcon, label: "Check", chip: "npm run check", ok: true },
  { icon: PencilLineIcon, label: "Edit", chip: "menu/page.tsx", add: 52 },
  { icon: FileTextIcon, label: "Read", chip: "plan.md" },
];

function CallsCard() {
  // An ever-increasing count, not a looping index: rows are keyed by it, so on each tick only
  // the newest row mounts (and animates in) while the two above it keep their elements.
  const [tick, setTick] = React.useState(2);
  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setTick((v) => v + 1), 2200);
    return () => window.clearInterval(t);
  }, []);
  const rows = [tick - 2, tick - 1, tick];
  return (
    <div className={CARD}>
      <CardHead icon={<SiClaude className="size-3 text-[#d97757]" />} title="Claude Code" meta="dabba" />
      <div className="flex flex-col gap-1 px-3 py-2.5">
        {rows.map((n) => {
          const c = CALLS[n % CALLS.length];
          return (
            <div key={n} className={cn("flex h-6 min-w-0 items-center gap-2", n === tick && tick > 2 && "lp-in")}>
              <c.icon className={cn("size-3 shrink-0", c.ok ? "text-emerald-400" : "text-muted-foreground")} />
              <span className="shrink-0 text-[11px] font-medium text-foreground/90">{c.label}</span>
              <span className="min-w-0 truncate rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground ring-1 ring-border">
                {c.chip}
              </span>
              {c.add ? <span className="ml-auto shrink-0 font-mono text-[10px] text-emerald-400">+{c.add}</span> : null}
              {c.ok ? <CheckIcon className="ml-auto size-3 shrink-0 text-emerald-400" /> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const DOCTOR = [
  { t: "$ npx mesa-ai-cto doctor", cls: "text-foreground" },
  { t: "  ✓ Node.js      v22.18.0", cls: "text-emerald-400" },
  { t: "  ✓ git          2.50.0", cls: "text-emerald-400" },
  { t: "  ✓ GitHub CLI   github.com", cls: "text-emerald-400" },
  { t: "  Ready to build.", cls: "text-muted-foreground" },
];

function TerminalCard() {
  // One extra tick so the finished run holds on screen for a beat before it restarts.
  const i = useTicker(DOCTOR.length + 2, 900);
  const shown = Math.min(DOCTOR.length, i + 1);
  return (
    <div className={CARD}>
      <CardHead icon={<SquareTerminalIcon className="size-3.5 text-muted-foreground" />} title="Terminal" meta="~/projects" />
      <pre className="h-[6.6rem] px-3 py-2.5 font-mono text-[10.5px] leading-[1.75]">
        {DOCTOR.slice(0, shown).map((l, k) => (
          <div key={k} className={cn(l.cls, k === shown - 1 && "lp-in")}>
            {l.t}
          </div>
        ))}
      </pre>
    </div>
  );
}

function PlanCard() {
  return (
    <div className={cn(CARD, "w-[14.5rem]")}>
      <CardHead icon={<FileTextIcon className="size-3.5 text-muted-foreground" />} title="plan.md" meta="v1" />
      <div className="px-3 py-2.5">
        <p className="font-heading text-[13px] font-semibold">Dabba</p>
        <span className="mt-1.5 inline-block rounded-full border border-brand/40 bg-brand/15 px-2 py-0.5 text-[10px] font-medium text-brand">
          Tier 1 · Next.js + Supabase
        </span>
        <ul className="mt-2 flex flex-col gap-1 text-[10.5px]">
          {["Weekly menu and subscribe", "Skip a day before 10am", "The kitchen's daily count"].map((f) => (
            <li key={f} className="flex items-center gap-1.5 text-foreground/85">
              <span className="size-1.5 rounded-full bg-brand" /> {f}
            </li>
          ))}
          <li className="flex items-center gap-1.5 text-muted-foreground line-through decoration-rose-400/60">
            <span className="size-1.5 rounded-full bg-rose-400/60" /> Live delivery tracking
          </li>
        </ul>
        <p className="mt-2 text-[10.5px] text-muted-foreground">4 build days · first milestone set</p>
      </div>
    </div>
  );
}

function ThinkingChip() {
  return (
    <div className="lp-product flex items-center gap-2.5 rounded-full border border-[oklch(1_0_0/11%)] bg-[oklch(0.16_0.012_262/82%)] py-1.5 pr-4 pl-1.5 shadow-[0_18px_40px_-20px_oklch(0_0_0/90%)] backdrop-blur-md">
      <ChatMark thinking className="size-7" />
      <ThinkingShimmer className="text-[12px]">Researching · 3 questions</ThinkingShimmer>
    </div>
  );
}
