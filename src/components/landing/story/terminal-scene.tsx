"use client";

import * as React from "react";
import { FileIcon, FolderIcon, SquareTerminalIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { DOCTOR, SCAFFOLD, TREE, type TermLine } from "@/lib/guide/landing-story";
import { AppWindow } from "./app-window";

/*
 * The install chapter (steps 12–14): `doctor`, then the scaffold, then the project it wrote.
 *
 * The tree grows beside the terminal rather than below it: the command and the folder it
 * produces are the same moment, and side by side is how that reads.
 */

const TONE: Record<NonNullable<TermLine["tone"]>, string> = {
  cmd: "text-foreground",
  ok: "text-emerald-400",
  head: "text-foreground/85",
  dim: "text-muted-foreground",
};

export function TerminalScene({ step, compact = false }: { step: number; compact?: boolean }) {
  return (
    <AppWindow
      className="h-full"
      icon={<SquareTerminalIcon className="size-4 text-muted-foreground" />}
      title="Terminal"
      meta="~/projects"
      bodyClassName={cn("grid", compact ? "grid-rows-[auto_auto]" : "grid-cols-[1.35fr_1fr]")}
    >
      <pre className="min-w-0 overflow-hidden p-5 font-mono text-[11.5px] leading-[1.8] whitespace-pre-wrap xl:text-[12px]">
        {step >= 12 && <Lines lines={DOCTOR} />}
        {step >= 13 && (
          <div className="mt-3">
            <Lines lines={SCAFFOLD} />
          </div>
        )}
      </pre>

      <div
        className={cn(
          "min-w-0 bg-background/40 p-5",
          compact ? "border-t border-border" : "border-l border-border"
        )}
      >
        <p className="text-[11.5px] text-muted-foreground">
          {step >= 14 ? "Written to disk" : "Waiting for the scaffold…"}
        </p>
        {step >= 14 && (
          <ul className="mt-3 flex flex-col gap-1 font-mono text-[11.5px]">
            {TREE.map((node, i) => {
              const dir = node.name.includes("/");
              return (
                <li
                  key={node.name}
                  className="lp-in flex items-center gap-2"
                  style={{ paddingLeft: node.depth * 14, "--lp-delay": `${i * 55}ms` } as React.CSSProperties}
                >
                  {dir ? (
                    <FolderIcon className="size-3.5 shrink-0 text-brand" />
                  ) : (
                    <FileIcon className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span className={cn("truncate", node.key ? "font-semibold text-foreground" : dir ? "text-foreground/85" : "text-muted-foreground")}>
                    {node.name}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AppWindow>
  );
}

function Lines({ lines }: { lines: TermLine[] }) {
  return lines.map((l, i) => (
    <div
      key={i}
      className={cn("lp-in", TONE[l.tone ?? "dim"])}
      style={{ "--lp-delay": `${l.tone === "cmd" ? 0 : 250 + i * 110}ms` } as React.CSSProperties}
    >
      {l.tone === "cmd" && <span className="text-brand">$ </span>}
      {l.text}
    </div>
  ));
}
