"use client";

import * as React from "react";
import {
  BotIcon,
  CheckIcon,
  ChevronDownIcon,
  FileCodeIcon,
  FileTextIcon,
  FolderIcon,
  GitBranchIcon,
  ShieldCheckIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { KIT_FILES, type KitFile } from "@/lib/guide/landing-story";
import { useScrollStep } from "./use-scroll-step";

/*
 * "What lands in your folder" — the kit, opened in an editor.
 *
 * One item per scroll step. On the left, each arrives and the one before it settles; on the
 * right, its file opens in a new tab and its contents type in, the tree lights the path, and the
 * status bar says what that file guarantees. Every file but the last is the template's own text;
 * the last is the page an agent writes on top, and it appears in the tree as a new file.
 *
 * Phones and reduced motion get the same five as cards, each with the head of its file.
 */

const STEP_VH = 34;

export function KitExplorer() {
  return (
    <section id="kit" className="relative scroll-mt-0 border-t border-border">
      <Pinned />
      <Stacked />
    </section>
  );
}

function Heading({ className }: { className?: string }) {
  return (
    <div className={className}>
      <h2 className="font-heading text-[clamp(1.85rem,3.4vw,2.9rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-balance">
        What lands in your folder.
      </h2>
      <p className="mt-4 max-w-md text-[15.5px] leading-relaxed text-muted-foreground">
        Not a template to fill in. A working app, with the rules written down where your agent reads
        them, and your product built on top.
      </p>
    </div>
  );
}

/* ─────────────────────────────────────── pinned ─────────────────────────────────────── */

function Pinned() {
  const ref = React.useRef<HTMLDivElement>(null);
  const step = Math.max(0, useScrollStep(ref, KIT_FILES.length));

  return (
    <div ref={ref} className="relative hidden lg:motion-safe:block" style={{ height: `${KIT_FILES.length * STEP_VH + 100}vh` }}>
      <div className="sticky top-0 flex h-svh items-center overflow-hidden">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,0.8fr)_minmax(0,1.35fr)] items-center gap-12 px-8 pt-16">
          <div className="flex h-[min(600px,76svh)] flex-col">
            <Heading />
            <ol className="mt-8 flex flex-col gap-2">
              {KIT_FILES.slice(0, step + 1).map((f, i) => (
                <Item key={f.id} file={f} index={i} state={i === step ? "active" : "done"} />
              ))}
            </ol>
          </div>
          <Editor step={step} />
        </div>
      </div>
    </div>
  );
}

function Item({ file, index, state }: { file: KitFile; index: number; state: "active" | "done" }) {
  const active = state === "active";
  return (
    <li
      className={cn(
        "lp-slide rounded-2xl border px-4 transition-[background-color,border-color,padding] duration-500",
        active
          ? "border-brand/40 bg-[color-mix(in_oklch,var(--brand)_10%,var(--card))] py-4"
          : "border-transparent py-2"
      )}
    >
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "grid size-6 shrink-0 place-items-center rounded-full font-mono text-[10.5px] transition-colors duration-500",
            active ? "bg-brand text-white shadow-[0_0_14px_var(--brand)]" : "bg-brand/15 text-brand"
          )}
        >
          {active ? String(index + 1).padStart(2, "0") : <CheckIcon className="size-3.5" />}
        </span>
        <span className={cn("font-heading text-[15.5px] font-semibold tracking-tight", !active && "text-foreground/70")}>
          {file.name}
        </span>
        <span className={cn("ml-auto truncate font-mono text-[11px]", active ? "text-brand" : "text-muted-foreground/60")}>
          {file.path.split("/").pop()}
        </span>
      </div>
      {/* The description only on the item being read; the ones above collapse to a line. */}
      <div
        className="grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]"
        style={{ gridTemplateRows: active ? "1fr" : "0fr", opacity: active ? 1 : 0 }}
      >
        <p className="min-h-0 overflow-hidden pt-1.5 pl-9 text-[13.5px] leading-relaxed text-muted-foreground">{file.body}</p>
      </div>
    </li>
  );
}

/* ─────────────────────────────────────── editor ─────────────────────────────────────── */

type TreeRow = { label: string; depth: number; dir?: boolean; file?: string };

/** The project tree the editor shows. `file` ties a row to the KIT_FILES entry that opens it. */
const TREE: TreeRow[] = [
  { label: "dabba", depth: 0, dir: true },
  { label: "AGENTS.md", depth: 1, file: "rules" },
  { label: "INITIALIZE.md", depth: 1 },
  { label: "plan.md", depth: 1 },
  { label: "docs", depth: 1, dir: true },
  { label: "guides", depth: 2, dir: true },
  { label: "checklists", depth: 2, dir: true },
  { label: "pre-launch.md", depth: 3, file: "guides" },
  { label: "security.md", depth: 3 },
  { label: "src", depth: 1, dir: true },
  { label: "app", depth: 2, dir: true },
  { label: "(app)/menu/page.tsx", depth: 3, file: "product" },
  { label: "features", depth: 2, dir: true },
  { label: "lib/db/supabase", depth: 2, dir: true },
  { label: "server.ts", depth: 3, file: "app" },
  { label: "supabase/migrations", depth: 1, dir: true },
  { label: "example_rls.sql", depth: 2, file: "infra" },
  { label: "eslint.config.mjs", depth: 1 },
];

