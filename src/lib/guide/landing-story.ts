/**
 * The landing page's scroll story, as data.
 *
 * Everything here is shown as the product's real output, so it is held to what the product
 * actually does:
 *
 *   - the plan uses plan.md's fields and only a Tier 1 kit (PLANNABLE_TIERS is [1]), and its
 *     "build now" avoids payments because Tier 1 kits carry no payments module;
 *   - the terminal lines are the ones `mesa-ai-cto` prints (src/commands/init.ts, lib/report.ts);
 *   - the file tree is the tier-1-nextjs-supabase template as `init` copies it;
 *   - the agent run follows the kit's AGENTS.md — plan first, RLS in the same migration — and its
 *     lint error is the exact message in the kit's eslint.config.mjs;
 *   - every gate names the kit file that enforces it.
 *
 * Change the kit and this goes stale silently. Check it against the template when you do.
 */

/* ─────────────────────────── the story: five chapters, twenty steps ─────────────────────────── */

export type Chapter = {
  id: "describe" | "think" | "plan" | "install" | "build";
  title: string;
  body: string;
  /** First global step of this chapter, inclusive. */
  from: number;
  /** First step of the next chapter. */
  to: number;
};

export const CHAPTERS: Chapter[] = [
  {
    id: "describe",
    title: "Say what you want to build.",
    body: "Plain English, the way you'd tell a co-founder. No spec, no jargon.",
    from: 0,
    to: 3,
  },
  {
    id: "think",
    title: "It thinks before it answers.",
    body: "It reasons through the idea, looks up what it doesn't know, and asks the one question that changes the build.",
    from: 3,
    to: 8,
  },
  {
    id: "plan",
    title: "Then it cuts the scope.",
    body: "What to build now, what waits, and what stays out of version one, on a stack it can actually install.",
    from: 8,
    to: 12,
  },
  {
    id: "install",
    title: "One command. A real project.",
    body: "doctor checks your machine. Then the kit lands: the structure, the rules, the guides and your plan.",
    from: 12,
    to: 15,
  },
  {
    id: "build",
    title: "Your agent builds inside the rules.",
    body: "Claude Code, Cursor or Codex reads AGENTS.md first. When it slips, the checks catch it before you do.",
    from: 15,
    to: 20,
  },
];

export const TOTAL_STEPS = 20;

/** The example idea, from the founder's first sentence to the plan. */
export const IDEA = {
  name: "dabba",
  session: "Dabba: office tiffin subscriptions",
  ask: "I want to run a tiffin subscription for office workers in Pune. They pick meals for the week and pay monthly.",
  reply:
    "Before any code: who pays, each employee or the company? If it's the company, you need two kinds of users on day one, and that doubles the build. Start with employees paying for themselves, and prove people are still ordering in week three.",
  answer: "Employees pay. One office to start, about forty people.",
};

/** What the advisor's reasoning shows while it works (think chapter). */
export const THOUGHTS = [
  "Who pays decides whether there are one or two kinds of user.",
  "Forty people at one office is a test, not a launch. Size it like one.",
];

export const RESEARCH = [
  { q: "How many office tiffin subscribers cancel in the first month?", sources: 4 },
  { q: "Order cut-off times for office lunch delivery in Pune", sources: 3 },
  { q: "UPI autopay limits for monthly subscriptions", sources: 3 },
];

export const PLAN = {
  title: "Dabba: office tiffin subscriptions",
  tier: "Tier 1 · Next.js + Supabase",
  days: 4,
  why: "Testing demand at one office. Live in days, cheap to throw away if it doesn't work.",
  now: [
    { feature: "Weekly menu and subscribe", why: "The whole reason anyone signs up." },
    { feature: "Skip a day before 10am", why: "Otherwise every missed lunch is a refund." },
    { feature: "The kitchen's daily count", why: "One number each morning, not a dashboard." },
  ],
  later: [
    { feature: "First month paid by UPI link", why: "Card billing waits until people renew." },
    { feature: "Company-paid plans", why: "Only once an office asks for one." },
  ],
  cut: ["Live delivery tracking", "Ratings and reviews"],
  milestone: "Twenty people at one office still ordering in week three.",
};

export type TermLine = { text: string; tone?: "cmd" | "ok" | "head" | "dim" };

