"use client";

import type { IconType } from "react-icons";
import {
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

import LogoLoop, { type LogoItem } from "@/components/react-bits/logo-loop";

/*
 * The Tier 1 stack, from the "Stack — exactly this, no substitutions" table in the kit's
 * AGENTS.md. Only what a Tier 1 project really starts on: the loop is a claim, not decoration.
 */
const STACK: [IconType, string][] = [
  [SiNextdotjs, "Next.js 16"],
  [SiTypescript, "TypeScript"],
  [SiSupabase, "Supabase"],
  [SiPostgresql, "Postgres + row level security"],
  [SiTailwindcss, "Tailwind v4"],
  [SiShadcnui, "shadcn/ui"],
  [SiReactquery, "TanStack Query"],
  [SiZod, "Zod"],
  [SiVercel, "Vercel"],
];

const LOGOS: LogoItem[] = STACK.map(([Icon, label]) => ({
  node: (
    <span className="flex items-center gap-2.5 text-muted-foreground">
      <Icon aria-hidden className="size-[1.15em] shrink-0" />
      <span className="text-[0.8em] font-medium tracking-tight whitespace-nowrap">{label}</span>
    </span>
  ),
  title: label,
  ariaLabel: label,
}));

export function StackLoop() {
  return (
    <LogoLoop
      logos={LOGOS}
      speed={42}
      logoHeight={20}
      gap={52}
      pauseOnHover
      fadeOut
      fadeOutColor="var(--background)"
      ariaLabel="The stack every Tier 1 project starts on"
    />
  );
}
