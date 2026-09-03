"use client";

import { ChevronRightIcon } from "lucide-react";

import type { ProjectDetail } from "@/lib/chat/api";
import { StepRow, stepLabel } from "@/components/playbook/project-progress";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

/**
 * The tier gates a project has to clear — security, deploy-readiness, and later others — each
 * with its own checklist.
 *
 * Client because each gate expands independently; a server component has no state to hold
 * which one is open.
 */

type Gate = ProjectDetail["gates"][number];

/**
 * Display names for the gate segments the CLI's checklists use (`t1sb.sec.rls.03` groups under
 * `sec`, per `groupSteps` on the backend). Unrecognised segments fall back to `humanize`, which
 * keeps a future gate visible — as its raw id, formatted — instead of hidden.
 */
const GATE_LABELS: Record<string, string> = {
  sec: "Security",
  data: "Data",
  api: "API",
  ops: "Operations",
  ui: "Interface",
  auth: "Authentication",
};

/** `t1sb.sec` -> `T1sb sec`; good enough until the backend gives gates a display name. */
function humanize(gate: string): string {
  const spaced = gate.replace(/[._-]+/g, " ").trim();
  return spaced.length > 0 ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : gate;
}

/** The gate's display name: a known label, or the humanized segment as a fallback. */
function gateLabel(gate: string): string {
  return GATE_LABELS[gate] ?? humanize(gate);
}

function GateRow({ gate }: { gate: Gate }) {
  const total = gate.steps.length;
  const done = gate.steps.filter((s) => s.state === "DONE").length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <Collapsible className="py-1">
      <CollapsibleTrigger className="flex w-full items-center gap-3 rounded-lg px-1 py-2 text-left transition-colors hover:bg-muted/30 group">
        <span className="min-w-0 flex-1 text-[13.5px] font-medium" title={gate.gate}>
          {gateLabel(gate.gate)}
        </span>
        <span className="shrink-0 text-[12px] tabular-nums text-muted-foreground">
          {done}/{total}
        </span>
        <span className="hidden h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-muted sm:block">
          <span
            className="block h-full rounded-full bg-primary transition-[width]"
            style={{ width: `${pct}%` }}
          />
        </span>
        <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground transition-transform group-data-panel-open:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="pl-1">
          {gate.steps.map((step) => (
            <StepRow
              key={step.stepId}
              label={stepLabel(step.stepId)}
              title={step.stepId}
              step={step}
              showTimes
            />
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function ProjectGates({ gates }: { gates: Gate[] }) {
  return (
    <div className="flex flex-col divide-y divide-border/50">
      {gates.map((gate) => (
        <GateRow key={gate.gate} gate={gate} />
      ))}
    </div>
  );
}