function Editor({ step, className }: { step: number; className?: string }) {
  const open = KIT_FILES.slice(0, step + 1);
  const current = KIT_FILES[step];

  return (
    <div
      className={cn(
        "flex h-[min(600px,76svh)] flex-col overflow-hidden rounded-[1.35rem] border border-[oklch(1_0_0/10%)] bg-[oklch(0.14_0.01_262)] shadow-[0_40px_90px_-30px_oklch(0_0_0/85%)]",
        className
      )}
    >
      {/* title bar */}
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border bg-[oklch(0.12_0.01_262)] px-4 text-[12px]">
        <FolderIcon className="size-3.5 text-brand" />
        <span className="font-medium text-foreground/85">dabba</span>
        <span className="text-muted-foreground/60">— Tier 1 · Next.js + Supabase</span>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[11rem_minmax(0,1fr)]">
        {/* explorer */}
        <div className="min-h-0 overflow-hidden border-r border-border bg-[oklch(0.125_0.01_262)] py-3">
          <p className="px-4 pb-2 text-[10.5px] tracking-wide text-muted-foreground/70">Explorer</p>
          <ul className="flex flex-col">
            {TREE.map((row) => {
              // The agent's page is not in the kit; it appears once the agent has written it.
              if (row.file === "product" && step < KIT_FILES.length - 1) return null;
              const isCurrent = row.file === current.id;
              const opened = row.file && open.some((f) => f.id === row.file);
              return (
                <li
                  key={row.label}
                  className={cn(
                    "flex h-[22px] items-center gap-1.5 pr-3 text-[11.5px] whitespace-nowrap transition-colors duration-300",
                    isCurrent ? "bg-brand/15 text-foreground" : opened ? "text-foreground/80" : "text-muted-foreground/70",
                    row.file === "product" && "lp-in"
                  )}
                  style={{ paddingLeft: 12 + row.depth * 12 }}
                >
                  {row.dir ? (
                    <>
                      <ChevronDownIcon className="size-3 shrink-0 opacity-60" />
                      <FolderIcon className="size-3.5 shrink-0 text-brand/80" />
                    </>
                  ) : (
                    <>
                      <span className="w-3 shrink-0" />
                      <FileIcon path={row.label} />
                    </>
                  )}
                  <span className="truncate">{row.label}</span>
                  {row.file === "product" && <span className="ml-auto font-mono text-[10px] text-emerald-400">U</span>}
                </li>
              );
            })}
          </ul>
        </div>

        {/* tabs + code */}
        <div className="flex min-h-0 min-w-0 flex-col">
          <div className="flex h-9 shrink-0 items-stretch overflow-hidden border-b border-border bg-[oklch(0.125_0.01_262)]">
            {open.map((f) => {
              const active = f.id === current.id;
              return (
                <span
                  key={f.id}
                  className={cn(
                    "lp-in flex max-w-44 items-center gap-1.5 border-r border-border px-3 text-[11.5px] whitespace-nowrap",
                    // Older tabs give way as more open; the active one never shrinks out of view.
                    active
                      ? "shrink-0 border-t-2 border-t-brand bg-[oklch(0.14_0.01_262)] text-foreground"
                      : "min-w-16 shrink text-muted-foreground"
                  )}
                >
                  <FileIcon path={f.path} />
                  <span className="truncate">{f.path.split("/").pop()}</span>
                </span>
              );
            })}
          </div>

          <div className="flex h-8 shrink-0 items-center gap-2 px-4 font-mono text-[11px] text-muted-foreground/70">
            <span className="truncate">{current.path.split("/").join(" › ")}</span>
            {current.byAgent && (
              <span className="lp-pop ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-sans text-[10.5px] font-medium text-emerald-300">
                <BotIcon className="size-3" /> Written by your agent
              </span>
            )}
          </div>

          <Code key={current.id} file={current} className="min-h-0 flex-1 overflow-hidden pb-4" />
        </div>
      </div>

      {/* status bar */}
      <div className="flex h-7 shrink-0 items-center gap-4 border-t border-border bg-[color-mix(in_oklch,var(--brand)_22%,oklch(0.14_0.01_262))] px-4 text-[11px] text-foreground/85">
        <span className="inline-flex items-center gap-1.5">
          <GitBranchIcon className="size-3" /> main
        </span>
        <span className="text-foreground/60">{open.length} of {KIT_FILES.length} files open</span>
        <span key={current.id} className="lp-in ml-auto inline-flex items-center gap-1.5">
          <ShieldCheckIcon className="size-3" /> {current.status}
        </span>
      </div>
    </div>
  );
}

