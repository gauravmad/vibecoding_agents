export type PlanAttachment = {
  kind: "plan";
  title: string;
  tier: string;
  timeline: string;
  cost: string;
  buildNow: { module: string; note: string }[];
  notInV1: { item: string; instead: string }[];
  command?: string;
};

export type CompareAttachment = {
  kind: "compare";
  title: string;
  leftLabel: string;
  rightLabel: string;
  rows: { label: string; traditional: string; playbook: string }[];
  verdict?: string;
};

export type ChatAttachment = PlanAttachment | CompareAttachment;

export type SessionMessage = {
  role: "user" | "assistant";
  content: string;
  attachment?: ChatAttachment;
};

export type ChatSession = {
  id: string;
  title: string;
  tier: string;
  hint: string;
  messages: SessionMessage[];
};

export const SESSIONS: ChatSession[] = [
  {
    id: "first-version",
    title: "Tutoring marketplace — first version",
    tier: "TIER 1",
    hint: "raw idea → build-ready plan",
    messages: [
      {
        role: "user",
        content:
          "I want to build a marketplace where parents find verified tutors for their kids. Tutors set their own rates. I want reviews, in-app chat, video calls, online payments, and a mobile app.",
      },
      {
        role: "assistant",
        content:
          "Good idea — and a classic case of Tier-3 ambition on day one. Let's find the one thing first.\n\nThe one thing this product must do: a parent finds a tutor and books a session. If that works, you have a business. Nothing else on your list matters until it does.\n\nHere's the first version I'd actually ship:",
        attachment: {
          kind: "plan",
          title: "TutorMatch — first version",
          tier: "TIER 1",
          timeline: "2–3 weeks",
          cost: "$0–25/mo",
          buildNow: [
            { module: "Tutor profiles + search", note: "modules 01 · 03 — the core loop" },
            { module: "Booking request flow", note: "module 05 — request → accept → confirmed" },
            { module: "Email + Google login", note: "module 04 — parents and tutors, one role field" },
            { module: "Booking notifications", note: "module 07 lite — email, not in-app chat" },
            { module: "Reviews after sessions", note: "simple stars + text, owner-only edit" },
          ],
          notInV1: [
            { item: "In-app chat", instead: "a WhatsApp link on the profile" },
            { item: "Video calls", instead: "tutors paste their own Meet link" },
            { item: "Online payments", instead: "tutors collect directly — Razorpay at Tier 2" },
            { item: "Mobile app", instead: "the web app already works on phones" },
          ],
          command: "npx create-vibe-app tutormatch --tier 1",
        },
      },
      { role: "user", content: "Okay that hurts but makes sense. When do I add payments?" },
      {
        role: "assistant",
        content:
          "When bookings happen weekly and tutors ask for it — that's the Tier-2 graduation checkbox 'money is moving through it', ticked by real behaviour instead of hope.\n\nWhen you get there, module 08's card is ready: checkout + a webhook that verifies signatures before anything is marked paid. Until then, every day spent on a payment flow is a day the core loop goes unproven.",
      },
    ],
  },
  {
    id: "traditional-vs-playbook",
    title: "Agency quote vs playbook launch",
    tier: "COMPARE",
    hint: "₹12L / 4 months — or this",
    messages: [
      {
        role: "user",
        content:
          "Be honest — how is this different from hiring an agency? I got quoted ₹12 lakh and 4 months for my product.",
      },
      {
        role: "assistant",
        content:
          "That quote is normal agency pricing for a Tier-2 scope — it's not a scam, it's just a different trade. Here's the same product, built both ways:",
        attachment: {
          kind: "compare",
          title: "Same Tier-1/2 product, two ways to build it",
          leftLabel: "TRADITIONAL BUILD",
          rightLabel: "PLAYBOOK LAUNCH",
          rows: [
            {
              label: "First working version",
              traditional: "3–6 months",
              playbook: "Days — weeks with polish",
            },
            {
              label: "Cost to launch",
              traditional: "₹8–40L / $10–50k",
              playbook: "$0–25/mo infra + an agent plan",
            },
            {
              label: "Who writes the code",
              traditional: "Their developers",
              playbook: "Your AI agent, guided by module cards",
            },
            {
              label: "Changes after launch",
              traditional: "Change request → invoice → wait",
              playbook: "You brief the agent — same day",
            },
            {
              label: "Code ownership",
              traditional: "Negotiated. Often theirs.",
              playbook: "Yours, in your GitHub, from commit one",
            },
            {
              label: "Quality control",
              traditional: "Trust their QA",
              playbook: "3 launch gates you run yourself",
            },
          ],
          verdict:
            "Speed and ownership become yours. So does the discipline — that's what the gates are for.",
        },
      },
      { role: "user", content: "So what's the catch?" },
      {
        role: "assistant",
        content:
          "The catch: you are the CTO now.\n\n· 30–60 minutes a day of briefing, reviewing, and deciding — the playbook tells you what to look at, but you have to look.\n· The gates are non-negotiable. Skip the security checklist and you'll ship the leak yourself.\n· AI agents confidently hand you broken things. The playbook exists to catch that — it only works if you run it.\n\nAn agency sells you certainty on a timeline. The playbook gives you speed and ownership, and asks for discipline in return. Both are honest deals — they're just different ones.",
      },
    ],
  },
  {
    id: "tier2-readiness",
    title: "Am I ready for Tier 2?",
    tier: "TIER 2",
    hint: "40 paying users, manual everything",
    messages: [
      {
        role: "user",
        content:
          "I launched my meal-prep subscription site on Tier 1 six weeks ago. 40 paying customers via UPI transfers, and I email them manually every week. Should I move to Tier 2?",
      },
      {
        role: "assistant",
        content:
          "Congratulations — 40 paying customers means the product is proven. Let's run the graduation checklist honestly instead of by feel:\n\n✓ Money is moving through it — 40 manual UPI subscriptions is money, and the manual part is costing you hours.\n✓ A data leak would be an incident — you hold addresses and payment references now.\n✓ Work must outlive a request — weekly renewal emails ARE a background job; you're just being the job runner yourself.\n\nThree boxes ticked. That's a move — not because Tier 2 is cooler, but because a checklist forced it. Here's the upgrade, scoped:",
        attachment: {
          kind: "plan",
          title: "MealBox — Tier 2 upgrade",
          tier: "TIER 2",
          timeline: "3–4 weeks",
          cost: "$50–150/mo",
          buildNow: [
            { module: "Razorpay subscriptions", note: "module 08 — verified webhooks, auto-renewal" },
            { module: "Transactional email", note: "module 07 — receipts + renewal reminders" },
            { module: "Separate Express backend", note: "module 05 — the refactor your API card prepared" },
            { module: "Weekly renewal job", note: "module 10 — you stop being the cron" },
            { module: "Sentry", note: "module 12 — know it broke before a customer does" },
          ],
          notInV1: [
            { item: "Push notifications", instead: "email is enough at 40 customers" },
            { item: "Full admin console", instead: "one simple orders table view" },
            { item: "AI meal suggestions", instead: "your kitchen is the differentiator" },
          ],
          command: "npx create-vibe-app mealbox --tier 2",
        },
      },
      { role: "user", content: "Will the move break what's already running?" },
      {
        role: "assistant",
        content:
          "If you followed module 05 (API layer) at Tier 1 — and the scaffold made you — then no. Moving up is a refactor, not a rewrite: your route-handler logic moves into the Express service, the frontend points at a new URL, and customers never notice.\n\nRun the security gate again after the move. Payments changing hands is exactly when it earns its keep.",
      },
    ],
  },
];

export function getSession(id: string): ChatSession | undefined {
  return SESSIONS.find((s) => s.id === id);
}
