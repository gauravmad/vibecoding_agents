export type ChatSuggestion = {
  title: string;
  hint: string;
  prompt: string;
};

export const SUGGESTIONS: ChatSuggestion[] = [
  {
    title: "Which tier should I start on?",
    hint: "the 30-second decision tree",
    prompt: "Which tier should I start on?",
  },
  {
    title: "Explain the payments module",
    hint: "webhooks, checkout, test cards",
    prompt: "Explain the payments module",
  },
  {
    title: "What's inside the security gate?",
    hint: "the checklist you can't skip",
    prompt: "What's inside the security gate?",
  },
  {
    title: "Write my first agent brief",
    hint: "the 6 questions, filled in",
    prompt: "Help me write my first agent brief",
  },
];

type DemoAnswer = {
  keywords: string[];
  answer: string;
};

const ANSWERS: DemoAnswer[] = [
  {
    keywords: ["tier", "start", "which", "scale"],
    answer:
      "Quick version of the decision tree:\n\n1. Does anyone log in? No → Tier 0 — a landing page that collects emails.\n2. Logging in, but not charging yet → Tier 1 (MVP): Next.js + shadcn/ui + Supabase + Vercel. One codebase, one deploy.\n3. Charging money today → Tier 2 (SaaS): the backend moves into its own Node/Express service.\n4. Three or more kinds of user, or scoped permissions → Tier 3 (Platform).\n\nThe rule that saves founders: build one tier below where your ego says. You can always move up — the graduation checklists tell you exactly when.\n\nWant me to walk your product through the tree? Tell me what it does in one sentence.",
  },
  {
    keywords: ["payment", "stripe", "razorpay", "money", "checkout"],
    answer:
      "Module 08 — Payments, the honest version:\n\nThe one rule: never trust the browser to tell you someone paid. The provider's webhook — with its signature verified — is what marks an order paid. Everything else is UI.\n\nBy tier:\n· Tier 1 — use payment links. Zero code, good enough to validate.\n· Tier 2 — Stripe or Razorpay checkout + a webhook endpoint that verifies signatures.\n· Tier 3 — subscriptions, invoices, reconciliation.\n\nSay this to your agent: \"Integrate checkout with a webhook endpoint that verifies the provider's signature before marking anything paid. Test with the provider's test cards.\"\n\nDone when: orders are marked paid only by the verified webhook, and you've completed one full test-mode purchase end to end.",
  },
  {
    keywords: ["security", "gate", "checklist", "safe", "leak"],
    answer:
      "Gate 02 — Security. Non-negotiable, and the reason this playbook exists: AI agents optimise for 'looks done', and this gate catches what that hides.\n\nThe checklist:\n· No secrets in the repo — .env only, and .env is gitignored\n· Row-level security / ownership checks on every table\n· Every private route checks auth on the server\n· Public endpoints are rate-limited\n· All input validated on the server, not just in forms\n· Backups on — and you've restored one, once\n· Dependency audit runs clean\n\nRun it before launch, and again any time your agent touches auth or the database. It's in the playbook under Launch gates.",
  },
  {
    keywords: ["brief", "agent", "prompt", "6 questions", "six questions", "write"],
    answer:
      "Your first brief is the 6 questions, answered in plain English. Fill these in:\n\n1. What is it? One sentence a stranger understands.\n2. Who is it for? A person you could name, not 'everyone'.\n3. The one thing it must do — the action that, if it fails, the product is pointless.\n4. What does 'working' look like in 30 days?\n5. What are you NOT building? (List three tempting things.)\n6. Which tier? (One below your ego.)\n\nPaste the answers at the top of AGENTS.md in your repo. Every prompt your agent ever gets is now smarter, because it knows what you're building and — just as important — what you're not.",
  },
  {
    keywords: ["auth", "login", "oauth", "google"],
    answer:
      "Module 04 — Auth. The rule: never hand-roll it. Not once, not ever.\n\n· Tier 1 — Supabase Auth with email/password + Google sign-in. An afternoon of work.\n· Tier 2 — Supabase Auth still fine, or self-issued JWT if the backend is separate.\n· Tier 3 — JWT + role-based access with scoped permissions.\n\nAdd a roles column on day one even with a single role — it's free now and painful later.\n\nDone when: logged-out users can't reach private pages or APIs, one user can never read another's data, and password reset actually works because you tested it.",
  },
  {
    keywords: ["database", "postgres", "supabase", "schema", "migration"],
    answer:
      "Module 03 — Database. Postgres, always; managed (Supabase) to start.\n\nThe discipline that matters: schema changes happen only through migration files in your repo — never by clicking around a dashboard. That way your agent, your git history, and production always agree.\n\nEvery table gets created_at and updated_at. Row-level security goes on before anything ships.\n\nDone when: the schema exists only as migrations, RLS or ownership checks are on, and you've restored a backup at least once — a backup you've never restored is a hope, not a backup.",
  },
];

export const FALLBACK_ANSWER =
  "Good question. In this demo I answer from a small canned set — the installed playbook wires this chat to the full guide: every tier, all 14 module cards, the gates, and your own brief.\n\nTry one of these:\n· \"Which tier should I start on?\"\n· \"Explain the payments module\"\n· \"What's inside the security gate?\"\n· \"Help me write my first agent brief\"";

export function findAnswer(input: string): string {
  const text = input.toLowerCase();
  let best: { score: number; answer: string } | null = null;
  for (const candidate of ANSWERS) {
    const score = candidate.keywords.filter((k) => text.includes(k)).length;
    if (score > 0 && (!best || score > best.score)) {
      best = { score, answer: candidate.answer };
    }
  }
  return best?.answer ?? FALLBACK_ANSWER;
}
