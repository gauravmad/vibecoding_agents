export type GateItem = {
  id: string;
  label: string;
  /** pre-checked in the demo */
  done: boolean;
};

export type Gate = {
  num: string;
  slug: string;
  name: string;
  desc: string;
  warning?: string;
  items: GateItem[];
};

export const GATES: Gate[] = [
  {
    num: "GATE 01",
    slug: "pre-build",
    name: "Pre-build",
    desc: "Before you write line one. Ten minutes here saves ten days later.",
    items: [
      { id: "pb-1", label: "The product fits in one sentence a stranger understands", done: true },
      { id: "pb-2", label: "The 6 questions are answered and written down", done: true },
      { id: "pb-3", label: "Tier chosen — one below where your ego says", done: true },
      { id: "pb-4", label: "GitHub repo + hosting + database accounts exist", done: true },
      { id: "pb-5", label: "AGENTS.md brief written for your coding agent", done: true },
      { id: "pb-6", label: "Module list picked — and nothing more", done: true },
    ],
  },
  {
    num: "GATE 02",
    slug: "security",
    name: "Security",
    desc: "Non-negotiable. Do not skip. Read it twice.",
    warning:
      "AI agents optimise for 'looks done'. This gate is where you catch what that hides.",
    items: [
      { id: "se-1", label: "No secrets in the repo — .env only, and .env is gitignored", done: true },
      { id: "se-2", label: "Row-level security / ownership checks on every table", done: true },
      { id: "se-3", label: "Every private route checks auth on the server", done: true },
      { id: "se-4", label: "Public endpoints are rate-limited", done: true },
      { id: "se-5", label: "All input is validated on the server, not just in forms", done: true },
      { id: "se-6", label: "Backups are on — and you restored one, once", done: false },
      { id: "se-7", label: "Dependency audit runs clean", done: false },
    ],
  },
  {
    num: "GATE 03",
    slug: "pre-launch",
    name: "Pre-launch",
    desc: "The gate between 'works on my laptop' and 'live'.",
    items: [
      { id: "pl-1", label: "Custom domain with HTTPS", done: true },
      { id: "pl-2", label: "Production env vars set — not copies of dev", done: true },
      { id: "pl-3", label: "Error pages and empty states everywhere", done: true },
      { id: "pl-4", label: "Error tracking + uptime monitor are live", done: false },
      { id: "pl-5", label: "Seed and demo data removed from production", done: false },
      { id: "pl-6", label: "Privacy policy and terms pages exist", done: false },
      { id: "pl-7", label: "Rollback plan written down — and practiced once", done: false },
    ],
  },
];
