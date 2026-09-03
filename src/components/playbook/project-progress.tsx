import { CheckIcon, CircleDashedIcon, XIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { istFull } from "@/lib/time";
import type { Project } from "@/lib/chat/api";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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

export type Step = Project["steps"][number] & { updatedAt?: string };

/** `t1sb.sec.rls.03` -> `Rls 03`; good enough until the backend gives steps a display name. */
function humanize(id: string): string {
  const spaced = id.replace(/[._-]+/g, " ").trim();
  return spaced.length > 0 ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : id;
}

/**
 * A step id's display label: its last dot-segment, humanized (`t1sb.sec.rls.03` -> `Rls 03`)
 * rather than the whole id. For use where the step already sits under a gate heading (like
 * `ProjectGates`'s rows, grouped under "Security") — the gate segment there would be redundant.
 */
export function stepLabel(stepId: string): string {
  const segments = stepId.split(".");
  return humanize(segments[segments.length - 1] ?? stepId);
}

/**
 * A step id's display label for a flat, ungrouped list — everything after the leading kit/tier
 * segment, humanized (`t1sb.sec.rls.03` -> `Sec rls 03`). `stepLabel`'s last-segment form reads
 * fine grouped under a gate heading, but flattened here it collapses `t1sb.sec.rls.01` and
 * `t1sb.sec.auth.01` to the same "01" — indistinguishable at a glance on a project summary card.
 */
function flatStepLabel(stepId: string): string {
  const segments = stepId.split(".");
  const rest = segments.length > 1 ? segments.slice(1) : segments;
  return humanize(rest.join(" "));
}

/**
 * One step, rendered as a status dot plus its label — shared with `ProjectGates`, whose
 * expandable gate rows are exactly this same treatment applied to a different list.
 */
export function StepRow({
  label,
  title,
  step,
  showTimes,
}: {
  label: string;
  /** Full id to show on hover, when `label` is a shortened form of it (e.g. a gate check). */
  title?: string;
  step: Step | undefined;
  showTimes?: boolean;
}) {
  const state = step?.state ?? "PENDING";
  const done = state === "DONE";
  const failed = state === "FAILED";

  const labelNode = (
    <span title={title} className={cn(!done && !failed && "text-muted-foreground")}>
      {label}
    </span>
  );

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
        {/*
          The timestamp is worth surfacing only once a step has actually happened — a tooltip
          on a step that is still pending has nothing to say.
        */}
        {showTimes && step?.updatedAt ? (
          <Tooltip>
            <TooltipTrigger className="cursor-default underline decoration-dotted underline-offset-2">
              {labelNode}
            </TooltipTrigger>
            <TooltipContent>{istFull(step.updatedAt)}</TooltipContent>
          </Tooltip>
        ) : (
          labelNode
        )}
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

export function ProjectProgress({
  steps,
  showTimes,
}: {
  steps: Step[];
  /** When true, a done step's label carries a tooltip with its `updatedAt`, in IST. */
  showTimes?: boolean;
}) {
  const byId = new Map(steps.map((s) => [s.stepId, s]));
  const known = new Set(JOURNEY.map((j) => j.stepId));
  const extra = steps.filter((s) => !known.has(s.stepId));

  return (
    <ul className="mt-1">
      {JOURNEY.map((j) => (
        <StepRow key={j.stepId} label={j.label} step={byId.get(j.stepId)} showTimes={showTimes} />
      ))}
      {extra.map((s) => (
        <StepRow key={s.stepId} label={flatStepLabel(s.stepId)} title={s.stepId} step={s} showTimes={showTimes} />
      ))}
    </ul>
  );
}
