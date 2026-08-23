import { CheckIcon, CircleDashedIcon, XIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Project } from "@/lib/chat/api";

/**
 * How far one installed project has got.
 *
 * The journey steps are listed in a fixed order and always ALL shown, including the ones with
 * no report yet. A list that only rendered what had arrived would show a project at three of
 * three steps while three more were still ahead of it — progress you cannot see the end of is
 * not progress, it is a spinner.
 *
 * Step ids are namespaced (`journey.*`, later `t1sb.sec.*`), so anything unrecognised still
 * renders with its raw id rather than disappearing. Adding checklist reporting later is then a
 * data change here, not a code change.
 */

const JOURNEY: { stepId: string; label: string }[] = [
  { stepId: "journey.installed", label: "Project scaffolded" },
  { stepId: "journey.dependencies", label: "Dependencies installed" },
  { stepId: "journey.localhost", label: "Running on your machine" },
  { stepId: "journey.deployed", label: "Live on the internet" },
];

type Step = Project["steps"][number];

function Row({ label, step }: { label: string; step: Step | undefined }) {
  const state = step?.state ?? "PENDING";
  const done = state === "DONE";
  const failed = state === "FAILED";

  return (
    <li className="flex items-start gap-2.5 py-1.5">
      <span
        aria-hidden
        className={cn(
          "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full",
          done && "bg-primary text-white",
          failed && "bg-destructive text-white",
          !done && !failed && "text-muted-foreground",
        )}
      >
        {done ? (
          <CheckIcon className="size-2.5" strokeWidth={3} />
        ) : failed ? (
          <XIcon className="size-2.5" strokeWidth={3} />
        ) : (
          <CircleDashedIcon className="size-3.5" />
        )}
      </span>

      <span className="flex-1 text-[13px] leading-snug">
        <span className={cn(!done && !failed && "text-muted-foreground")}>{label}</span>
        {step?.detail && (
          <span className="ml-1.5 text-muted-foreground">— {step.detail}</span>
        )}
        {/*
          ATTESTED is marked, VERIFIED is not.

          The unmarked case is the trustworthy one, so it needs no badge; the exception is what
          the reader has to be told. Marking both would turn a meaningful distinction into
          decoration.
        */}
        {step?.source === "ATTESTED" && (
          <span className="ml-1.5 font-mono text-[9.5px] tracking-[0.14em] text-muted-foreground uppercase">
            self-reported
          </span>
        )}
      </span>
    </li>
  );
}

export function ProjectProgress({ steps }: { steps: Project["steps"] }) {
  const byId = new Map(steps.map((s) => [s.stepId, s]));
  const known = new Set(JOURNEY.map((j) => j.stepId));
  const extra = steps.filter((s) => !known.has(s.stepId));

  return (
    <ul className="mt-1">
      {JOURNEY.map((j) => (
        <Row key={j.stepId} label={j.label} step={byId.get(j.stepId)} />
      ))}
      {extra.map((s) => (
        <Row key={s.stepId} label={s.stepId} step={s} />
      ))}
    </ul>
  );
}
