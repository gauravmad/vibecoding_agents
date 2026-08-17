"use client";

import * as React from "react";

const LAYERS = [
  { z: 0, label: "DEPLOY", sub: "Vercel · CI · uptime" },
  { z: 1, label: "DATABASE", sub: "Postgres · migrations" },
  { z: 2, label: "API LAYER", sub: "routes → Express" },
  { z: 3, label: "SERVICES", sub: "email · storage · jobs" },
  { z: 4, label: "FRONTEND", sub: "Next.js · shadcn/ui", accent: true },
] as const;

const RING_ONE = ["AUTH", "PAYMENTS", "EMAIL", "PUSH"];
const RING_TWO = ["STORAGE", "AI", "JOBS", "ANALYTICS"];

/**
 * CSS-3D isometric "product stack" — five translucent plates with orbiting
 * module chips and a scanline. Tilts toward the pointer on fine-pointer
 * devices; all motion respects prefers-reduced-motion via globals.css.
 */
export function StackHologram() {
  const sceneRef = React.useRef<HTMLDivElement>(null);
  const stackRef = React.useRef<HTMLDivElement>(null);
  const target = React.useRef({ ty: 0, tz: 0 });
  const current = React.useRef({ ty: 0, tz: 0 });
  const raf = React.useRef<number | null>(null);

  React.useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || still) return;

    const tick = () => {
      const c = current.current;
      const t = target.current;
      c.ty += (t.ty - c.ty) * 0.08;
      c.tz += (t.tz - c.tz) * 0.08;
      const el = stackRef.current;
      if (el) {
        el.style.setProperty("--vc-ty", `${c.ty.toFixed(3)}deg`);
        el.style.setProperty("--vc-tz", `${c.tz.toFixed(3)}deg`);
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, []);

  const onPointerMove = (e: React.PointerEvent) => {
    const el = sceneRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    target.current = { ty: ny * -6, tz: nx * 8 };
  };

  const onPointerLeave = () => {
    target.current = { ty: 0, tz: 0 };
  };

  return (
    <div
      ref={sceneRef}
      className="vc-scene mx-auto"
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      role="img"
      aria-label="Isometric diagram of a product stack: deploy, database, API, services and frontend layers with orbiting modules like auth, payments, email and push"
    >
      <div className="vc-scene-glow" aria-hidden="true" />
      <div className="vc-stack-shadow" aria-hidden="true" />

      <div className="vc-bob" aria-hidden="true">
        <div ref={stackRef} className="vc-stack">
          {LAYERS.map((layer) => (
            <div
              key={layer.label}
              className="vc-plate"
              data-accent={"accent" in layer && layer.accent ? "true" : undefined}
              style={{ "--z": layer.z } as React.CSSProperties}
            >
              <div className="vc-plate-face" />
              <div className="vc-plate-tag">
                <div className="vc-plate-tag-face">
                  <span className="font-mono text-[10px] font-medium tracking-[0.18em] text-brand">
                    {layer.label}
                  </span>
                  <span className="font-mono text-[9px] text-muted-foreground">
                    {layer.sub}
                  </span>
                </div>
              </div>
            </div>
          ))}

          <div className="vc-scan" />

          <div
            className="vc-orbit"
            data-ring="1"
            style={{ "--r": "185px" } as React.CSSProperties}
          >
            {RING_ONE.map((chip, i) => (
              <span
                key={chip}
                className="vc-chip"
                style={{ "--a": `${i * 90 + 18}deg` } as React.CSSProperties}
              >
                <span className="vc-chip-c">
                  <span className="vc-chip-face">
                    <span className="vc-chip-dot" />
                    <span className="font-mono text-[10px] tracking-[0.14em] text-foreground/85">
                      {chip}
                    </span>
                  </span>
                </span>
              </span>
            ))}
          </div>

          <div
            className="vc-orbit"
            data-ring="2"
            style={{ "--r": "236px" } as React.CSSProperties}
          >
            {RING_TWO.map((chip, i) => (
              <span
                key={chip}
                className="vc-chip"
                style={{ "--a": `${i * 90 + 63}deg` } as React.CSSProperties}
              >
                <span className="vc-chip-c">
                  <span className="vc-chip-face">
                    <span className="vc-chip-dot" />
                    <span className="font-mono text-[10px] tracking-[0.14em] text-foreground/85">
                      {chip}
                    </span>
                  </span>
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
