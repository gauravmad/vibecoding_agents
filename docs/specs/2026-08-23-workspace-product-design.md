# The Workspace — Product Design

**Date:** 2026-08-23
**Status:** approved shape, pending spec review
**Companion to:** `ai_cto_npx/docs/specs/2026-08-22-cli-install-design.md`

---

## 1. Why this exists

Every part of this product has a written design except the part founders actually use.

The kit has a spec. The guides have a format spec. The CLI has an install spec. The web
application — nine routes, an advisor pipeline, a plan card, a sessions list — was built
without one, and its reasoning lives in code comments. That is why it feels like it
drifts: there is nothing to drift from.

`STRUCTURE.md` still describes the dashboard as *"a documentation guide the founder
follows step by step — not a SaaS console"*. That stopped being true when the advisor
pipeline landed. Correcting it is part of this work.

## 2. What the product is

Three things happen here, in order, and each is a surface:

| | Surface | The founder's question |
| --- | --- | --- |
| **Converse** | the advisor chat | *what should I build?* |
| **Build** | the plan, the command, the guides | *how do I start?* |
| **Track** | progress on a real project | *where am I?* |

Today only the first is finished. The second is half-built — a plan card and a command
that does not work yet. The third does not exist.

## 3. Navigation and routes

Four surfaces, named for what the founder is doing.

```
SIDEBAR
  Dashboard         analytics and stats                    M2
  MVP Plan          sessions, chat, the plan               built (moves)
  Projects          installed projects, tracked            M2
  Documentation     install guide, module guides           M1 / M2
```

```
/                             landing                              built
/register  /register/complete auth                                built

/dashboard                    analytics — stats, activity          M2
/dashboard/plan               sessions list  (today: /chat)        move
/dashboard/plan/[id]          conversation and plan                move
/dashboard/projects           installed projects                   M2
/dashboard/projects/[id]      one project: plan, checklist, progress  M2
/dashboard/docs/install       installation guide                   M1
/dashboard/docs               module guides, their tier only       M2
/dashboard/settings           profile, avatar                      built
```

### 3.1 The chat moves out of the home

`/dashboard` is currently the chat itself, which is why the home has felt overloaded:
it is trying to be both the front door and the workspace.

Separating them removes the problem rather than managing it. The chat gets a named
surface — **MVP Plan** — and the home is free to be analytics. An earlier draft of this
document proposed a state-dependent home that showed a composer when empty and a
continuation list otherwise; that was a workaround for two jobs sharing one route, and it
is no longer needed.

`/dashboard/chat` redirects to `/dashboard/plan` so existing links and any bookmarked
session survive the move.

## 4. `/dashboard` — analytics

Stats and activity. The front door, not the workspace.

```
  3 sessions      2 plans ready      1 project      0 deployed

  Activity
    plan ready · tutor marketplace          2h ago
    installed  · acme  tier 2               2h ago
    localhost  · acme                       1h ago

  Projects
    acme            ✓ installed  ✓ localhost  ○ github  ○ deployed
```

`getStats()` already returns `sessions`, `plansReady`, `messages`, `currentTier` and
`currentStack`. Project counts join it once `Project` exists.

**The empty state is the one that matters.** A new founder lands on an analytics page with
four zeros, which is the worst possible first screen — it reports that they have done
nothing. So with no sessions, `/dashboard` does not render analytics at all: it renders
today's hero and composer, unchanged, and the stats appear only once there is something to
count.

This is not the state-dependent home from the earlier draft. There the composer competed
with a continuation list forever. Here it is purely a first-run screen: once a founder has
one session, the home is analytics and starting a new plan happens under **MVP Plan**.

## 5. MVP Plan — the session surface

`/dashboard/plan/[id]` is the conversation and what it produced.

**Plan** — the existing card. Gains a Beta badge when the plan is tier 2.

