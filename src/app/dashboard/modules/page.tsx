import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";

import { MODULES } from "@/lib/guide/modules";
import { ModuleIcon } from "@/components/playbook/module-icon";

export const metadata: Metadata = {
  title: "Modules",
};

export default function ModulesPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="font-mono text-[10.5px] tracking-[0.24em] text-brand-strong dark:text-brand">
          STEP 04
        </p>
        <h1 className="mt-2 font-heading text-2xl font-semibold tracking-tight md:text-3xl">
          One card per capability
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Read the card the day you need it — not before. Each one has the
          stack choice per tier, the exact brief to hand your agent, and a
          "done when" checklist.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 @2xl/main:grid-cols-2 @5xl/main:grid-cols-3">
        {MODULES.map((mod) => (
          <Link
            key={mod.slug}
            href={`/dashboard/modules/${mod.slug}`}
            className="group relative flex h-full flex-col overflow-hidden rounded-xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-brand-strong/40 dark:hover:border-brand/40"
          >
            <span className="pointer-events-none absolute -top-3 -right-1 font-heading text-[52px] leading-none font-bold text-foreground/4 transition-colors group-hover:text-brand/10">
              {mod.num}
            </span>
            <div className="flex items-center justify-between">
              <ModuleIcon
                name={mod.icon}
                className="size-5 text-muted-foreground transition-colors group-hover:text-brand-strong dark:group-hover:text-brand"
              />
              <span className="font-mono text-[9px] tracking-[0.16em] text-muted-foreground">
                FROM {mod.choices[0].tier}
              </span>
            </div>
            <p className="mt-4 font-mono text-[9.5px] tracking-[0.2em] text-muted-foreground">
              MODULE {mod.num}
            </p>
            <h2 className="mt-1 font-heading text-[15px] font-semibold tracking-tight">
              {mod.name}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {mod.desc}
            </p>
            <span className="mt-4 inline-flex items-center gap-1 text-[12px] font-medium text-brand-strong opacity-0 transition-opacity group-hover:opacity-100 dark:text-brand">
              Read the card
              <ArrowRightIcon className="size-3" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
