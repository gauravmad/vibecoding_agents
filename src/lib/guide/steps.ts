export type StepStatus = "done" | "current" | "todo";

export type Step = {
  num: string;
  title: string;
  desc: string;
  time: string;
  status: StepStatus;
  href?: string;
  command?: string;
};

/**
 * The build path — the playbook's spine. Demo state: founder has chosen
 * Tier 1 and is about to scaffold.
 */
export const STEPS: Step[] = [
  {
    num: "00",
    title: "Install your toolkit",
    desc: "Node, Git, VS Code, an AI coding agent — plus GitHub, Vercel, and Supabase accounts. Once, forever.",
    time: "45–90 min",
    status: "done",
  },
  {
    num: "01",
    title: "Answer the 6 questions",
    desc: "What you're building, for whom, and the one thing it must do — answered before any code exists.",
    time: "one evening",
    status: "done",
  },
  {
    num: "02",
    title: "Choose your tier",
    desc: "The 30-second decision tree. Build one tier below where your ego says.",
    time: "10 min",
    status: "done",
    href: "/dashboard/tiers",
  },
  {
    num: "03",
    title: "Scaffold the boilerplate",
    desc: "One command installs your tier's codebase, the module cards, and the AGENTS.md brief for your agent.",
    time: "5 min",
    status: "current",
    command: "npx create-vibe-app --tier 1",
  },
  {
    num: "04",
    title: "Wire modules, one at a time",
    desc: "Open a module card, hand its brief to your agent, check the 'done when' list. Then the next one.",
    time: "days, not months",
    status: "todo",
    href: "/dashboard/modules",
  },
  {
    num: "05",
    title: "Pass the launch gates",
    desc: "Pre-build, security, pre-launch. Gates you pass through — not documents you file away.",
    time: "half a day",
    status: "todo",
    href: "/dashboard/gates",
  },
  {
    num: "06",
    title: "Launch — and stay on tier",
    desc: "Ship it. Move up only when a graduation checkbox forces you, never because it feels small.",
    time: "ongoing",
    status: "todo",
  },
];

export const CURRENT_TIER = { code: "TIER 1", name: "MVP" };

export function stepProgress() {
  const done = STEPS.filter((s) => s.status === "done").length;
  return { done, total: STEPS.length, pct: Math.round((done / STEPS.length) * 100) };
}