export const DOCTOR: TermLine[] = [
  { text: "npx mesa-ai-cto doctor", tone: "cmd" },
  { text: "  Runtime", tone: "head" },
  { text: "    ✓ Node.js           v22.18.0", tone: "ok" },
  { text: "    ✓ npm               10.9.3", tone: "ok" },
  { text: "  Git", tone: "head" },
  { text: "    ✓ git               git version 2.50.0", tone: "ok" },
  { text: "  Ready to build.", tone: "dim" },
];

export const SCAFFOLD: TermLine[] = [
  { text: "npx mesa-ai-cto dabba --tier1 --token=••••", tone: "cmd" },
  { text: "  ✓ tier-1-nextjs-supabase scaffolded into dabba/", tone: "ok" },
  { text: "  ✓ plan.md written from your session", tone: "ok" },
  { text: "  ✓ progress linked to your dashboard", tone: "ok" },
  { text: "  ✓ dependencies installed", tone: "ok" },
  { text: "  Next: read INITIALIZE.md, then hand it to your agent.", tone: "dim" },
];

/** The project as it lands, depth-indented. `key` marks the files the story leans on. */
export const TREE: { name: string; depth: number; key?: boolean }[] = [
  { name: "dabba/", depth: 0 },
  { name: "AGENTS.md", depth: 1, key: true },
  { name: "plan.md", depth: 1, key: true },
  { name: "INITIALIZE.md", depth: 1 },
  { name: "docs/", depth: 1 },
  { name: "guides/  10 modules", depth: 2 },
  { name: "checklists/  3 gates", depth: 2 },
  { name: "supabase/migrations/", depth: 1 },
  { name: "src/", depth: 1 },
  { name: "app/  (auth) (app) api", depth: 2 },
  { name: "features/", depth: 2 },
  { name: "lib/db/supabase/", depth: 2 },
  { name: "components/ui/  61", depth: 2 },
  { name: "eslint.config.mjs", depth: 1 },
];

/* ──────────────────────────── the agent run (build chapter) ──────────────────────────── */

export type RunRow = {
  icon: "read" | "think" | "write" | "run" | "edit";
  label: string;
  chip: string;
  mono: boolean;
  detail: { text: string; tone?: "add" | "del" | "bad" | "good" }[];
  /** Global step at which this row appears. */
  at: number;
};

export const RUN_PROMPT = "Build the weekly menu from plan.md";

export const RUN: RunRow[] = [
  {
    icon: "read", label: "Read", chip: "AGENTS.md", mono: true, at: 15,
    detail: [
      { text: "Plan before code, then wait for approval." },
      { text: "Every table gets row level security in the same migration." },
    ],
  },
  {
    icon: "read", label: "Read", chip: "plan.md", mono: true, at: 15,
    detail: [{ text: "Build now: weekly menu and subscribe." }],
  },
  {
    icon: "think", label: "Thinking", chip: "Planning the menu tables…", mono: false, at: 16,
    detail: [
      { text: "Menus belong to the kitchen. Subscribers read, only the kitchen writes." },
      { text: "Paginate the menu list from the first version." },
    ],
  },
  {
    icon: "write", label: "Write 38 lines", chip: "0002_menus.sql", mono: true, at: 16,
    detail: [
      { text: "+ alter table menus enable row level security;", tone: "add" },
      { text: "+ create policy \"kitchen writes\" on menus for all …", tone: "add" },
    ],
  },
  {
    icon: "run", label: "Check", chip: "npm run check", mono: true, at: 17,
    detail: [
      { text: "✗ Import a feature through its barrel: @/features/<feature>", tone: "bad" },
      { text: "  src/app/(app)/menu/page.tsx:3" },
    ],
  },
  {
    icon: "edit", label: "Edit 1 line", chip: "menu/page.tsx", mono: true, at: 18,
    detail: [
      { text: "- import { useMenu } from \"@/features/menu/hooks/use-menu\"", tone: "del" },
      { text: "+ import { useMenu } from \"@/features/menu\"", tone: "add" },
    ],
  },
  {
    icon: "run", label: "Check", chip: "npm run check", mono: true, at: 18,
    detail: [
      { text: "✓ typecheck passed", tone: "good" },
      { text: "✓ lint passed", tone: "good" },
    ],
  },
];

export type RunDiff = { file: string; add: number; del: number; lines: { text: string; tone: "add" | "del" | "ctx" }[] };

