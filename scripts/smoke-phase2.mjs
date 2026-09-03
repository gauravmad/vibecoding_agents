// scripts/smoke-phase2.mjs
//
// Phase 2 visual smoke: registers a throwaway account against the backend, seeds enough
// sessions to exercise pagination and search, then drives the real UI through Playwright and
// screenshots every surface the phase built (session rail, MVP Plan table, command palette,
// projects, mobile). Exits non-zero on any page error, console error, or failed assertion.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";

const FRONT = process.env.SMOKE_FRONTEND ?? "http://localhost:3040";
const API = process.env.SMOKE_API ?? "http://localhost:4010/api/v1";
const OUT = process.env.SMOKE_OUT ?? "smoke-out";
mkdirSync(OUT, { recursive: true });

const errors = [];
const log = (msg) => console.log(msg);

const email = `smoke+${Date.now()}@example.com`;
// Random per run, never logged. This account is against the one shared Cloud SQL database (no
// dev/test DB — see MEMORY) and rate limiting is off until launch, so a fixed, guessable
// password behind a guessable `smoke+<timestamp>@example.com` address used to leave a real,
// loginable account sitting in production. The fixed prefix/suffix are cosmetic (only length
// matters to the password policy — `passwordField` in the backend's `auth.schema.ts` is
// `min(8).max(200)` with no composition rule) but keep the value obviously a generated secret
// if it ever surfaces in a log or a screenshot.
const password = `Smoke-${randomUUID()}-x1`;

// ── 1. Account, through the backend directly ──────────────────────────────────────────────────
// No cleanup is possible before an account exists, so this stays outside the try/finally below:
// a registration failure has nothing yet to tear down.
log(`Registering ${email} against ${API}...`);
const regRes = await fetch(`${API}/auth/register`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    name: "Smoke Founder",
    email,
    password,
    phone: "+919876543210",
    linkedinUrl: "",
  }),
});
const reg = await regRes.json();
if (!regRes.ok || !reg?.data?.accessToken) {
  console.error("FAIL\nregistration failed:", JSON.stringify(reg));
  process.exit(1);
}
const token = reg.data.accessToken;
const auth = { authorization: `Bearer ${token}`, "content-type": "application/json" };

// Hoisted above the try: seeding can partially succeed before a later step throws, and whatever
// landed in this array — even a partial batch — is exactly what teardown must delete. `browser`
// is hoisted the same way, since a failure between chromium.launch() and browser.close() must
// still close it.
const sessionIds = [];
let browser;

