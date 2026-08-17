export type ModuleIcon =
  | "monitor"
  | "palette"
  | "database"
  | "key"
  | "waypoints"
  | "harddrive"
  | "mail"
  | "creditcard"
  | "bell"
  | "timer"
  | "sparkles"
  | "activity"
  | "plug"
  | "rocket";

export type ModuleDoc = {
  num: string;
  slug: string;
  name: string;
  desc: string;
  icon: ModuleIcon;
  tagline: string;
  overview: string;
  whenYouNeedIt: string;
  choices: { tier: string; choice: string }[];
  brief: string;
  done: string[];
};

export const MODULES: ModuleDoc[] = [
  {
    num: "01",
    slug: "frontend",
    name: "Frontend",
    desc: "The app your users see",
    icon: "monitor",
    tagline: "Every product starts here.",
    overview:
      "Pages, navigation, forms, and state — the part of the product people actually touch. The playbook standardises on Next.js with the App Router so your agent always knows where files go, and your app is fast by default.",
    whenYouNeedIt: "Every tier, from day one. This is the first card you run.",
    choices: [
      { tier: "T1", choice: "Next.js App Router + TypeScript, one codebase" },
      { tier: "T2", choice: "+ TanStack Query so dashboards feel instant" },
      { tier: "T3", choice: "+ role-based route groups and a PWA shell" },
    ],
    brief:
      "Set up a Next.js App Router frontend with TypeScript and a src/ layout. Use feature folders and a typed API client. Keep pages thin — no data logic inside components.",
    done: [
      "Pages render real data, not hardcoded arrays",
      "Every screen has loading, empty, and error states",
      "Usable on a phone — check it at 390px wide",
      "No secret keys anywhere in frontend code",
    ],
  },
  {
    num: "02",
    slug: "ui-design-system",
    name: "UI design system",
    desc: "Making it not look like a template",
    icon: "palette",
    tagline: "Decide the brand once. Every screen inherits it.",
    overview:
      "shadcn/ui gives you components you own; a small token file — one accent color, one font, one radius — makes them yours. Without this card, every AI-built app looks like the same demo.",
    whenYouNeedIt: "Every tier, right after the frontend shell exists.",
    choices: [
      { tier: "T1", choice: "shadcn/ui + Tailwind, one accent color" },
      { tier: "T2", choice: "+ brand tokens and a dark/light toggle" },
      { tier: "T3", choice: "+ per-role accent theming" },
    ],
    brief:
      "Install shadcn/ui. Define brand tokens in globals.css — one accent, one font, one radius — and rebuild the sample page using only tokens. No raw hex values inside components.",
    done: [
      "All colors come from tokens, none are hardcoded",
      "Dark and light mode both look intentional",
      "A stranger couldn't name the template it came from",
    ],
  },
  {
    num: "03",
    slug: "database",
    name: "Database",
    desc: "Where the data lives",
    icon: "database",
    tagline: "Postgres. Always. Managed, to start.",
    overview:
      "Your data outlives every redesign, so it gets the most discipline. Schema changes happen only through migration files — never by clicking around a dashboard — so your agent, your history, and your production database always agree.",
    whenYouNeedIt: "Tier 1 and up. Tier 0 has no database at all.",
    choices: [
      { tier: "T1", choice: "Supabase Postgres, plain SQL migrations" },
      { tier: "T2", choice: "Supabase Pro / Cloud SQL / Neon + Prisma migrate + Kysely" },
      { tier: "T3", choice: "+ connection pooling and a tested restore" },
    ],
    brief:
      "Design the schema for my entities as SQL migration files. Every table gets created_at and updated_at. Turn on row-level security before anything ships.",
    done: [
      "Schema exists only as migrations in the repo",
      "Row-level security or ownership checks are on",
      "You have restored a backup at least once",
    ],
  },
  {
    num: "04",
    slug: "auth",
    name: "Auth",
    desc: "Login, roles, permissions",
    icon: "key",
    tagline: "Never hand-rolled. Not once. Not ever.",
    overview:
      "Who is this user, and what are they allowed to do? Use a managed provider at the start; move to self-issued JWT with role-based access only when a separate backend exists to enforce it.",
    whenYouNeedIt: "The moment anyone logs in — which is the definition of Tier 1.",
    choices: [
      { tier: "T1", choice: "Supabase Auth — email/password + Google" },
      { tier: "T2", choice: "Supabase Auth or self-issued JWT" },
      { tier: "T3", choice: "JWT + RBAC with scoped permissions per resource" },
    ],
    brief:
      "Wire Supabase Auth with email/password and Google sign-in. Protect every page and API route that needs a user. Add a roles column now even if there's only one role today.",
    done: [
      "Logged-out users can't reach logged-in pages or APIs",
      "One user can never read another user's data",
      "Password reset actually works — you tested it",
    ],
  },
  {
    num: "05",
    slug: "api-layer",
    name: "API layer",
    desc: "How frontend talks to backend",
    icon: "waypoints",
    tagline: "The card that makes tier moves cheap.",
    overview:
      "One typed client, one response shape — { data } on success, { error } on failure — from day one. Follow this card at Tier 1 and moving to a separate backend later is days, not months: the frontend just points at a new URL.",
    whenYouNeedIt: "Tier 1 and up. It matters most before you think you need it.",
    choices: [
      { tier: "T1", choice: "Next.js Route Handlers, enveloped responses" },
      { tier: "T2", choice: "Separate Express service, same envelopes" },
      { tier: "T3", choice: "+ versioning, rate limits, request logging" },
    ],
    brief:
      "Create a typed API client in one file. Every endpoint returns { data } or { error } with the same shape. All fetches go through the client — no raw fetch calls inside components.",
    done: [
      "One file lists every endpoint the app calls",
      "Errors show a helpful message, never a blank screen",
      "Validation happens on the server, not just in forms",
    ],
  },
  {
    num: "06",
    slug: "file-storage",
    name: "File storage",
    desc: "Images, video, PDFs",
    icon: "harddrive",
    tagline: "Files go in buckets, never in the database.",
    overview:
      "Uploads look trivial and hide sharp edges: size limits, file types, who can see what. Signed URLs — upload permissions that expire — are the pattern that keeps user files private without your server shuffling bytes.",
    whenYouNeedIt: "Only when users upload things. Plenty of products never do.",
    choices: [
      { tier: "T1", choice: "Supabase Storage with access policies" },
      { tier: "T2", choice: "S3 / GCS with signed URLs" },
      { tier: "T3", choice: "Direct-to-bucket uploads + CDN delivery" },
    ],
    brief:
      "Add file upload with a max size and an allowed-type list. Store files in a bucket, keep only the URL in the database, and make private files reachable only through signed URLs.",
    done: [
      "A 200MB upload fails gracefully with a clear message",
      "Private files are not reachable by guessing URLs",
      "Deleting a record cleans up its files",
    ],
  },
  {
    num: "07",
    slug: "email",
    name: "Email",
    desc: "Transactional mail that lands",
    icon: "mail",
    tagline: "Welcome, reset, receipt — the big three.",
    overview:
      "Transactional email is the mail your product must send: password resets, receipts, invites. Use a provider with templates and domain verification, or everything you send lands in spam.",
    whenYouNeedIt: "Usually Tier 2. At Tier 1, your auth provider's built-in mails cover you.",
    choices: [
      { tier: "T1", choice: "Skip — auth provider emails are enough" },
      { tier: "T2", choice: "Resend (easiest) or AWS SES (cheapest at volume)" },
      { tier: "T3", choice: "+ shared templates and bulk sends via jobs" },
    ],
    brief:
      "Set up Resend with a verified domain. Create templates for welcome, password reset, and receipt. Send from the backend only, and log every send.",
    done: [
      "DKIM/SPF verified — mail lands in inboxes, not spam",
      "Every template renders with real data",
      "Failed sends are logged where you can see them",
    ],
  },
  {
    num: "08",
    slug: "payments",
    name: "Payments",
    desc: "Taking money, properly",
    icon: "creditcard",
    tagline: "The webhook is the source of truth.",
    overview:
      "Never trust the browser to tell you someone paid. The provider's webhook — with its signature verified — is what marks an order paid. Everything else is UI.",
    whenYouNeedIt: "Tier 2. If you're charging at Tier 1, use payment links first.",
    choices: [
      { tier: "T1", choice: "Payment links — no code, good enough to start" },
      { tier: "T2", choice: "Stripe / Razorpay checkout + verified webhooks" },
      { tier: "T3", choice: "+ subscriptions, invoices, reconciliation" },
    ],
    brief:
      "Integrate checkout with a webhook endpoint that verifies the provider's signature before marking anything paid. Handle the payment-succeeded and payment-failed events. Test with the provider's test cards.",
    done: [
      "Orders are marked paid only by the verified webhook",
      "A failed payment leaves the app in a sane state",
      "You did a full test-mode purchase end to end",
    ],
  },
  {
    num: "09",
    slug: "push-pwa",
    name: "Push + PWA",
    desc: "Bell icon to phone notifications",
    icon: "bell",
    tagline: "An app on their phone, without an app store.",
    overview:
      "Three rungs on one ladder: an in-app notification feed, then web push to the device, then an installable PWA. Climb them in order — most products only ever need the first rung.",
    whenYouNeedIt: "In-app feed at Tier 2. Push and PWA are Tier 3 moves.",
    choices: [
      { tier: "T2", choice: "In-app notification feed with an unread badge" },
      { tier: "T3", choice: "Web push (FCM) + installable PWA" },
    ],
    brief:
      "Start with an in-app notifications table and a bell with an unread count. Only after that works, add web push with per-device tokens and an OS-level permission prompt at the right moment.",
    done: [
      "Notifications mark as read and don't double-send",
      "Push permission is asked in context, never on page load",
      "The PWA installs and opens to the right screen",
    ],
  },
  {
    num: "10",
    slug: "background-jobs",
    name: "Background jobs",
    desc: "Work nobody waits for",
    icon: "timer",
    tagline: "If a user is waiting, it's not a job.",
    overview:
      "Reports, bulk email, nightly syncs — work that outlives a web request. It needs somewhere to run (a scheduler on your backend), a record of every run, and a plan for when it fails at 2am.",
    whenYouNeedIt: "Tier 2–3, when route handlers start timing out or work must run on a schedule.",
    choices: [
      { tier: "T2", choice: "Cron on the backend host, jobs table for history" },
      { tier: "T3", choice: "+ queues and retries for heavier work" },
    ],
    brief:
      "Add a scheduled job runner to the backend. Every run writes a row — started, finished, failed — and failures alert me instead of failing silently.",
    done: [
      "Jobs run on schedule without a user involved",
      "Every run is recorded and inspectable",
      "A failed job tells you, not your users",
    ],
  },
  {
    num: "11",
    slug: "ai-features",
    name: "AI features",
    desc: "LLM features that aren't a toy",
    icon: "sparkles",
    tagline: "Only if it's core. Never as decoration.",
    overview:
      "An LLM feature is a real module: typed prompts kept in the repo, structured outputs, a cost ceiling, and a fallback for when the model is down or wrong. If the product works without it, ship without it first.",
    whenYouNeedIt: "Any tier — but only when the AI feature is the product, not a garnish.",
    choices: [
      { tier: "T1", choice: "One endpoint, one prompt file, hard monthly budget" },
      { tier: "T3", choice: "+ evals, caching, and per-user limits" },
    ],
    brief:
      "Add one AI endpoint. Prompts live in the repo as files, outputs are validated against a schema, cost per request is logged, and there's a monthly spend cap.",
    done: [
      "Prompts are versioned files, not inline strings",
      "Bad model output degrades gracefully",
      "You know exactly what it costs per user",
    ],
  },
  {
    num: "12",
    slug: "observability",
    name: "Observability",
    desc: "Know it broke before users do",
    icon: "activity",
    tagline: "The 2am question: what broke, and where?",
    overview:
      "Error tracking tells you something broke; structured logs tell you why; an uptime check tells you it's down before a customer does. This card is boring right up until it saves your launch.",
    whenYouNeedIt: "Sentry from Tier 2. Structured logs and uptime checks at Tier 3.",
    choices: [
      { tier: "T1", choice: "Vercel analytics + function logs" },
      { tier: "T2", choice: "Sentry on frontend and backend" },
      { tier: "T3", choice: "+ structured JSON logs and an uptime monitor" },
    ],
    brief:
      "Add Sentry to frontend and backend with release tagging. Log every request as structured JSON with a request id. Point an uptime check at the health endpoint.",
    done: [
      "A thrown error shows up in Sentry within a minute",
      "You can trace one user's failing request in the logs",
      "Downtime pings you before a user emails you",
    ],
  },
  {
    num: "13",
    slug: "integrations",
    name: "Integrations",
    desc: "Third-party APIs in general",
    icon: "plug",
    tagline: "One adapter file per provider. No exceptions.",
    overview:
      "Calendar, CRM, WhatsApp, maps — every external API gets the same treatment: one adapter file, retries with backoff, verified webhooks, and a mock for local dev. Scatter provider calls through the codebase and every outage becomes your outage.",
    whenYouNeedIt: "Whenever a feature depends on someone else's service.",
    choices: [
      { tier: "T1", choice: "One adapter file, keys in env vars" },
      { tier: "T2", choice: "+ retries, timeouts, webhook verification" },
      { tier: "T3", choice: "+ circuit breakers and provider status checks" },
    ],
    brief:
      "Integrate this provider behind a single adapter file with typed functions, retries with backoff, and a mock mode for local dev. Verify webhook signatures.",
    done: [
      "The provider is called from exactly one file",
      "Their downtime degrades your app, doesn't crash it",
      "Local dev works without hitting the real API",
    ],
  },
  {
    num: "14",
    slug: "deployment",
    name: "Deployment",
    desc: "Live on Vercel, and staying live",
    icon: "rocket",
    tagline: "One push. One deploy. Every tier.",
    overview:
      "The frontend goes to Vercel in every tier; from Tier 2 the backend deploys beside it. Environments stay separate — dev, preview, production — and rollback is a button you've already pressed once on purpose.",
    whenYouNeedIt: "Every tier. Deploy on day one, not launch day.",
    choices: [
      { tier: "T0–1", choice: "Vercel, connected to the GitHub repo" },
      { tier: "T2", choice: "+ backend on Railway / Render / Cloud Run" },
      { tier: "T3", choice: "+ health checks and a written rollback plan" },
    ],
    brief:
      "Connect the repo to Vercel with preview deploys per PR. Production env vars set in the dashboard, never committed. Show me how to roll back, and we practice it once.",
    done: [
      "git push deploys automatically with previews per PR",
      "Prod secrets exist only in the host's env settings",
      "You have rolled back once, on purpose, calmly",
    ],
  },
];

export function getModule(slug: string): ModuleDoc | undefined {
  return MODULES.find((m) => m.slug === slug);
}
