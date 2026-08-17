"use client";

import * as React from "react";
import { TriangleAlertIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { GATES } from "@/lib/guide/gates";

export function GatesChecklist() {
  const [checked, setChecked] = React.useState<Record<string, boolean>>(() =>
    Object.fromEntries(GATES.flatMap((g) => g.items.map((i) => [i.id, i.done])))
  );

  const toggle = (id: string) =>
    setChecked((c) => ({ ...c, [id]: !c[id] }));

  return (
    <div className="flex flex-col gap-5">
      {GATES.map((gate) => {
        const done = gate.items.filter((i) => checked[i.id]).length;
        const total = gate.items.length;
        const passed = done === total;

        return (
          <Card key={gate.slug} className={cn(passed && "ring-brand-strong/30")}>
            <CardHeader>
              <p className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground">
                {gate.num}
              </p>
              <CardTitle className="text-lg">{gate.name}</CardTitle>
              <CardDescription>{gate.desc}</CardDescription>
              <div className="mt-2 flex items-center gap-3">
                <Progress value={(done / total) * 100} className="flex-1" />
                <span
                  className={cn(
                    "font-mono text-[11px] tabular-nums",
                    passed
                      ? "text-brand-strong dark:text-brand"
                      : "text-muted-foreground"
                  )}
                >
                  {passed ? "PASSED" : `${done}/${total}`}
                </span>
              </div>
            </CardHeader>
            <CardContent>
              {gate.warning && (
                <div className="mb-3 flex items-start gap-2.5 rounded-lg border border-brand-strong/25 bg-brand/8 p-3 text-[12.5px] leading-snug">
                  <TriangleAlertIcon className="mt-0.5 size-3.5 shrink-0 text-brand-strong dark:text-brand" />
                  <span>{gate.warning}</span>
                </div>
              )}
              <ul className="divide-y">
                {gate.items.map((item) => (
                  <li key={item.id}>
                    <label className="flex cursor-pointer items-start gap-3 py-2.5">
                      <Checkbox
                        checked={checked[item.id]}
                        onCheckedChange={() => toggle(item.id)}
                        className="mt-0.5"
                      />
                      <span
                        className={cn(
                          "text-[13.5px] leading-snug transition-colors",
                          checked[item.id] && "text-muted-foreground line-through"
                        )}
                      >
                        {item.label}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        );
      })}
      <p className="pb-2 text-center font-mono text-[9.5px] tracking-[0.18em] text-muted-foreground/70">
        DEMO STATE — THE INSTALLED PLAYBOOK KEEPS THIS IN YOUR REPO
      </p>
    </div>
  );
}