**Install** — a sheet, not a tab. Opened from a button on the plan once it is ready, and
from a project. A sheet because installing is an *action taken from* the plan, not a
region of it; the founder opens it, copies one line, and closes it.

```
  ┌ Install locally ──────────────────────────────┐
  │                                               │
  │  Before you start                             │
  │    node 20+   git   an editor                 │
  │    Full guide →                               │
  │                                               │
  │  Run this                                     │
  │    npx mesa-ai-cto acme \                     │
  │      --tier2 --token=mesa_i_7Kx9…      [copy] │
  │    expires in 24 hours · regenerate           │
  │                                               │
  │  You'll get                                   │
  │    acme/frontend  acme/backend                │
  │    plan.md  docs/                             │
  │                                               │
  │  Then                                         │
  │    cd acme && npm run dev                     │
  └───────────────────────────────────────────────┘
```

### 5.1 The token is project-scoped

Pressing **Install locally** creates the `Project` row and mints a token **against that
project**, together.

This differs from an earlier draft, which scoped the token to the session and created the
project when the token was consumed. Project-scoped is better for three reasons:

1. **Reinstalling works.** A founder on a second machine, or after deleting the folder,
   gets a fresh token for the *same* project — so progress is continuous rather than
   restarting under a new row.
2. **The command belongs on the project too.** §6 puts it there, and it can only be
   generated from something that already exists.
3. **"Created, not yet installed" becomes representable.** `Project.installedAt` is null
   until the CLI first calls home, which is a real state worth seeing.

The token is a bearer credential for a confidential plan: hashed at rest, 24-hour expiry,
revocable, and shown once. Minted when the sheet is opened, never on page load.

## 6. `/dashboard/projects`

A session is a conversation. A project is a thing that exists on someone's disk and, later,
on the internet. They have different lifecycles: a conversation ends, a project keeps
running, and one session can be installed more than once.

Today a project is invisible in the application. The founder installs, and the platform
never mentions it again.

```
/dashboard/projects

  acme                                    tier 2 · Beta
  from "tutor marketplace" · installed 2 days ago
    ✓ installed   ✓ localhost   ○ github   ○ deployed

  side-project                            tier 1
  from "weekend idea" · created, not yet installed
    ○ installed   ○ localhost   ○ github   ○ deployed
```

`/dashboard/projects/[id]` is the full picture for one project:

- **The plan** it was built from, linked back to its session
- **Progress** — the journey, in order, with how each step is known
- **Checklists** — the gates, rolled up per gate. M3
- **Install locally** — the same sheet as §5, with a fresh token

The install sheet appears here as well as on the plan because reinstalling is a normal
thing to do: a new laptop, a lost folder, a second developer. The plan answers *"can I
start?"*; the project answers *"can I start again?"*

## 7. `/dashboard/docs` — the documentation surface

**This section replaces an earlier decision.** The first draft argued that guides should
live only inside the installed project, on the grounds that a browser copy is a second
thing to keep in sync. That reasoning holds for a founder who already has a project and
fails for the two cases that matter most:

- **Before install there is no project.** An installation guide has nowhere else to live.
  The install sheet hands over a command; it does not explain what Node is, why git needs an
  identity, or what to do when the command fails.
- **Deciding rather than building.** Someone reading about auth to understand what they
  are committing to has no `docs/guides/` yet.

The sync concern was real and the answer is **generation, not discipline**: the docs
surface reads the same `tiers/` source that `build-templates.mjs` already parses, so a
guide cannot say one thing in the browser and another in the project.

### 7.1 Behind auth

Signed-in founders only. This is not a UI preference — it is the same decision as the
thin CLI. The templates are fetched against a token precisely so the guides are never
obtainable without one; publishing them for SEO would collapse that reasoning and make
the signed-URL machinery pointless. The guides are the moat or they are marketing, and
they cannot be both.

If that trade is ever reconsidered, the CLI design should be reopened in the same breath:
public guides make bundling free, and the digest-and-signed-URL work becomes cost with no
benefit.