export const RUN_DIFFS: RunDiff[] = [
  {
    file: "0002_menus.sql", add: 38, del: 0,
    lines: [
      { text: "create table menus (", tone: "add" },
      { text: "  id uuid primary key default gen_random_uuid(),", tone: "add" },
      { text: "  kitchen_id uuid not null references kitchens,", tone: "add" },
      { text: "alter table menus enable row level security;", tone: "add" },
      { text: "create index on menus (kitchen_id);", tone: "add" },
    ],
  },
  {
    file: "menu.service.ts", add: 24, del: 0,
    lines: [
      { text: "export async function listMenus(cursor?: string) {", tone: "add" },
      { text: "  const { data } = await api.get(\"/menus\", { cursor })", tone: "add" },
      { text: "  return data", tone: "add" },
    ],
  },
  {
    file: "menu/page.tsx", add: 52, del: 1,
    lines: [
      { text: "import { useMenu } from \"@/features/menu/hooks/use-menu\"", tone: "del" },
      { text: "import { useMenu } from \"@/features/menu\"", tone: "add" },
      { text: "if (isLoading) return <LoadingState />", tone: "ctx" },
      { text: "if (!data.length) return <EmptyState />", tone: "add" },
    ],
  },
];

export const RUN_DONE =
  "Weekly menu is built. Row level security is on, the list is paginated, and every check passes. Want to review it before the next part?";

/* ──────────────────────────────── the kit, in an editor ──────────────────────────────── */

export type KitFile = {
  id: string;
  /** The item on the left. */
  name: string;
  body: string;
  /** The file it opens, as the tree shows it. */
  path: string;
  lang: "md" | "ts" | "sql";
  /** The editor's status bar while this file is open. */
  status: string;
  /** Written by the founder's agent rather than shipped in the kit. */
  byAgent?: boolean;
  code: string;
};

/**
 * One file per item, in the order a founder meets them. Every excerpt but the last is copied
 * from the tier-1-nextjs-supabase template (trimmed, never reworded); the last is what an agent
 * writes on top, using the kit's own components and a hook from a feature barrel.
 */
export const KIT_FILES: KitFile[] = [
  {
    id: "rules",
    name: "The rules",
    body: "AGENTS.md, the conventions and the lint rules. Your agent reads them before it writes a line.",
    path: "AGENTS.md",
    lang: "md",
    status: "Read at the start of every session",
    code: `# AGENTS.md

**Read this file at the start of every session, before doing anything else.**

This file is the contract. Where this file and your instincts disagree, this file wins.
If you believe a rule here is wrong, say so and wait — do not quietly do it your way.

## Stack — exactly this, no substitutions

| Layer         | Choice                             | Not                          |
| Framework     | Next.js 16 App Router, TypeScript  | Pages Router, JavaScript     |
| Database      | Supabase Postgres                  | an ORM at runtime            |
| Authorization | Row Level Security policies        | checks in app code alone     |
| Server state  | TanStack Query v5                  | useEffect + fetch, SWR       |`,
  },
  {
    id: "guides",
    name: "Guides and checklists",
    body: "Ten step-by-step module guides, and three gates: before you build, before you launch, security.",
    path: "docs/checklists/pre-launch.md",
    lang: "md",
    status: "10 launch checks",
    code: `# Pre-launch checklist — Tier 1 · Next.js + Supabase

The gate between "works on my laptop" and "real people are using this".

## The ten launch checks

1. Every table has RLS enabled and a policy — checked against production.
2. The service-role key is not in the browser bundle.
3. A user cannot read another user's data — proved from two accounts.
4. The core loop works end to end, on production, as a brand-new user.
5. Nothing fake is left — no placeholder data, no hardcoded rows.
6. Every screen handles four states — loading, empty, error, loaded.
7. It works on a real phone, on mobile data.
8. Email arrives in a real inbox, from your domain.
9. You can restore yesterday's database.
10. Spend limits are set on Vercel and Supabase.`,
  },
  {
    id: "app",
    name: "A working app",
    body: "Sign-in, the API, three database clients and 61 components, already wired and building.",
    path: "src/lib/db/supabase/server.ts",
    lang: "ts",
    status: "Respects RLS",
    code: `/**
 * Supabase client for the SERVER — Server Components, Route Handlers.
 *
 * Uses the anon key plus the signed-in user's cookies, so every query runs AS
 * THAT USER and Row Level Security applies exactly as it does in the browser.
 *
 * Respects RLS. Never import this into a Client Component.
 */
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  // \`cookies()\` is async in Next 16.
  const cookieStore = await cookies();
  const { url, anonKey } = supabaseConfig();

  return createServerClient<Database>(url, anonKey, { cookies: { … } });
}`,
  },
  {
    id: "infra",
    name: "Supabase and Vercel",
    body: "Postgres with row level security, file storage and deploys, set up step by step in INITIALIZE.md.",
    path: "supabase/migrations/example_rls.sql",
    lang: "sql",
    status: "Row level security: on",
    code: `-- The ONE pattern that matters in this stack: a table and its
-- Row Level Security policies, created in the SAME migration.

create table public.posts (
  id          uuid primary key default gen_random_uuid(),
  author_id   uuid not null references auth.users (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 200),
  created_at  timestamptz not null default now()
);

-- Every foreign key gets an index.
create index posts_author_id_idx on public.posts (author_id);

alter table public.posts enable row level security;

create policy "posts_insert_own"
  on public.posts for insert to authenticated
  with check (author_id = (select auth.uid()));`,
  },
  {
    id: "product",
    name: "Your product",
    body: "What your agent builds on top of all that: Dabba's menus, subscriptions and the kitchen's count.",
    path: "src/app/(app)/menu/page.tsx",
    lang: "ts",
    status: "npm run check ✓",
    byAgent: true,
    code: `"use client";

import { useMenus, WeeklyMenu } from "@/features/menu";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/state-views";

// Every screen handles four states: loading, empty, error, loaded.
export default function MenuPage() {
  const { data, error, isLoading, refetch } = useMenus();

  if (isLoading) return <LoadingState label="Loading this week's menu" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (!data.items.length) return <EmptyState title="No menu yet this week" />;

  return <WeeklyMenu items={data.items} nextCursor={data.nextCursor} />;
}`,
  },
];

