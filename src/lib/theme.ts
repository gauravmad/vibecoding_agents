/**
 * Theme constants, shared by the pre-paint script and the React provider.
 *
 * They live apart from both because the script is a server component and the provider is a
 * client one, and the storage key MUST be the same string in each. When it was not, the
 * script read nothing, the provider wrote somewhere else, and the page flashed the wrong
 * colour on every load — a bug that looks like a rendering problem and is really a typo.
 */

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "theme";

export const DEFAULT_THEME: Theme = "dark";

export function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

/**
 * Put the theme on the document.
 *
 * Called directly by `setTheme` rather than from an effect, so the class is on `<html>`
 * before the caller's next line runs. The theme switch depends on that: it wraps the change
 * in `flushSync` inside `document.startViewTransition`, and the View Transition snapshots
 * the DOM the instant that callback returns. A class applied one tick later is a class the
 * animation never sees.
 */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(theme);
  root.style.colorScheme = theme;
}
