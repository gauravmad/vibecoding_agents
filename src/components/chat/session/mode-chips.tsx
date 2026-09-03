"use client";

import { BrainIcon, GlobeIcon, TelescopeIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Modes } from "@/lib/chat/api";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * The three things the founder can ask for.
 *
 * Chips rather than a menu: the state has to be readable without opening anything, because it
 * changes what the next answer costs and how long it takes. Research implies Search, and rather
 * than silently turning Search on we show it on and locked — a toggle that moves by itself is a
 * toggle nobody trusts.
 */
const CHIPS = [
  { key: "search" as const, icon: GlobeIcon, label: "Search", hint: "Ground the answer in current web sources." },
  { key: "think" as const, icon: BrainIcon, label: "Think", hint: "Reason it through first, and show the reasoning." },
  { key: "research" as const, icon: TelescopeIcon, label: "Research", hint: "Plan several searches, run them, and answer with citations." },
];

export function ModeChips({
  modes,
  onChange,
  disabled = false,
}: {
  modes: Modes;
  onChange: (key: keyof Modes, on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label="Answer modes">
      {CHIPS.map(({ key, icon: Icon, label, hint }) => {
        const on = modes[key];
        const locked = key === "search" && modes.research;
        return (
          <Tooltip key={key}>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  aria-pressed={on}
                  aria-disabled={locked || disabled}
                  disabled={disabled}
                  onClick={() => !locked && onChange(key, !on)}
                  className={cn(
                    "nexus-btn-glass inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium",
                    "text-muted-foreground transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    on && "bg-primary/12 text-primary ring-1 ring-primary/30",
                    locked && "cursor-default opacity-70",
                    disabled && "opacity-50",
                  )}
                />
              }
            >
              <Icon className="size-3.5 shrink-0" />
              {label}
            </TooltipTrigger>
            <TooltipContent>{locked ? "Research always searches." : hint}</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
