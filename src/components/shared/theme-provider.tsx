"use client";

import * as React from "react";

import { applyTheme, DEFAULT_THEME, isTheme, THEME_STORAGE_KEY, type Theme } from "@/lib/theme";

/**
 * Theme state, for the toggle.
 *
 * Replaces `next-themes`, which rendered its pre-paint script from inside a client
 * component — where React 19 correctly warns that a `<script>` will never execute. The
 * script has moved to `<ThemeScript />`, a server component, so it now lands in the HTML
 * and actually runs before first paint. What is left is this: remembering the choice and
 * telling the toggle which icon to show.
 *
 * The whole surface is one boolean, because `enableSystem` was already off — the product
 * ships dark and the founder may choose light. Following the OS instead is a feature
 * nobody asked for and the code to support it is most of what this file is not.
 */

type ThemeContextValue = {
  theme: Theme;
  /** Identical to `theme`. Kept so the API reads the same as it did, and so a future
   *  "follow the system" mode has an obvious place to differ. */
  resolvedTheme: Theme;
  setTheme: (theme: Theme) => void;
};

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

export function ThemeProvider({
  children,
  defaultTheme = DEFAULT_THEME,
}: {
  children: React.ReactNode;
  defaultTheme?: Theme;
}) {
  /**
   * Seeded from the default, not from localStorage.
   *
   * Reading storage during render would produce different markup on the server and the
   * client, which is a hydration mismatch. The DOM is already correct by this point —
   * `ThemeScript` set the class before React loaded — so this state only has to catch up,
   * which the effect below does on mount.
   */
  const [theme, setThemeState] = React.useState<Theme>(defaultTheme);

  React.useEffect(() => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (isTheme(stored)) setThemeState(stored);
    } catch {
      // Blocked site data. The default stands, and the page is still usable.
    }
  }, []);

  const setTheme = React.useCallback((next: Theme) => {
    // Applied to the DOM FIRST and synchronously. The toggle calls this inside
    // `flushSync` within a View Transition, and the transition snapshots the document the
    // moment that callback returns — a class written from an effect arrives too late and
    // the sweep animates between two identical frames.
    applyTheme(next);
    setThemeState(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // The theme still changes for this session; it just will not be remembered.
    }
  }, []);

  /**
   * Keep tabs in step.
   *
   * `storage` fires only in the OTHER tabs, so this cannot loop back on itself. Without it,
   * switching to light in one tab leaves every other tab dark until it is reloaded.
   */
  React.useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY || !isTheme(event.newValue)) return;
      applyTheme(event.newValue);
      setThemeState(event.newValue);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const value = React.useMemo<ThemeContextValue>(
    () => ({ theme, resolvedTheme: theme, setTheme }),
    [theme, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = React.useContext(ThemeContext);
  if (context === null) {
    throw new Error("useTheme must be used inside <ThemeProvider>");
  }
  return context;
}
