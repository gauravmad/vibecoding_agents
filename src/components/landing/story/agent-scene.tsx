"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { FileTextIcon, PencilLineIcon, SparklesIcon, SquareTerminalIcon, TerminalIcon } from "lucide-react";
import { SiClaude } from "react-icons/si";

import { cn } from "@/lib/utils";
import { RUN, RUN_DIFFS, RUN_DONE, RUN_PROMPT, type RunDiff, type RunRow } from "@/lib/guide/landing-story";
import { ThinkingShimmer } from "@/components/agents/loading-states/thinking-shimmer";
import { AppWindow } from "./app-window";

/*
 * The build chapter (steps 15–19): a coding agent at work inside the kit.
 *
 * Tool-call rows with inline chips, then file-diff chips summarising the edits — the shape of a
 * real agent transcript. Adapted from the founder's ToolChips reference with three changes:
 * scroll step drives it instead of a timer; the row being worked on opens itself (the page asks
 * for no clicks), earlier rows fold away; and the palette is this theme's tokens.
 *
 * The run is honest to the kit: it reads AGENTS.md first, puts RLS in the same migration, and
 * the check it fails prints the kit's own lint message.
 */

const ICONS: Record<RunRow["icon"], typeof FileTextIcon> = {
  read: FileTextIcon,
  think: SparklesIcon,
  write: PencilLineIcon,
  edit: PencilLineIcon,
  run: SquareTerminalIcon,
};

const DETAIL_TONE = {
  add: "text-emerald-400",
  del: "text-rose-400",
  bad: "text-rose-400",
  good: "text-emerald-400",
} as const;

export function AgentScene({ step }: { step: number }) {
  const rows = RUN.filter((r) => r.at <= step);
  const done = step >= 19;
  const calls = rows.filter((r) => r.icon !== "think").length;

  return (
    <AppWindow
      className="h-full"
      icon={<SiClaude aria-hidden className="size-3.5 text-[#d97757]" />}
      title="Claude Code"
      meta="~/projects/dabba"
      bodyClassName="flex flex-col"
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-5 pt-5 pb-4">
        <div className="flex items-start gap-2.5 rounded-xl bg-secondary/70 px-3.5 py-2.5 text-[13px]">
          <span className="text-brand">›</span>
          <span>{RUN_PROMPT}</span>
        </div>

        <div className="mt-4 flex items-center gap-1.5 text-[12px] text-muted-foreground">
          {done ? (
            <span className="tabular-nums">
              Worked for 48s · {calls} tool calls
            </span>
          ) : (
            <ThinkingShimmer className="text-[12px]">Working…</ThinkingShimmer>
          )}
        </div>

        <div className="mt-2 flex flex-col gap-0.5">
          {rows.map((row, i) => (
            <Row key={`${row.chip}-${i}`} row={row} open={!done && row.at === step} />
          ))}
        </div>

        {done && <DiffChips />}
        {done && (
          <p className="lp-in mt-4 text-[13px] leading-relaxed text-foreground/90" style={{ "--lp-delay": "350ms" } as React.CSSProperties}>
            {RUN_DONE}
          </p>
        )}
      </div>

      <div className="flex h-10 shrink-0 items-center gap-2 border-t border-border px-5 font-mono text-[11px] text-muted-foreground">
        <TerminalIcon className="size-3.5" />
        {done ? "✓ npm run check" : "running in dabba/"}
      </div>
    </AppWindow>
  );
}