### 7.2 The installation guide — M1

The piece with no other home, and the one the install sheet links out to.

```
/dashboard/docs/install

  Before you start        node 20+, git, an editor — what each is for
  Set up your machine     per-OS, matching what `doctor` checks
  Run the command         what it does, step by step
  What you got            the directory tree, what each folder is
  When it goes wrong      the failures `doctor` reports, and their fixes
```

It mirrors `doctor`'s check list from the same definition, so the guide cannot describe a
prerequisite the tool does not check, or miss one it does.

### 7.3 Module guides — M2

Browsable, scoped to the founder's own tier and stack. Not all 46: showing a Tier 1
founder the Tier 3 worker guide is showing them something they were explicitly advised not
to build.

Each module is a card — what it is, whether their plan includes it, and the one command
that pulls its guide into their project:

```
  04 · Authentication                       in your plan
  Email and password, Google OAuth, and Row Level Security as
  the authorization layer. Needs: database, api.

    npx mesa-ai-cto add auth                        [copy]

  08 · Payments                                  not in plan
  Razorpay orders, webhooks, and the reconciliation job.
  Needs: auth, jobs.

    npx mesa-ai-cto add payments                    [copy]
```

This is what makes `add` discoverable. A CLI subcommand nobody knows exists gets used by
nobody; putting the exact line next to the description of what it fetches turns the docs
page into the command's front end.

**Deliberately not a download button.** The guide belongs in the project, next to the code
it describes and where the coding agent will read it — a file in the browser's Downloads
folder is in the one place neither the agent nor the editor will look.

The catalogue is generated from `tiers/`, not hand-kept, so a summary here cannot describe
a module differently from the guide the command installs.

### 7.4 What stays out

`src/lib/guide/tiers.ts` is imported only by the landing page's tier configurator. It is
not dead and does not move.

## 8. Settings


Profile and avatar today. It grows by exactly two things, both in M2:

- **Install tokens** — list by prefix, revoke. A founder who pastes a command into a
  public issue needs a way to invalidate it that is not a support request.
- **Projects** — revoke a project's report key, the same way.

Both are the visible half of credentials the schema already carries. Neither is worth a
page of its own.

## 9. Milestones

Aligned to the CLI spec so the two documents describe one sequence, not two.

| | Web | CLI |
| --- | --- | --- |
| **M1** | Install sheet · Beta badge · token minting · installation guide | `doctor` · `init` · `add` · publish |
| **M2** | Analytics home · chat moves to MVP Plan · Projects · Progress · module guide browsing · revocation | reporting · git/github/vercel · deploy · catalogue generator |
| **M3** | Checklist gates inside Progress | checkbox ids · `check` |

M1's web work stays small: one tab, a badge, and one guide. The founder-visible payoff in
M1 is that the command works — and that when it does not, something tells them why.

## 10. What is stale

Fix as they are touched, not as a separate exercise:

- `STRUCTURE.md` describes a documentation hub. It is an advisor product with a chat
  pipeline, sessions and plans.
- The superseded Phase 6 plan names `/dashboard/modules` and `/dashboard/tiers`. §7
  supersedes both with `/dashboard/docs`, generated rather than hand-kept.
- `chat.kits.ts` in the backend mirrors `kit.json` by hand, with a comment saying to keep
  them in step manually. It is correct today. It is the most likely thing to drift once
  kits change, and a generator is the eventual answer — deferred, not forgotten.

## 11. Open

- **Does a project belong to a session, or stand alone?** §6 says a session can produce
  several projects, which the `Project.sessionId` foreign key supports. What it does not
  settle is whether deleting a session should delete its projects. Currently
  `onDelete: Cascade` — which means deleting a conversation silently destroys the progress
  history of a product that is still running. That is probably wrong.
- **Does the home need a project that is failing to be loud?** A project whose security
  gate is failing is more important than one that is merely unfinished, and the
  continuation list as drawn does not distinguish them.
