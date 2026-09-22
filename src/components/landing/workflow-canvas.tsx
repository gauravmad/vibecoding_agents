"use client";

import * as React from "react";
import {
  CheckIcon,
  ClipboardCheckIcon,
  FileTextIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  SquareTerminalIcon,
  UsersIcon,
  WorkflowIcon,
  XIcon,
} from "lucide-react";
import { SiVercel } from "react-icons/si";

import { cn } from "@/lib/utils";
import { CLEAN_ITEM, GATES, MISTAKES, type GateId } from "@/lib/guide/landing-story";
import { ThinkingShimmer } from "@/components/agents/loading-states/thinking-shimmer";
import { LogoGlyph } from "@/components/shared/logo";
import { useScrollStep } from "./use-scroll-step";

/*
 * "Same AI. Different foundation." — one workflow, run twice, on a node canvas.
 *
 * Run 1 is the blank folder: your agent wired straight to deploy, and the same six mistakes
 * flow down that one long connector into your users. Then the kit is installed — four gate
 * nodes drop onto the empty wire and the connectors re-route through them — and run 2 sends the
 * same six again. Each stops at the gate whose rule catches it and goes up the "back to your
 * agent" branch; the log underneath shows what the item was and which rule, in which file,
 * refused it. Last, the one clean change runs the whole way through and reaches your users.
 *
 * Drawn on a fixed 1160×300 board and scaled to the frame, so the connectors can be exact
 * curves between exact handles. Items ride those same curves with CSS `offset-path`.
 */

const W = 1160;
const H = 300;
const N = 68;
const R = N / 2;
const Y = 196;
const FIX = { x: 505, y: 54 };
const TRAVEL = 1300;

type Chain = "agent" | GateId | "deploy" | "users";
const CHAIN: Chain[] = ["agent", "rules", "check", "prelaunch", "security", "deploy", "users"];
const X: Record<Chain, number> = {
  agent: 70,
  rules: 250,
  check: 420,
  prelaunch: 590,
  security: 760,
  deploy: 930,
  users: 1090,
};

/* 0 idle · 1 run without the kit · 2 kit installed · 3–8 one mistake each · 9 the clean change */
const FIRST_MISTAKE = 3;
const CLEAN_STEP = FIRST_MISTAKE + MISTAKES.length;
const STEPS = CLEAN_STEP + 1;
const STEP_VH = 34;

const line = (a: number, b: number) => `M ${a} ${Y} L ${b} ${Y}`;
const caughtEdge = (x: number) => `M ${x} ${Y - R} C ${x} ${Y - R - 40}, ${FIX.x} ${FIX.y + R + 40}, ${FIX.x} ${FIX.y + R}`;
const LOOP = `M ${FIX.x - R} ${FIX.y} C 260 ${FIX.y}, ${X.agent} 64, ${X.agent} ${Y - R}`;
const route = (gate: GateId) => `M ${X.agent + R} ${Y} L ${X[gate]} ${Y} ${caughtEdge(X[gate]).replace("M", "L")}`;
const THROUGH = line(X.agent + R, X.users - R);

export function WorkflowCanvas() {
  return (
    <section id="compare" className="relative scroll-mt-0 border-t border-border">
      <Pinned />
      <Stacked />
    </section>
  );
}

/* ─────────────────────────────────────── pinned ─────────────────────────────────────── */

function useLanded(key: number, after: number) {
  const [landed, setLanded] = React.useState(false);
  React.useEffect(() => {
    setLanded(false);
    const t = window.setTimeout(() => setLanded(true), after);
    return () => window.clearTimeout(t);
  }, [key, after]);
  return landed;
}