// ── 2. Seed sessions, then drive the UI — all of it inside try/finally ───────────────────────
//
// Everything from here on can fail mid-flight: a Playwright timeout, a failed assertion, a
// partial seed. Those are exactly the runs most likely to leave a mess in the one shared
// database, so cleanup cannot be "the last few lines of the happy path" — it has to run
// unconditionally. `finally` is what makes that true regardless of how this block exits.
try {
  log("Seeding 25 sessions...");
  for (let i = 0; i < 25; i++) {
    const r = await fetch(`${API}/chat/sessions`, { method: "POST", headers: auth, body: JSON.stringify({}) });
    const body = await r.json();
    if (!r.ok || !body?.data?.id) {
      errors.push(`seed session ${i} failed: ${JSON.stringify(body)}`);
      continue;
    }
    sessionIds.push(body.data.id);
  }
  if (sessionIds.length < 25) errors.push(`only seeded ${sessionIds.length}/25 sessions`);

  // The create endpoint ignores a supplied title (it only titles from a first message), so a
  // few sessions are renamed afterwards to give search something distinctive and deterministic
  // to match — an LLM-generated title from a seeded "message" would not reliably contain the
  // word.
  log("Renaming 3 sessions so search has something to match...");
  const distinctiveTitles = [
    "Tutoring Marketplace for Tier-2 Cities",
    "K12 Tutoring Ops Dashboard",
    "Tutoring Session Notes App",
  ];
  for (let i = 0; i < distinctiveTitles.length; i++) {
    const id = sessionIds[i];
    const r = await fetch(`${API}/chat/sessions/${id}`, {
      method: "PATCH",
      headers: auth,
      body: JSON.stringify({ title: distinctiveTitles[i] }),
    });
    if (!r.ok) errors.push(`rename session ${id} failed: ${r.status}`);
  }

  // A thrown error here — rather than process.exit(1) — is the whole point of moving setup
  // inside the try: whatever sessions were seeded before this point still need deleting, and
  // only `finally` runs after a throw. process.exit would skip straight past it.
  if (errors.length) throw new Error(`setup failed:\n${errors.join("\n")}`);

  // ── Drive the UI ─────────────────────────────────────────────────────────────────────────
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });

  const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });

  // A settle wait after every navigation, not just a `waitForSelector` on some piece of text.
  // The dev server (Turbopack, unminified) paints the SSR HTML well before React finishes
  // hydrating it; a `waitForSelector` resolves on that HTML alone. Interacting immediately —
  // exactly what Playwright does, faster than a human ever could — lands mid-hydration and Base
  // UI's Field/Input primitive (under the sidebar's and the table's search boxes) then reports a
  // real but synthetic-speed-only hydration mismatch (a `caret-color` inline style). A fixed
  // settle delay after each `goto` reproducibly avoids the race; the original brief's script hit
  // this intermittently depending on exactly where in the run it happened to interact mid-flight.
  async function goto(url) {
    await page.goto(url);
    await page.waitForTimeout(1000);
  }

  log("Signing in through the UI...");
  await goto(`${FRONT}/?auth=signin&next=/dashboard`);
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole("button", { name: /sign in|log in/i }).click();
  // Matched on the URL's pathname, not the whole string: the sign-in page itself carries
  // `next=/dashboard` in its query string, so a plain /\/dashboard/ regex against the full URL
  // matches before any navigation happens at all.
  await page.waitForURL((url) => url.pathname.startsWith("/dashboard"), { timeout: 15_000 });
  if (page.url().includes("/register/complete")) {
    errors.push("landed on /register/complete despite a phone number supplied at register");
    await shot("00-unexpected-complete-profile");
  }

  // The rail and the MVP Plan table both have a "Search sessions" labelled input on this page,
  // so every lookup below is scoped to the sidebar or the main content — an unscoped getByLabel
  // is ambiguous here.
  const sidebar = page.locator('[data-slot="sidebar"]');
  const main = page.locator('[data-slot="sidebar-inset"]');
  // The sidebar's [data-sidebar='menu-item'] rows are not unique to the session rail — the
  // primary nav (Dashboard / MVP Plan / Projects / Documentation) renders four of them too,
  // above the rail. Only a session row carries a SessionMenu (the "Actions for …" kebab), so
  // that is what distinguishes an actual session row from a nav row.
  const sessionRow = (n) =>
    sidebar
      .locator("[data-sidebar='menu-item']")
      .filter({ has: page.locator("[aria-label^='Actions for']") })
      .nth(n);

  await goto(`${FRONT}/dashboard/plan`);
  await page.waitForSelector("text=Today", { timeout: 15_000 });
  await shot("01-sidebar-and-table");

  log("Row hover kebab...");
  await sessionRow(0).hover();
  await shot("02-row-hover-kebab");

  log("Sidebar search...");
  await sidebar.getByLabel("Search sessions").fill("tutoring");
  await page.waitForTimeout(600);
  const searchRows = await sidebar
    .locator("[data-sidebar='menu-item']")
    .filter({ has: page.locator("[aria-label^='Actions for']") })
    .count();
  if (searchRows !== distinctiveTitles.length) {
    errors.push(`sidebar search for "tutoring" matched ${searchRows} rows, expected ${distinctiveTitles.length}`);
  }
  await shot("03-sidebar-search");
  await sidebar.getByLabel("Search sessions").fill("");
  await page.waitForTimeout(300);

  log("Command palette...");
  await page.keyboard.press("Control+K");
  await page.waitForSelector("text=Go to", { timeout: 5_000 });
  await shot("04-command-palette");
  await page.keyboard.press("Escape");

  log("Infinite scroll...");
  await page.evaluate(() => {
    const el = document.querySelector("[data-sidebar='content']");
    if (el) el.scrollTop = el.scrollHeight;
  });
  await page.waitForTimeout(800);
  const rows = await sidebar
    .locator("[data-sidebar='menu-item']")
    .filter({ has: page.locator("[aria-label^='Actions for']") })
    .count();
  if (rows <= 20) errors.push(`infinite scroll did not load a second page (rows=${rows})`);
  await shot("05-sidebar-paged");

  log("Delete with undo...");
  await sessionRow(0).hover();
  await sessionRow(0).getByLabel(/^Actions for/).click();
  await page.getByRole("menuitem", { name: /delete session/i }).click();
  await page.getByRole("button", { name: /^delete$/i }).click();
  await page.waitForSelector("text=Session deleted", { timeout: 5_000 });
  // The toast slides in over ~500ms (translateY(150%) -> resting); a screenshot taken the
  // instant the text exists in the DOM catches it mid-slide, with the description clipped off
  // the bottom of the viewport.
  await page.waitForTimeout(700);
  await shot("06-undo-toast");
  await page.getByRole("button", { name: /undo/i }).click();
  await page.waitForTimeout(300);

  log("Archive a session so the archived filter has a row to show...");
  await sessionRow(1).hover();
  await sessionRow(1).getByLabel(/^Actions for/).click();
  await page.getByRole("menuitem", { name: /^archive$/i }).click();
  await page.waitForSelector("text=Session archived", { timeout: 5_000 });
  await page.waitForTimeout(300);

  log("Archived filter...");
  await goto(`${FRONT}/dashboard/plan?status=ARCHIVED`);
  await main.getByText("Archived", { exact: true }).first().waitFor();
  await shot("07-table-archived-filter");

  log("Projects (expected: empty state, this account has none)...");
  await goto(`${FRONT}/dashboard/projects`);
  await page.waitForSelector("text=Projects", { timeout: 10_000 });
  await shot("08-projects");

  log("Mobile viewport...");
  await page.setViewportSize({ width: 390, height: 844 });
  await goto(`${FRONT}/dashboard/plan`);
  await page.waitForTimeout(500);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  if (overflow) errors.push("mobile viewport scrolls horizontally (documentElement.scrollWidth > clientWidth)");
  await shot("09-mobile-plan");
} catch (error) {
  errors.push(error instanceof Error ? error.message : String(error));
} finally {
  // ── 3. Cleanup — runs whether the run above passed, failed an assertion, or threw ──────────
  //
  // Deletes every session this run created, through the same DELETE /chat/sessions/:id the
  // product itself uses (see chat.routes.ts), with the run's own bearer token — so cleanup can
  // never reach past what this run owns. `sessionIds` holds whatever was seeded even on a
  // partial-seed failure, which is exactly what needs deleting in that case too.
  //
  // This is a partial teardown, not a full one: there is no endpoint that deletes an account row
  // (see auth.routes.ts — register/login/google/refresh/logout/me/complete-profile/logout-all/
  // avatar, and nothing else), so the throwaway smoke+<timestamp>@example.com account itself is
  // NOT removable from here and is left behind in the one shared Cloud SQL database. What this
  // teardown removes is everything that made the old leftover risky to find and use: the
  // account's password is now a random, unlogged UUID rather than a fixed, guessable one, and
  // its sessions (which carried the actual seeded plan content) are deleted. A stray empty
  // account with an unknown password is a much smaller footprint than 25 loginable, readable
  // sessions.
  if (browser) await browser.close().catch(() => {});

  if (sessionIds.length > 0) {
    log(`Deleting ${sessionIds.length} seeded sessions...`);
    const deleteFailures = [];
    for (const id of sessionIds) {
      try {
        const r = await fetch(`${API}/chat/sessions/${id}`, { method: "DELETE", headers: auth });
        if (!r.ok && r.status !== 404) deleteFailures.push(`delete session ${id} failed: ${r.status}`);
      } catch (e) {
        deleteFailures.push(`delete session ${id} failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    if (deleteFailures.length) errors.push(...deleteFailures);
  }
}

if (errors.length) {
  console.error(`FAIL\n${errors.join("\n")}`);
  process.exitCode = 1;
} else {
  console.log("PASS");
  process.exitCode = 0;
}