/* ──────────────────────────── same AI, different foundation ──────────────────────────── */

export const GATES = [
  { id: "rules", name: "AGENTS.md rules", when: "While it writes" },
  { id: "check", name: "npm run check", when: "Before it's done" },
  { id: "prelaunch", name: "Pre-launch gate", when: "Before real users" },
  { id: "security", name: "Security gate", when: "Before launch" },
] as const;

export type GateId = (typeof GATES)[number]["id"];

export const MISTAKES: {
  id: string;
  name: string;
  /** What happens on a blank project, once it reaches real users. */
  incident: string;
  gate: GateId;
  /** What the gate does about it. */
  caught: string;
  source: string;
  /** What the workflow log shows as the item that ran into the gate. */
  input: string;
}[] = [
  {
    id: "rls",
    name: "A table with no access rules",
    incident: "Any visitor can read every customer's orders from their browser.",
    gate: "rules",
    caught: "A new table isn't done until its row level security policies are in the same migration.",
    source: "AGENTS.md",
    input: "create table menus (id uuid primary key, kitchen_id uuid …);",
  },
  {
    id: "paginate",
    name: "A list that loads every row",
    incident: "Instant with fifty orders. Times out the week it gets busy.",
    gate: "rules",
    caught: "Every list is paginated from the first version, and every foreign key gets an index.",
    source: "AGENTS.md",
    input: "select * from orders order by created_at desc;",
  },
  {
    id: "structure",
    name: "Code in the wrong place",
    incident: "Every feature ends up built a different way, and fixes start breaking other screens.",
    gate: "check",
    caught: "Lint rules flag an import that skips a feature's front door or reaches into server code.",
    source: "eslint.config.mjs",
    input: 'import { useMenu } from "@/features/menu/hooks/use-menu"',
  },
  {
    id: "fake",
    name: "Sample data left on a screen",
    incident: "A customer asks why the numbers on their dashboard never change.",
    gate: "prelaunch",
    caught: "The launch check searches the code for placeholder data and hardcoded rows.",
    source: "checklists/pre-launch.md",
    input: 'const orders = [{ id: 1, customer: "John Doe", total: 1200 }]',
  },
  {
    id: "bill",
    name: "No spend limit",
    incident: "One runaway loop, and nothing capping the invoice.",
    gate: "prelaunch",
    caught: "Spend limits on Vercel and Supabase, set before you build and checked before launch.",
    source: "checklists/pre-launch.md",
    input: "vercel spend limit: none · supabase spend cap: off",
  },
  {
    id: "key",
    name: "The admin key in the browser",
    incident: "Anyone who opens developer tools gets full access to your database.",
    gate: "security",
    caught: "The admin client is server-only, and a check searches the built app for the key.",
    source: "checklists/security.md",
    input: "NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOi…",
  },
];

/** What finally reaches your users once every gate has passed it. */
export const CLEAN_ITEM = "Weekly menu and subscribe";
