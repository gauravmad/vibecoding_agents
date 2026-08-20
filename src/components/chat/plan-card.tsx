import { CircleCheckIcon, XIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type {
  CompareAttachment,
  PlanAttachment,
} from "@/lib/guide/chat-sessions";

/** Structured "first version plan" the copilot renders inside a chat reply. */
export function PlanCard({ plan }: { plan: PlanAttachment }) {
  return (
    <div className="w-full max-w-xl overflow-hidden rounded-xl border bg-card text-card-foreground">
      <div className="border-b bg-muted/40 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-heading text-[14px] font-semibold tracking-tight">
            {plan.title}
          </span>
          <Badge className="h-4.5 px-1.5 font-mono text-[9px] tracking-[0.14em]">
            {plan.tier}
          </Badge>
        </div>
        <div className="mt-1.5 flex gap-4 font-mono text-[10px] tracking-[0.14em] text-muted-foreground">
          <span>⏱ {plan.timeline}</span>
          <span>runs at {plan.cost}</span>
        </div>
      </div>

      <div className="grid gap-0 sm:grid-cols-2 sm:divide-x">
        <div className="p-4">
          <p className="font-mono text-[9px] tracking-[0.2em] text-brand-strong dark:text-brand">
            BUILD NOW
          </p>
          <ul className="mt-2.5 space-y-2.5">
            {plan.buildNow.map((item) => (
              <li key={item.module} className="flex items-start gap-2">
                <CircleCheckIcon className="mt-0.5 size-3.5 shrink-0 text-brand-strong dark:text-brand" />
                <span className="min-w-0">
                  <span className="block text-[12.5px] leading-snug font-medium">
                    {item.module}
                  </span>
                  <span className="block font-mono text-[9.5px] text-muted-foreground">
                    {item.note}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="border-t p-4 sm:border-t-0">
          <p className="font-mono text-[9px] tracking-[0.2em] text-muted-foreground">
            NOT IN V1
          </p>
          <ul className="mt-2.5 space-y-2.5">
            {plan.notInV1.map((item) => (
              <li key={item.item} className="flex items-start gap-2">
                <XIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/60" />
                <span className="min-w-0">
                  <span className="block text-[12.5px] leading-snug text-muted-foreground line-through decoration-muted-foreground/40">
                    {item.item}
                  </span>
                  <span className="block text-[10.5px] text-muted-foreground/80">
                    instead: {item.instead}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {plan.command && (
        <div className="border-t bg-brand/6 px-4 py-2.5 font-mono text-[11.5px]">
          <span className="mr-1.5 text-brand-strong dark:text-brand">$</span>
          {plan.command}
        </div>
      )}
    </div>
  );
}

/** Side-by-side "traditional vs playbook" comparison inside a chat reply. */
export function CompareCard({ compare }: { compare: CompareAttachment }) {
  return (
    <div className="w-full max-w-xl overflow-hidden rounded-xl border bg-card text-card-foreground">
      <div className="border-b bg-muted/40 px-4 py-3">
        <span className="font-heading text-[14px] font-semibold tracking-tight">
          {compare.title}
        </span>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-105">
          <div className="grid grid-cols-[1fr_1.1fr_1.1fr] border-b bg-muted/20">
            <span className="px-4 py-2" />
            <span className="px-3 py-2 font-mono text-[9px] tracking-[0.16em] text-muted-foreground">
              {compare.leftLabel}
            </span>
            <span className="bg-brand/8 px-3 py-2 font-mono text-[9px] tracking-[0.16em] text-brand-strong dark:text-brand">
              {compare.rightLabel}
            </span>
          </div>
          {compare.rows.map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-[1fr_1.1fr_1.1fr] items-stretch border-b text-[12px] leading-snug last:border-b-0"
            >
              <span className="px-4 py-2.5 font-medium">{row.label}</span>
              <span className="px-3 py-2.5 text-muted-foreground">
                {row.traditional}
              </span>
              <span className="bg-brand/8 px-3 py-2.5 font-medium">
                {row.playbook}
              </span>
            </div>
          ))}
        </div>
      </div>

      {compare.verdict && (
        <div className="border-t px-4 py-3 text-[12px] leading-relaxed text-muted-foreground italic">
          {compare.verdict}
        </div>
      )}
    </div>
  );
}
