# Project structure

This repo is the **Vibe Coding Playbook** site: a marketing landing page and a
`/dashboard` playbook hub (a documentation guide the founder follows step by
step — not a SaaS console). Organized so every concern has exactly one home.

```
src/
├── app/                          # ROUTES ONLY — pages stay thin, content lives in lib/guide
│   ├── layout.tsx                # fonts (Poppins + Geist Mono), ThemeProvider (dark default)
│   ├── globals.css               # tokens: brand orange, black dark theme, .vc landing scope
│   ├── page.tsx                  # landing page (composes components/landing/*)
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
│   ├── shared/                   # used by both surfaces: logo, theme-provider, theme-toggle
│   ├── landing/                  # landing-only: nav, hero hologram, terminal, tier configurator…
│   └── playbook/                 # dashboard-only: app-sidebar, topbar, chat-playground,
│                                 # gates-checklist, module-icon
│
├── lib/
│   ├── utils.ts                  # cn()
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
3. **Theming is tokens only.** Brand = `--brand` / `--brand-strong` / `--brand-ink` in
   `globals.css`; components use `text-brand`, `bg-brand/10`, etc. No hex in components.
4. **Landing is dark-only** via the `.vc` scope; the dashboard follows the
   dark/light toggle (`next-themes`, class strategy, dark default).
5. **New dashboard section?** Add the route under `app/dashboard/`, its data
   in `lib/guide/`, its nav entry in `components/playbook/app-sidebar.tsx`,
   and its breadcrumb label in `components/playbook/topbar.tsx`.
```