function Row({ row, open }: { row: RunRow; open: boolean }) {
  const Icon = ICONS[row.icon];
  const failed = row.detail.some((d) => d.tone === "bad");
  return (
    <div className="lp-in">
      <div className="flex h-7 min-w-0 items-center gap-2">
        <Icon className={cn("size-3.5 shrink-0", failed ? "text-rose-400" : "text-muted-foreground")} />
        <span className="shrink-0 text-[12.5px] font-medium text-foreground/90">{row.label}</span>
        <span
          className={cn(
            "inline-flex h-5.5 min-w-0 items-center truncate rounded-md bg-muted px-1.5 text-[11.5px] text-muted-foreground ring-1 ring-border",
            row.mono && "font-mono"
          )}
        >
          {row.chip}
        </span>
      </div>

      {/* grid-rows 0fr → 1fr: height animates to the content's real size with no measuring. */}
      <div
        className="grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]"
        style={{ gridTemplateRows: open ? "1fr" : "0fr", opacity: open ? 1 : 0 }}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="mt-0.5 mb-1.5 ml-1.5 flex flex-col gap-0.5 border-l border-border py-0.5 pl-3.5">
            {row.detail.map((line) => (
              <span
                key={line.text}
                className={cn(
                  "truncate text-[11.5px] leading-[1.65]",
                  row.mono ? "font-mono" : "",
                  line.tone ? DETAIL_TONE[line.tone] : "text-muted-foreground"
                )}
              >
                {line.text}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

type Preview = { diff: RunDiff; x: number; top?: number; bottom?: number };

function DiffChips() {
  const [preview, setPreview] = React.useState<Preview | null>(null);

  // Rendered in a body portal: the window clips its overflow, and the stage above it is
  // transformed, which would redefine what `position: fixed` is relative to.
  const open = (diff: RunDiff) => (e: React.SyntheticEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const height = 40 + diff.lines.length * 20;
    const below = rect.bottom + 6 + height <= window.innerHeight - 12;
    setPreview({
      diff,
      x: Math.max(12, Math.min(rect.left, window.innerWidth - 320)),
      ...(below ? { top: rect.bottom + 6 } : { bottom: window.innerHeight - rect.top + 6 }),
    });
  };
  const close = (diff: RunDiff) => () => setPreview((p) => (p?.diff.file === diff.file ? null : p));

  return (
    <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
      {RUN_DIFFS.map((d, i) => (
        <button
          key={d.file}
          type="button"
          aria-label={`Changes to ${d.file}`}
          onMouseEnter={open(d)}
          onMouseLeave={close(d)}
          onFocus={open(d)}
          onBlur={close(d)}
          className="lp-pop inline-flex h-7 items-center gap-2 rounded-md bg-secondary px-2 font-mono text-[11.5px] text-foreground ring-1 ring-border transition-colors hover:bg-accent"
          style={{ "--lp-delay": `${i * 80}ms` } as React.CSSProperties}
        >
          <span className="truncate">{d.file}</span>
          <span className="text-emerald-400 tabular-nums">+{d.add}</span>
          {d.del > 0 && <span className="text-rose-400 tabular-nums">−{d.del}</span>}
        </button>
      ))}

      {preview &&
        createPortal(
          <div
            className="vc lp-pop fixed z-50 w-76 overflow-hidden rounded-xl bg-card shadow-2xl ring-1 ring-border"
            style={{ left: preview.x, top: preview.top, bottom: preview.bottom }}
          >
            <div className="flex items-center justify-between border-b border-border px-3 py-1.5 font-mono text-[11px]">
              <span className="truncate text-muted-foreground">{preview.diff.file}</span>
              <span className="tabular-nums">
                <span className="text-emerald-400">+{preview.diff.add}</span>
                {preview.diff.del > 0 && <span className="text-rose-400"> −{preview.diff.del}</span>}
              </span>
            </div>
            <div className="py-1 font-mono text-[11px] leading-[1.8]">
              {preview.diff.lines.map((line, i) => (
                <div
                  key={i}
                  className={cn(
                    "flex gap-2 px-3 whitespace-pre",
                    line.tone === "add" && "bg-emerald-400/10 text-emerald-300",
                    line.tone === "del" && "bg-rose-400/10 text-rose-300",
                    line.tone === "ctx" && "text-muted-foreground"
                  )}
                >
                  <span className="w-3 shrink-0 select-none">{line.tone === "add" ? "+" : line.tone === "del" ? "−" : " "}</span>
                  <span className="min-w-0 truncate">{line.text}</span>
                </div>
              ))}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
