/**
 * Theme constants, shared by the server layout and the client provider.
 *
 * The theme lives in a COOKIE rather than localStorage. That is not a storage preference —
 * it is what removes the pre-paint script entirely. localStorage cannot be read on the
 * server, so a localStorage theme has to be applied by a script that runs before React,
 * and React 19 warns (correctly) that a `<script>` rendered by a component never executes
 * on the client:
 *
 *     Encountered a script tag while rendering React component.
 *
 * A cookie travels with the request, so the server can put the class on `<html>` itself.
 * No script, no flash, and no way for that warning to occur — the tree contains no script
 * element to encounter.
 *
 * The cost, stated plainly: reading a cookie opts the root layout out of static rendering,
 * so the landing page is server-rendered per request instead of prerendered.
 */

export type Theme = "light" | "dark";

export const THEME_COOKIE = "theme";

export const DEFAULT_THEME: Theme = "dark";

/** A year. Long enough that a founder sets it once and never thinks about it again. */
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

/**
 * Put the theme on the document and remember it.
 *
 * The class is applied directly rather than from an effect, so it is on `<html>` before the
 * caller's next line runs. The theme switch depends on that: it wraps the change in
 * `flushSync` inside `document.startViewTransition`, and the transition snapshots the DOM
 * the moment that callback returns. A class applied one tick later is a class the sweep
 * animation never sees.
 *
 * `SameSite=Lax` because this is a display preference, not a credential — it needs to
 * survive following a link into the app, and nothing about it is worth protecting.
 */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(theme);
  root.style.colorScheme = theme;

  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=${ONE_YEAR_SECONDS}; SameSite=Lax`;
}
