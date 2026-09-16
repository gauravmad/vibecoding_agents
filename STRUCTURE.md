# Project structure

This repo is the **Vibe Coding Playbook** site: a marketing landing page and a
`/dashboard` playbook hub (a documentation guide the founder follows step by
step — not a SaaS console). Organized so every concern has exactly one home.

Auth is real: the dashboard is behind a sign-in, and identity lives in the
`ai_cto_backend` Express service backed by Postgres. NextAuth here owns only the
browser session — see "Auth" below.

```
src/
├── auth.ts                       # NextAuth config — providers, JWT/session callbacks, signOut event
├── proxy.ts                      # route gate (Next 16's renamed middleware): /dashboard, /register/complete
│
├── app/                          # ROUTES ONLY — pages stay thin, content lives in lib/guide
│   ├── layout.tsx                # fonts (Poppins + Geist Mono), ThemeProvider, AuthProviders
│   ├── globals.css               # tokens: brand orange, black dark theme, .vc landing scope
│   ├── page.tsx                  # landing page (composes components/landing/*)
│   ├── api/auth/[...nextauth]/   # NextAuth endpoints; GET is wrapped to redact accessToken
│   └── register/                 # sign-up page + /register/complete (the Google follow-up)
│   └── dashboard/                # the playbook hub
│       ├── layout.tsx            # shell: sidebar + topbar + ScrollArea
│       ├── page.tsx              # Build path — the step-by-step process
│       ├── tiers/page.tsx        # Step 02 — tier decision tree + all 4 tiers
│       ├── modules/page.tsx      # Step 04 — the 14 capability cards
│       ├── modules/[slug]/       # one doc page per module (statically generated)
│       ├── gates/page.tsx        # Step 05 — interactive launch checklists
│       └── chat/page.tsx         # GPT-style research playground (demo answers)
│
├── components/
│   ├── ui/                       # vendored shadcn (base-nova / Base UI) — NEVER hand-edit
│   ├── auth/                     # sign-in dialog, register + complete-profile forms,
│   │                             # PlaybookCta, UserMenu, AuthProviders
│   ├── shared/                   # used by both surfaces: logo, theme-provider, theme-toggle
│   ├── landing/                  # landing-only: nav, hero hologram, terminal, tier configurator…
│   └── playbook/                 # dashboard-only: app-sidebar, topbar, chat-playground,
│                                 # gates-checklist, module-icon
│
├── lib/
│   ├── utils.ts                  # cn()
│   ├── auth/
│   │   ├── api.ts                # typed client for the backend (server-only)
│   │   ├── schemas.ts            # Zod form rules, mirroring the backend's
│   │   └── actions.ts            # server actions: login, register, complete profile, logout
│   └── guide/                    # SINGLE SOURCE OF TRUTH for playbook content
│       ├── tiers.ts              # the 4 tiers: stack, cost, graduation triggers
│       ├── modules.ts            # 14 module docs: choices/tier, agent brief, done-when
│       ├── gates.ts              # 3 launch-gate checklists
│       ├── steps.ts              # the 7-step build path + demo progress
│       ├── chat-demo.ts          # canned Q&A for the chat playground
│       └── marquee.ts            # tech strip on the landing
│
└── hooks/                        # use-mobile (vendored with sidebar)
```

## Rules that keep it clean

1. **Content edits happen in `lib/guide/`** — pages render data; they don't own it.
2. **`components/ui/` is vendored.** Wrap or extend in `shared/`/`playbook/`, never edit in place.
3. **Theming is tokens only.** Landing brand = `--brand` / `--brand-strong` / `--brand-ink`.
   The workspace uses the blue ramp `--brand-50`…`--brand-900` (`bg-brand-50`,
   `text-brand-700`, …), plus three fixed anchors — `--brand-accent`,
   `--brand-accent-bright`, `--brand-accent-deep` — which `.theme-nexus` reads. The ramp
   inverts its ROLES in dark so a utility keeps its meaning across the toggle; the anchors
   hold still, because a fill under white text cannot move when the theme does. Re-theming
   the workspace is editing the ramp and the three anchors. No hex in components.
4. **Landing is dark-only** via the `.vc` scope; the dashboard follows the
   dark/light toggle (`next-themes`, class strategy, dark default).
5. **New dashboard section?** Add the route under `app/dashboard/`, its data
   in `lib/guide/`, its nav entry in `lib/config/navigation.ts` (the sidebar and the
   command palette both render from it), and its breadcrumb label in
   `components/playbook/topbar.tsx`.
6. **Three surfaces, and the order carries meaning.** `--sidebar` is the ground,
   `--app-canvas` the panel floating on it, `--card` the objects on the panel — each lighter
   than the one beneath, in BOTH themes. Content grounds are `bg-app-canvas`, never
   `bg-background`, or cards stop reading as raised.

## Auth

NextAuth is the **session layer**; `ai_cto_backend` is the **source of truth**.
Nothing about a user is decided in this repo.

- **Email + password** — the sign-in dialog posts to a server action, which calls
  the backend's `/auth/login`. Registering uses the same credentials provider with
  `mode: "register"`, so an account and its session are created in one call.
- **Google** — NextAuth runs the OAuth exchange (it holds the client secret) and the
  resulting `id_token` goes to `/auth/google`, where the backend re-verifies it
  against Google's JWKS. A first-time Google user has no phone number, so they land
  on `/register/complete` before the dashboard unlocks.
- **Tokens** — the backend's access + refresh tokens live inside NextAuth's encrypted
  cookie. The access token is stripped from `/api/auth/session` in that route handler,
  so it never reaches the browser. **Add a secret to the session and you must redact it
  there too.**
- **Gating** — `proxy.ts` is an optimistic redirect, and `app/dashboard/layout.tsx`
  re-checks. Neither is the real boundary: the backend re-verifies every request.
- **After signing in, navigate with `window.location.assign`, not `router.push`.** The
  cookie is set by a server action and the client `SessionProvider` has no way to learn
  that, so a soft navigation leaves the UI showing a signed-out state.
```