function Pinned() {
  const ref = React.useRef<HTMLDivElement>(null);
  const step = Math.max(0, useScrollStep(ref, STEPS));
  const run1 = step === 1;
  const kit = step >= 2;
  const current = step >= FIRST_MISTAKE && step < CLEAN_STEP ? step - FIRST_MISTAKE : -1;
  const clean = step >= CLEAN_STEP;
  // Run 1 staggers six items down the wire, so it needs longer before it has "arrived".
  const landed = useLanded(step, run1 ? TRAVEL + 5 * 160 : TRAVEL);
  const moving = !landed && (run1 || current >= 0 || clean);

  // How many of the six have finished run 2.
  const processed = clean ? MISTAKES.length : current >= 0 ? current + (landed ? 1 : 0) : 0;
  const caughtAt = (g: GateId) => MISTAKES.slice(0, processed).filter((m) => m.gate === g).length;
  const incidents = run1 && landed ? MISTAKES.length : 0;
  const shipped = clean && landed;

  // Items over each chain connector k (CHAIN[k] → CHAIN[k+1]): a mistake caught at gate g has
  // crossed every connector up to g; the clean change crosses them all.
  const overEdge = (k: number) =>
    MISTAKES.slice(0, processed).filter((m) => CHAIN.indexOf(m.gate) >= k + 1).length + (shipped ? 1 : 0);

  const status = !step
    ? { text: "Ready to run", tone: "idle" as const }
    : moving
      ? { text: "Running…", tone: "run" as const }
      : run1
        ? { text: `${MISTAKES.length} incidents`, tone: "bad" as const }
        : step === 2
          ? { text: "Kit installed", tone: "idle" as const }
          : clean
            ? { text: "Succeeded", tone: "good" as const }
            : { text: `${processed} caught`, tone: "idle" as const };

  return (
    <div ref={ref} className="relative hidden lg:motion-safe:block" style={{ height: `${STEPS * STEP_VH + 100}vh` }}>
      <div className="sticky top-0 flex h-svh items-center overflow-hidden">
        <div className="mx-auto w-full max-w-7xl px-8 pt-16">
          <div className="flex items-end justify-between gap-10">
            <div>
              <h2 className="font-heading text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.05] font-semibold tracking-[-0.03em]">
                Same AI. Different foundation.
              </h2>
              <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
                One workflow, run twice with the same six mistakes. First straight from your agent to
                your users, then with the kit&apos;s four gates in between.
              </p>
            </div>
          </div>

          <div className="mt-8 overflow-hidden rounded-[1.35rem] border border-[oklch(1_0_0/10%)] bg-card shadow-[0_40px_90px_-30px_oklch(0_0_0/85%)]">
            {/* editor bar */}
            <div className="flex h-11 items-center gap-3 border-b border-border px-4 text-[12.5px]">
              <WorkflowIcon className="size-4 text-muted-foreground" />
              <span className="text-muted-foreground">dabba</span>
              <span className="text-muted-foreground/50">/</span>
              <span className="font-medium">Ship to production</span>
              <span
                className={cn(
                  "ml-3 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium transition-colors duration-500",
                  kit ? "bg-brand/15 text-brand ring-1 ring-brand/30" : "bg-secondary text-muted-foreground ring-1 ring-border"
                )}
              >
                {kit ? "Run 2 · with the AI CTO kit" : "Run 1 · blank folder"}
              </span>
              <span className="ml-auto flex items-center gap-2">
                <span
                  className={cn(
                    "size-2 rounded-full",
                    status.tone === "bad" && "bg-rose-400 shadow-[0_0_8px_oklch(0.7_0.19_15)]",
                    status.tone === "good" && "bg-emerald-400 shadow-[0_0_8px_oklch(0.8_0.17_155)]",
                    status.tone === "run" && "animate-pulse bg-amber-400",
                    status.tone === "idle" && "bg-muted-foreground/60"
                  )}
                />
                {status.tone === "run" ? (
                  <ThinkingShimmer className="text-[12.5px]">{status.text}</ThinkingShimmer>
                ) : (
                  <span
                    className={cn(
                      status.tone === "bad" && "text-rose-300",
                      status.tone === "good" && "text-emerald-300",
                      status.tone === "idle" && "text-muted-foreground"
                    )}
                  >
                    {status.text}
                  </span>
                )}
              </span>
            </div>

            <Board>
              <Edges
                kit={kit}
                run1={run1}
                moving={moving}
                current={current}
                clean={clean}
                incidents={incidents}
                overEdge={overEdge}
                caughtAt={caughtAt}
                processed={processed}
              />

              <Node id="agent" x={X.agent} y={Y} trigger icon={<LogoGlyph className="size-7" />} name="Your agent" sub="Claude Code or Cursor" />

              {kit &&
                GATES.map((g, i) => (
                  <Node
                    key={g.id}
                    id={g.id}
                    x={X[g.id]}
                    y={Y}
                    pop={i * 110}
                    icon={<GateIcon id={g.id} />}
                    name={g.name}
                    sub={g.when}
                    gate
                    badge={caughtAt(g.id) || undefined}
                    flash={landed && current >= 0 && MISTAKES[current].gate === g.id}
                  />
                ))}
              {kit && (
                <Node
                  id="fix"
                  x={FIX.x}
                  y={FIX.y}
                  pop={480}
                  icon={<RotateCcwIcon className="size-6" />}
                  name="Back to your agent"
                  sub="Fix it, then run again"
                  labelSide="right"
                  badge={processed || undefined}
                />
              )}

              <Node id="deploy" x={X.deploy} y={Y} icon={<SiVercel className="size-6" />} name="Deploy" sub="Vercel" />
              <Node
                id="users"
                x={X.users}
                y={Y}
                icon={<UsersIcon className="size-6" />}
                name="Your users"
                sub={incidents ? `${incidents} incidents` : shipped ? "1 change live" : "Production"}
                danger={incidents > 0}
                ok={shipped}
                badge={incidents || undefined}
              />

              {/* Items. Keyed per step, so each step's items mount at the start and ride out. */}
              {run1 &&
                MISTAKES.map((m, i) => (
                  <Item key={`r1-${m.id}`} path={THROUGH} delay={i * 160} state={landed ? "hit" : "moving"} />
                ))}
              {current >= 0 && (
                <Item key={`r2-${current}`} path={route(MISTAKES[current].gate)} state={landed ? "caught" : "moving"} />
              )}
              {clean && <Item key="clean" path={THROUGH} state="clean" />}
            </Board>

            <Log step={step} current={current} landed={landed} processed={processed} shipped={shipped} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** The fixed board, scaled to the frame's width. */
function Board({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [scale, setScale] = React.useState(1);

  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setScale(el.clientWidth / W);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={ref} className="lp-dots relative bg-[color-mix(in_oklch,var(--background)_55%,var(--card))]" style={{ height: H * scale }}>
      <div className="absolute top-0 left-0 origin-top-left" style={{ width: W, height: H, transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
}

function Edges({
  kit,
  run1,
  moving,
  current,
  clean,
  incidents,
  overEdge,
  caughtAt,
  processed,
}: {
  kit: boolean;
  run1: boolean;
  moving: boolean;
  current: number;
  clean: boolean;
  incidents: number;
  overEdge: (k: number) => number;
  caughtAt: (g: GateId) => number;
  processed: number;
}) {
  const base = "fill-none stroke-[oklch(1_0_0/16%)] [stroke-width:1.6]";
  const live = "fill-none stroke-brand [stroke-width:1.8]";
  const gate = current >= 0 ? MISTAKES[current].gate : null;

  return (
    <svg className="absolute inset-0 overflow-visible" width={W} height={H} aria-hidden>
      {!kit ? (
        <>
          <path d={line(X.agent + R, X.deploy - R)} className={base} />
          <path d={line(X.deploy + R, X.users - R)} className={base} />
          {/* The point of run 1, said on the wire itself: this is where the gates will go. */}
          <text x={(X.agent + X.deploy) / 2} y={Y + 26} textAnchor="middle" className="fill-muted-foreground text-[11.5px] italic">
            nothing checks the code on the way
          </text>
          {run1 && moving && <path d={THROUGH} className={cn(live, "lp-flow stroke-amber-400")} />}
          {incidents > 0 && <path d={THROUGH} className="fill-none stroke-rose-400/70 [stroke-width:1.8]" />}
          {incidents > 0 && <Count x={(X.agent + X.deploy) / 2} n={incidents} tone="bad" />}
        </>
      ) : (
        <>
          {CHAIN.slice(0, -1).map((a, k) => {
            const b = CHAIN[k + 1];
            const d = line(X[a] + R, X[b] - R);
            // The connectors a travelling item is on: everything up to its gate, or all of them.
            const onRoute = moving && (clean || (gate !== null && k + 1 <= CHAIN.indexOf(gate)));
            const n = overEdge(k);
            return (
              <g key={`${a}-${b}`}>
                <path d={d} pathLength={1} className={cn(base, "lp-draw")} style={{ "--lp-delay": `${200 + k * 90}ms` } as React.CSSProperties} />
                {onRoute && <path d={d} className={cn(live, "lp-flow", !clean && "stroke-amber-400")} />}
                {n > 0 && <Count x={(X[a] + X[b]) / 2} n={n} tone={clean && k >= 4 ? "good" : "idle"} />}
              </g>
            );
          })}
          {GATES.map((g) => {
            const n = caughtAt(g.id);
            return (
              <g key={g.id}>
                <path
                  d={caughtEdge(X[g.id])}
                  pathLength={1}
                  className={cn("fill-none [stroke-width:1.5] lp-draw", n ? "stroke-brand/60" : "stroke-[oklch(1_0_0/12%)]")}
                  style={{ "--lp-delay": "650ms", strokeDasharray: n ? undefined : "1" } as React.CSSProperties}
                />
                {moving && gate === g.id && <path d={caughtEdge(X[g.id])} className={cn(live, "lp-flow stroke-amber-400")} />}
              </g>
            );
          })}
          <path
            d={LOOP}
            pathLength={1}
            className={cn("fill-none [stroke-width:1.5] lp-draw", processed ? "stroke-brand/50" : "stroke-[oklch(1_0_0/12%)]")}
            style={{ "--lp-delay": "800ms" } as React.CSSProperties}
          />
          {processed > 0 && (
            <text x={250} y={FIX.y - 10} textAnchor="middle" className="fill-brand text-[11px] font-medium">
              {processed} sent back
            </text>
          )}
        </>
      )}
    </svg>
  );
}

/** An item count on a connector, the way workflow editors label a finished run. */
function Count({ x, n, tone }: { x: number; n: number; tone: "idle" | "bad" | "good" }) {
  const label = `${n} item${n === 1 ? "" : "s"}`;
  const w = label.length * 6.4 + 16;
  return (
    <g className="lp-pop" key={n}>
      <rect
        x={x - w / 2}
        y={Y - 26}
        width={w}
        height={18}
        rx={9}
        className={cn(
          tone === "bad" && "fill-rose-500/20 stroke-rose-400/50",
          tone === "good" && "fill-emerald-500/15 stroke-emerald-400/50",
          tone === "idle" && "fill-[oklch(0.2_0.012_262)] stroke-[oklch(1_0_0/14%)]"
        )}
      />
      <text
        x={x}
        y={Y - 13.5}
        textAnchor="middle"
        className={cn(
          "text-[10.5px] font-medium tabular-nums",
          tone === "bad" ? "fill-rose-300" : tone === "good" ? "fill-emerald-300" : "fill-[oklch(0.8_0.01_260)]"
        )}
      >
        {label}
      </text>
    </g>
  );
}

function GateIcon({ id }: { id: GateId }) {
  const cls = "size-6";
  if (id === "rules") return <FileTextIcon className={cls} />;
  if (id === "check") return <SquareTerminalIcon className={cls} />;
  if (id === "prelaunch") return <ClipboardCheckIcon className={cls} />;
  return <ShieldCheckIcon className={cls} />;
}

function Node({
  x,
  y,
  icon,
  name,
  sub,
  trigger = false,
  gate = false,
  danger = false,
  ok = false,
  badge,
  flash = false,
  pop,
  labelSide = "below",
}: {
  id: string;
  x: number;
  y: number;
  icon: React.ReactNode;
  name: string;
  sub: string;
  trigger?: boolean;
  gate?: boolean;
  danger?: boolean;
  ok?: boolean;
  badge?: number;
  flash?: boolean;
  pop?: number;
  labelSide?: "below" | "right";
}) {
  return (
    <div
      className={cn("absolute z-20", pop !== undefined && "lp-pop")}
      style={{ left: x - R, top: y - R, width: N, "--lp-delay": `${pop ?? 0}ms` } as React.CSSProperties}
    >
      <div
        key={flash ? `flash-${badge}` : "still"}
        className={cn(
          "relative grid size-[68px] place-items-center border-2 bg-[oklch(0.2_0.012_262)] transition-colors duration-500",
          trigger ? "rounded-l-[34px] rounded-r-2xl" : "rounded-2xl",
          danger
            ? "border-rose-400/70 text-rose-300 shadow-[0_0_30px_-4px_oklch(0.65_0.2_15/60%)]"
            : ok
              ? "border-emerald-400/70 text-emerald-300 shadow-[0_0_30px_-4px_oklch(0.75_0.17_155/50%)]"
              : gate || badge
                ? "border-brand/55 text-brand shadow-[0_0_28px_-6px_color-mix(in_oklch,var(--brand)_60%,transparent)]"
                : "border-[oklch(1_0_0/14%)] text-foreground/85"
        )}
        style={flash ? { animation: "lp-catch 0.9s ease-out" } : undefined}
      >
        {icon}
        {/* handles */}
        {!trigger && <span className="absolute top-1/2 -left-[5px] size-2 -translate-y-1/2 rounded-full bg-[oklch(0.45_0.01_260)]" />}
        {labelSide === "below" && x < X.users && (
          <span className="absolute top-1/2 -right-[5px] size-2 -translate-y-1/2 rounded-full bg-[oklch(0.45_0.01_260)]" />
        )}
        {gate && <span className="absolute -top-[5px] left-1/2 size-2 -translate-x-1/2 rounded-full bg-brand/70" />}
        {badge ? (
          <span
            key={badge}
            className={cn(
              "lp-pop absolute -top-2 -right-2 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[10.5px] font-semibold text-white tabular-nums",
              danger ? "bg-rose-500" : "bg-brand"
            )}
          >
            {badge}
          </span>
        ) : ok ? (
          <span className="lp-pop absolute -top-2 -right-2 grid size-5 place-items-center rounded-full bg-emerald-500 text-white">
            <CheckIcon className="size-3" />
          </span>
        ) : null}
      </div>

      <div
        className={cn(
          "absolute text-center",
          labelSide === "below" ? "top-[78px] left-1/2 w-40 -translate-x-1/2" : "top-1/2 left-[84px] w-44 -translate-y-1/2 text-left"
        )}
      >
        <p className="text-[12.5px] leading-tight font-medium text-foreground">{name}</p>
        <p className={cn("mt-0.5 text-[11px] leading-tight", danger ? "text-rose-300" : ok ? "text-emerald-300" : "text-muted-foreground")}>
          {sub}
        </p>
      </div>
    </div>
  );
}

/** One item riding a connector. Mounts at the start of its path and travels on the next frame. */
function Item({ path, delay = 0, state }: { path: string; delay?: number; state: "moving" | "hit" | "caught" | "clean" }) {
  const [go, setGo] = React.useState(false);
  React.useEffect(() => {
    let b = 0;
    const a = requestAnimationFrame(() => (b = requestAnimationFrame(() => setGo(true))));
    return () => {
      cancelAnimationFrame(a);
      cancelAnimationFrame(b);
    };
  }, []);

  return (
    <span
      aria-hidden
      className="absolute top-0 left-0 z-10 grid size-5 place-items-center rounded-full ease-[cubic-bezier(0.45,0,0.2,1)]"
      style={{
        offsetPath: `path("${path}")`,
        offsetRotate: "0deg",
        offsetDistance: go ? "100%" : "0%",
        transition: `offset-distance ${TRAVEL}ms cubic-bezier(0.45,0,0.2,1) ${delay}ms, background-color 300ms, box-shadow 300ms`,
      }}
    >
      <span
        className={cn(
          "grid size-5 place-items-center rounded-full text-white transition-colors duration-300",
          state === "moving" && "bg-amber-400 text-black shadow-[0_0_14px_oklch(0.82_0.16_80)]",
          state === "hit" && "bg-rose-500 shadow-[0_0_14px_oklch(0.65_0.22_20)]",
          state === "caught" && "bg-brand shadow-[0_0_14px_var(--brand)]",
          state === "clean" && "bg-emerald-500 shadow-[0_0_14px_oklch(0.75_0.17_155)]"
        )}
      >
        {state === "hit" ? <XIcon className="size-3" /> : state === "caught" || state === "clean" ? <CheckIcon className="size-3" /> : null}
      </span>
    </span>
  );
}

/* ─────────────────────────────────────── the log ─────────────────────────────────────── */

function Log({
  step,
  current,
  landed,
  processed,
  shipped,
}: {
  step: number;
  current: number;
  landed: boolean;
  processed: number;
  shipped: boolean;
}) {
  const run1 = step === 1;
  const kit = step >= 2;

  const result = (i: number) => {
    if (run1) return landed ? { text: "Reached your users", tone: "bad" } : { text: "Running…", tone: "run" };
    if (!kit) return { text: "Queued", tone: "idle" };
    if (i < processed) return { text: `Caught · ${GATES.find((g) => g.id === MISTAKES[i].gate)!.name}`, tone: "good" };
    if (i === current) return { text: "Running…", tone: "run" };
    return { text: "Queued", tone: "idle" };
  };

  return (
    <div className="grid h-[13.5rem] grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] border-t border-border">
      <div className="min-w-0 border-r border-border px-5 py-3.5">
        <p className="text-[11.5px] text-muted-foreground">
          {kit ? "Run 2 · with the kit" : "Run 1 · blank folder"} · items
        </p>
        <ul className="mt-2 flex flex-col gap-0.5">
          {MISTAKES.map((m, i) => {
            const r = result(i);
            return (
              <li key={m.id} className={cn("flex h-[21px] items-center gap-2.5 text-[12px]", i === current && "text-foreground")}>
                <span
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    r.tone === "bad" && "bg-rose-400",
                    r.tone === "good" && "bg-brand",
                    r.tone === "run" && "animate-pulse bg-amber-400",
                    r.tone === "idle" && "bg-muted-foreground/40"
                  )}
                />
                <span className={cn("truncate", r.tone === "idle" ? "text-muted-foreground" : "text-foreground/90")}>{m.name}</span>
                <span
                  className={cn(
                    "ml-auto shrink-0 text-[11.5px]",
                    r.tone === "bad" && "text-rose-300",
                    r.tone === "good" && "text-brand",
                    r.tone === "run" && "text-amber-300",
                    r.tone === "idle" && "text-muted-foreground/60"
                  )}
                >
                  {r.text}
                </span>
              </li>
            );
          })}
          {shipped && (
            <li className="lp-in flex h-[21px] items-center gap-2.5 text-[12px]">
              <span className="size-1.5 shrink-0 rounded-full bg-emerald-400" />
              <span className="truncate text-foreground/90">{CLEAN_ITEM}</span>
              <span className="ml-auto shrink-0 text-[11.5px] text-emerald-300">Live</span>
            </li>
          )}
        </ul>
      </div>

      <div className="min-w-0 px-5 py-3.5">
        <Detail step={step} current={current} landed={landed} shipped={shipped} />
      </div>
    </div>
  );
}

function Detail({ step, current, landed, shipped }: { step: number; current: number; landed: boolean; shipped: boolean }) {
  if (step === 0) {
    return (
      <Note title="Run 1: a blank folder" tone="idle">
        Your agent is wired straight to deploy. Nothing stands between the code it writes and your
        users. Keep scrolling to run it.
      </Note>
    );
  }
  if (step === 1) {
    return landed ? (
      <Note title={`${MISTAKES.length} of ${MISTAKES.length} reached your users`} tone="bad">
        {MISTAKES.slice(0, 3).map((m) => (
          <span key={m.id} className="block truncate">
            · {m.incident}
          </span>
        ))}
        <span className="block text-muted-foreground">and three more.</span>
      </Note>
    ) : (
      <Note title="Running…" tone="run">
        Six changes from your agent, heading for production.
      </Note>
    );
  }
  if (step === 2) {
    return (
      <Note title="Kit installed: four gates added" tone="good">
        {GATES.map((g) => g.name).join(" → ")}. Anything a gate refuses goes back to your agent to
        fix. Now run the same six again.
      </Note>
    );
  }
  if (current >= 0) {
    const m = MISTAKES[current];
    const gate = GATES.find((g) => g.id === m.gate)!;
    return (
      <div key={m.id} className="lp-in">
        <p className="text-[11.5px] text-muted-foreground">Input</p>
        <p className="mt-1 truncate rounded-lg bg-background/70 px-2.5 py-1.5 font-mono text-[11.5px] text-amber-200/90 ring-1 ring-border">
          {m.input}
        </p>
        <p className="mt-3 flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
          Output
          {landed && (
            <span className="lp-pop inline-flex items-center gap-1 rounded-full bg-brand/15 px-2 py-px text-[11px] font-medium text-brand">
              <XIcon className="size-3" /> Refused at {gate.name}
            </span>
          )}
        </p>
        <p className={cn("mt-1 text-[12.5px] leading-snug transition-opacity duration-300", landed ? "opacity-100" : "opacity-30")}>
          {m.caught} <span className="font-mono text-[11px] text-muted-foreground">{m.source}</span>
        </p>
      </div>
    );
  }
  return shipped ? (
    <Note title="Run 2 succeeded" tone="good">
      Six mistakes caught before launch, none reached your users, and the weekly menu went live.
    </Note>
  ) : (
    <Note title="Running…" tone="run">
      The one clean change, through every gate.
    </Note>
  );
}

function Note({ title, tone, children }: { title: string; tone: "idle" | "bad" | "good" | "run"; children: React.ReactNode }) {
  return (
    <div className="lp-in">
      <p
        className={cn(
          "text-[13px] font-semibold",
          tone === "bad" && "text-rose-300",
          tone === "good" && "text-emerald-300",
          tone === "run" && "text-amber-300"
        )}
      >
        {title}
      </p>
      <div className="mt-1.5 text-[12.5px] leading-relaxed text-foreground/80">{children}</div>
    </div>
  );
}

/* ─────────────────────────────────────── stacked ─────────────────────────────────────── */

/**
 * Phones and reduced motion: the same workflow, finished, drawn top to bottom. Each gate lists
 * the mistakes it caught beside it, so nothing the pinned run shows is lost.
 */
function Stacked() {
  const steps: { id: Chain | "fix"; name: string; sub: string; icon: React.ReactNode; caught?: string[] }[] = [
    { id: "agent", name: "Your agent", sub: "Claude Code · Cursor · Codex", icon: <LogoGlyph className="size-6" /> },
    ...GATES.map((g) => ({
      id: g.id,
      name: g.name,
      sub: g.when,
      icon: <GateIcon id={g.id} />,
      caught: MISTAKES.filter((m) => m.gate === g.id).map((m) => m.name),
    })),
    { id: "deploy", name: "Deploy", sub: "Vercel", icon: <SiVercel className="size-5" /> },
    { id: "users", name: "Your users", sub: "0 incidents · 1 change live", icon: <UsersIcon className="size-5" /> },
  ];

  return (
    <div className="mx-auto w-full max-w-2xl px-5 py-24 md:px-8 lg:motion-safe:hidden">
      <h2 className="font-heading text-[1.85rem] leading-[1.1] font-semibold tracking-[-0.025em]">
        Same AI. Different foundation.
      </h2>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
        The same six mistakes, sent from your agent towards your users.
      </p>

      <div className="mt-8 flex items-center gap-3 rounded-2xl border border-rose-400/30 bg-rose-400/[0.06] px-4 py-3 text-[13px]">
        <XIcon className="size-4 shrink-0 text-rose-400" />
        <span>
          <span className="font-medium">Blank folder:</span> agent → deploy → users.{" "}
          <span className="text-rose-300">All six reach your users.</span>
        </span>
      </div>

      <div className="lp-dots mt-4 rounded-3xl border border-border bg-card/70 p-5">
        <p className="text-[12px] font-medium text-brand">With the AI CTO kit</p>
        <ol className="mt-4 flex flex-col">
          {steps.map((s, i) => (
            <li key={s.id} className="relative flex gap-4 pb-6 last:pb-0">
              {i < steps.length - 1 && <span aria-hidden className="absolute top-12 bottom-0 left-6 w-px bg-brand/35" />}
              <span
                className={cn(
                  "relative z-10 grid size-12 shrink-0 place-items-center rounded-2xl border-2 bg-[oklch(0.2_0.012_262)]",
                  s.caught ? "border-brand/55 text-brand" : s.id === "users" ? "border-emerald-400/60 text-emerald-300" : "border-[oklch(1_0_0/14%)]"
                )}
              >
                {s.icon}
              </span>
              <div className="min-w-0 pt-1">
                <p className="text-[14px] font-medium">{s.name}</p>
                <p className="text-[12px] text-muted-foreground">{s.sub}</p>
                {s.caught && (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {s.caught.map((c) => (
                      <li key={c} className="inline-flex items-center gap-1 rounded-full bg-brand/12 px-2 py-0.5 text-[11.5px] text-brand">
                        <CheckIcon className="size-3" /> {c}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
