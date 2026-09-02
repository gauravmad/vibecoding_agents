"use client";

import { ChevronRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { BuildPlan } from "@/lib/chat/api";
import { PlanCard } from "@/components/chat/plan-card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

/**
 * The full plan, tucked behind a trigger.
 *
 * Starts closed: a founder revisiting a project already knows what it does, and the plan card
 * is the tallest thing on this page — opening it by default would push the install card, the
 * one action this page actually exists to offer, off the first screen.
 */
export function PlanCollapsible({
  plan,
  sessionId,
  planVersion,
}: {
  plan: BuildPlan;
  sessionId: string;
  planVersion: number;
}) {
  return (
    <Collapsible>
      <CollapsibleTrigger
        className={cn(
          "group flex items-center gap-1.5 text-[13px] font-medium text-primary",
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        )}
      >
        <ChevronRightIcon className="size-3.5 shrink-0 transition-transform group-data-panel-open:rotate-90" />
        Show the plan (v{planVersion})
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-3">
        <PlanCard plan={plan} sessionId={sessionId} />
      </CollapsibleContent>
    </Collapsible>
  );
}
