import type { Metadata } from "next";

import { GatesChecklist } from "@/components/playbook/gates-checklist";

export const metadata: Metadata = {
  title: "Launch gates",
};

export default function GatesPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div>
        <p className="font-mono text-[10.5px] tracking-[0.24em] text-brand-strong dark:text-brand">
          STEP 05
        </p>
        <h1 className="mt-2 font-heading text-2xl font-semibold tracking-tight md:text-3xl">
          Launch gates
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Gates you pass through — not documents you file away. The least
          exciting pages in the playbook, and the ones that save you the most
          money.
        </p>
      </div>
      <GatesChecklist />
    </div>
  );
}
