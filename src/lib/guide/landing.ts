/** Landing-page copy, sourced from the founder deck (deck.html). */

export const GAP_STATS = [
  { n: "4 min", label: "to build a screen that looks completely finished" },
  { n: "0", label: "of it connected to anything real, by default" },
  { n: "6 weeks", label: "before you find out — usually from a customer", bad: true },
];

export const FAILURES = [
  {
    num: "01",
    title: "A dashboard of made-up numbers",
    body: "Eleven beautiful cards, none connected to anything. You find out when someone asks why the sales figure never changes.",
  },
  {
    num: "02",
    title: "The back door nobody locked",
    body: "The Delete button is hidden from normal users. The thing behind the button asks no questions. Anyone curious can still press it.",
  },
  {
    num: "03",
    title: "Your keys left in the door",
    body: "Passwords for paid services saved into the project itself. Robots scan for these constantly and find them within minutes.",
  },
  {
    num: "04",
    title: "Everyone can read everyone",
    body: "One setting left off, and any visitor can read every customer's details straight from their browser. No hacking involved.",
  },
  {
    num: "05",
    title: "Quick with 50, dead with 50,000",
    body: "Instant while you test it alone. Forty seconds — then an outage — on the day it finally gets busy.",
  },
  {
    num: "06",
    title: "The bill nobody put a limit on",
    body: "One runaway feature, one loop that repeats forever, one task set to run every minute instead of every night.",
  },
];

export const SDLC_PHASES = [
  { name: "Requirements", span: "weeks 1–3" },
  { name: "Design", span: "weeks 4–6" },
  { name: "Development", span: "weeks 7–14" },
  { name: "Testing", span: "weeks 15–17" },
  { name: "Deployment", span: "week 18" },
  { name: "Maintenance", span: "…if budget survives" },
];

export const LOOP_STEPS = ["ASK", "READ THE PLAN", "IT BUILDS", "YOU CHECK", "IT GOES LIVE"];

export const TIME_ROWS = [
  { label: "First real version", usual: "3–6 weeks", fast: "2–4 hours" },
  { label: "A paid business", usual: "3–5 months", fast: "1–2 days" },
  { label: "A full platform", usual: "9–12 months", fast: "4–5 days" },
];

export const COST_BARS = [
  { label: "An agency", sub: "3–4 months", amount: "₹8 L", pct: 100, tone: "bad" as const },
  { label: "A freelancer", sub: "2–3 months", amount: "₹2.5 L", pct: 44, tone: "warn" as const },
  { label: "The playbook", sub: "+ ₹2k/mo running", amount: "~₹0", pct: 6, tone: "brand" as const },
];

export const AFTERNOON = [
  { t: "0:00", text: "Empty app already live on the internet" },
  { t: "0:30", text: "Your information designed and stored properly" },
  { t: "1:00", text: "Sign-in working — email and Google" },
  { t: "2:00", text: "The main thing it does, working end to end" },
  { t: "3:00", text: "Looks right empty, loading, and when it fails" },
  { t: "4:00", text: "Checks cleared. Real people. Not a demo.", hit: true },
];

export const IN_THE_BOX = [
  { name: "Setup guide", what: "Gets your computer ready and ends with a live web link. 90 minutes, once, ever." },
  { name: "Six questions", what: "Turns the idea in your head into a brief the AI can actually build from." },
  { name: "The size decision", what: "Settles what to build, what it costs and how long — in thirty seconds." },
  { name: "14 part cards", what: "Pick a part, get the service, the price, the words to type and what to watch for.", hit: true },
  { name: "Words to copy", what: "Ready-made instructions for every job — build it, fix it, check it, launch it." },
  { name: "Three checklists", what: "Before you start, before you launch, and the safety one. The gates between demo and product." },
];

export type CompareRow = {
  label: string;
  trad: string;
  play: string;
  /** the three numbers a founder repeats to their co-founder */
  hero?: boolean;
};

/** Section 02 — the head-to-head, one row per thing a founder actually weighs. */
export const COMPARE_ROWS: CompareRow[] = [
  {
    label: "First working version",
    trad: "3–6 months",
    play: "2–4 hours",
    hero: true,
  },
  {
    label: "Cost to get there",
    trad: "₹8–40L · $10–50k",
    play: "₹0 build · ~₹2k/mo to run",
    hero: true,
  },
  {
    label: "Releases in 18 weeks",
    trad: "1",
    play: "37",
    hero: true,
  },
  {
    label: "First real user feedback",
    trad: "Month 4, after the budget",
    play: "Week one, before the budget",
  },
  {
    label: "Who writes the code",
    trad: "Their developers",
    play: "Your agent, guided by module cards",
  },
  {
    label: "Changing something",
    trad: "Change request → invoice → wait",
    play: "You brief the agent — same day",
  },
  {
    label: "Who owns the code",
    trad: "Negotiated. Often theirs.",
    play: "Yours, in your GitHub, from commit one",
  },
  {
    label: "Knowing it's safe to launch",
    trad: "Trust their QA",
    play: "3 launch gates you run yourself",
  },
];
