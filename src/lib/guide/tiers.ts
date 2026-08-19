export type Tier = {
  id: 0 | 1 | 2 | 3;
  code: string;
  name: string;
  tagline: string;
  users: string;
  time: string;
  /** the traditional route, for the landing comparison */
  usual: string;
  /** the playbook route, for the landing comparison */
  fast: string;
  cost: string;
  blurb: string;
  stack: { module: string; choice: string }[];
  graduate: string[];
  command: string;
};

export const TIERS: Tier[] = [
  {
    id: 0,
    code: "TIER 0",
    name: "Validate",
    tagline: "A site, not an app",
    users: "Visitors",
    time: "1–3 days",
    usual: "1–3 days",
    fast: "~30 minutes",
    cost: "$0/mo",
    blurb:
      "A landing page that explains the product and collects emails. 100 signups means build it. Four means you just saved three months — the highest-return three days in software.",
    stack: [
      { module: "Frontend", choice: "Next.js + Tailwind + shadcn/ui" },
      { module: "Forms", choice: "Tally · Google Sheet · Resend" },
      { module: "Deploy", choice: "Vercel" },
    ],
    graduate: ["People are asking when they can actually use it."],
    command: "npx create-vibe-app --tier 0",
  },
  {
    id: 1,
    code: "TIER 1",
    name: "MVP",
    tagline: "One codebase. One deploy. One git push.",
    users: "0 → 100",
    time: "1–3 weeks",
    usual: "3–6 weeks",
    fast: "2–4 hours",
    cost: "$0–25/mo",
    blurb:
      "A complete, launchable product — thousands of real businesses run on exactly this stack. No separate backend, nothing you don't need at 100 users.",
    stack: [
      { module: "Frontend", choice: "Next.js — App Router, TypeScript" },
      { module: "UI", choice: "shadcn/ui + Tailwind" },
      { module: "Backend", choice: "Next.js Route Handlers (same project)" },
      { module: "Database", choice: "Supabase — managed Postgres" },
      { module: "Auth", choice: "Supabase Auth — email + Google" },
      { module: "Files", choice: "Supabase Storage" },
      { module: "Deploy", choice: "Vercel" },
    ],
    graduate: [
      "Money is moving through it.",
      "A data leak would be an incident, not an embarrassment.",
      "You need work that outlives a request, or a mobile app.",
    ],
    command: "npx create-vibe-app --tier 1",
  },
  {
    id: 2,
    code: "TIER 2",
    name: "SaaS",
    tagline: "The backend moves into its own service.",
    users: "100 → 5,000",
    time: "1–3 months",
    usual: "3–5 months",
    fast: "1–2 days",
    cost: "$50–300/mo",
    blurb:
      "People pay you, and downtime costs money. The single most important architectural decision in the guide: business logic gets its own home, and your API becomes reusable.",
    stack: [
      { module: "Backend", choice: "Node + Express + TypeScript, own deploy" },
      { module: "DB access", choice: "Prisma migrations + Kysely typed SQL" },
      { module: "Caching", choice: "TanStack Query — dashboards feel instant" },
      { module: "Storage", choice: "S3 / GCS with signed URLs" },
      { module: "Email", choice: "Resend or AWS SES" },
      { module: "Payments", choice: "Stripe / Razorpay" },
      { module: "Errors", choice: "Sentry" },
    ],
    graduate: [
      "Three or more kinds of user with different permissions.",
      "Work must happen on a schedule with nobody watching.",
      "You need push notifications to a phone.",
    ],
    command: "npx create-vibe-app --tier 2",
  },
  {
    id: 3,
    code: "TIER 3",
    name: "Platform",
    tagline: "The whole playbook, applied.",
    users: "1,000 → ∞",
    time: "3–12 months",
    usual: "9–12 months",
    fast: "4–5 days",
    cost: "$300–2,000/mo",
    blurb:
      "The product is the business. Multiple user roles, scoped permissions, an admin console, background jobs, push + PWA, and an audit trail — the full module list, wired together and running in production.",
    stack: [
      { module: "RBAC", choice: "requireAuth → requireRole → requireResourceAccess" },
      { module: "Admin console", choice: "Own route group, nav and theming" },
      { module: "Background jobs", choice: "Scheduled sync · bulk mail · reports" },
      { module: "Push + PWA", choice: "Installable, no app store needed" },
      { module: "Observability", choice: "Structured logs + audit trail" },
      { module: "AI features", choice: "Only if core — never decoration" },
    ],
    graduate: ["This is the top. From here, you scale it — you don't rebuild it."],
    command: "npx create-vibe-app --tier 3",
  },
];