function FileIcon({ path }: { path: string }) {
  const code = /\.(tsx?|sql|mjs)$/.test(path);
  const Icon = code ? FileCodeIcon : FileTextIcon;
  return <Icon className={cn("size-3.5 shrink-0", code ? "text-sky-400/80" : "text-muted-foreground")} />;
}

/** The file's lines with numbers, each arriving a beat after the last. */
function Code({ file, className, limit }: { file: KitFile; className?: string; limit?: number }) {
  const lines = file.code.split("\n").slice(0, limit);
  return (
    <pre className={cn("font-mono text-[11.5px] leading-[1.7] xl:text-[12px]", className)}>
      {lines.map((line, i) => (
        <div key={i} className="lp-in flex" style={{ "--lp-delay": `${i * 40}ms` } as React.CSSProperties}>
          <span className="w-10 shrink-0 pr-3 text-right text-muted-foreground/35 select-none">{i + 1}</span>
          <span className="min-w-0 pr-4 break-words whitespace-pre-wrap">{highlight(line, file.lang)}</span>
        </div>
      ))}
    </pre>
  );
}

/* ──────────────────────────────── a small highlighter ──────────────────────────────── */

const KEYWORDS = {
  ts: /^(import|from|export|default|async|function|const|let|return|if|await|type|new)$/,
  sql: /^(create|table|index|on|alter|enable|row|level|security|policy|for|insert|to|with|check|select|references|not|null|default|primary|key|between|cascade|delete|public|authenticated)$/i,
  md: /^$/,
};

/** Just enough colour to read as code: comments, strings, keywords, tags. Not a parser. */
function highlight(line: string, lang: KitFile["lang"]): React.ReactNode {
  if (lang === "md") {
    if (line.startsWith("#")) return <span className="font-semibold text-foreground">{line}</span>;
    if (line.startsWith("|")) return <span className="text-sky-300/80">{line}</span>;
    const m = line.match(/^(\d+\.)(.*)$/);
    if (m)
      return (
        <>
          <span className="text-brand">{m[1]}</span>
          <span className="text-foreground/85">{m[2]}</span>
        </>
      );
    return <span className="text-foreground/85">{line.replace(/\*\*/g, "")}</span>;
  }

  const comment = lang === "sql" ? /^\s*--/ : /^\s*(\/\/|\/\*\*|\*)/;
  if (comment.test(line)) return <span className="text-muted-foreground/70 italic">{line}</span>;

  const parts = line.split(/("[^"]*"|'[^']*'|`[^`]*`|\/\/.*$|--.*$|<\/?[A-Z][A-Za-z]*|\b[A-Za-z_]+\b)/g);
  return parts.map((p, i) => {
    if (!p) return null;
    if (/^["'`]/.test(p)) return <span key={i} className="text-emerald-300">{p}</span>;
    if (p.startsWith("//") || p.startsWith("--")) return <span key={i} className="text-muted-foreground/70 italic">{p}</span>;
    if (/^<\/?[A-Z]/.test(p)) return <span key={i} className="text-sky-300">{p}</span>;
    if (KEYWORDS[lang].test(p)) return <span key={i} className="text-[oklch(0.75_0.14_300)]">{p}</span>;
    return <span key={i} className="text-foreground/85">{p}</span>;
  });
}

/* ─────────────────────────────────────── stacked ─────────────────────────────────────── */

function Stacked() {
  return (
    <div className="mx-auto w-full max-w-2xl px-5 py-24 md:px-8 lg:motion-safe:hidden">
      <Heading />
      <ol className="mt-10 flex flex-col gap-5">
        {KIT_FILES.map((f, i) => (
          <StackedItem key={f.id} file={f} index={i} />
        ))}
      </ol>
    </div>
  );
}

function StackedItem({ file, index }: { file: KitFile; index: number }) {
  const ref = React.useRef<HTMLLIElement>(null);
  const [seen, setSeen] = React.useState(false);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setSeen(true);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <li ref={ref} className={cn("transition-[opacity,translate] duration-700", seen ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0")}>
      <div className="flex items-center gap-3">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand font-mono text-[10.5px] text-white">
          {String(index + 1).padStart(2, "0")}
        </span>
        <span className="font-heading text-[16px] font-semibold tracking-tight">{file.name}</span>
      </div>
      <p className="mt-1.5 pl-9 text-[14px] leading-relaxed text-muted-foreground">{file.body}</p>
      <div className="mt-3 overflow-hidden rounded-2xl border border-[oklch(1_0_0/10%)] bg-[oklch(0.14_0.01_262)]">
        <div className="flex items-center gap-2 border-b border-border px-3.5 py-2 font-mono text-[11px] text-muted-foreground">
          <FileIcon path={file.path} />
          <span className="truncate">{file.path}</span>
          {file.byAgent && <span className="ml-auto shrink-0 font-sans text-[10.5px] text-emerald-300">by your agent</span>}
        </div>
        <div className="overflow-x-auto">{seen && <Code file={file} limit={9} className="py-2.5 text-[11px]" />}</div>
      </div>
    </li>
  );
}
