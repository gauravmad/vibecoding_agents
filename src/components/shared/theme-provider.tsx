"use client";

import * as React from "react";

import { applyTheme, DEFAULT_THEME, type Theme } from "@/lib/theme";

/**
 * Theme state, for the toggle.
 *
 * Deliberately small. The server already applied the theme to `<html>` from the request
 * cookie, so this does not have to get the page looking right — it only has to remember
 * what was chosen, so the toggle can show the correct icon, and write the change.
 *
 * `initialTheme` comes from the server, which is what removes the hydration problem the
 * previous version had to work around: there is no moment where the DOM and this state
 * disagree, and nothing to reconcile in an effect on mount.
 *
 * `enableSystem` is not offered. The product ships dark and a founder may choose light;
 * following the OS is a feature nobody asked for, and supporting it is most of what this
 * file is not.
 */

type ThemeContextValue = {
  theme: Theme;
  /** Identical to `theme`. Kept so the API reads the same, and so a future
   *  "follow the system" mode has an obvious place to differ. */
  resolvedTheme: Theme;
  setTheme: (theme: Theme) => void;
};

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

export function ThemeProvider({
  children,
  initialTheme = DEFAULT_THEME,
}: {
  children: React.ReactNode;
  initialTheme?: Theme;
}) {
  const [theme, setThemeState] = React.useState<Theme>(initialTheme);

  const setTheme = React.useCallback((next: Theme) => {
    // Applied to the DOM FIRST and synchronously. The toggle calls this inside `flushSync`
    // within a View Transition, and the transition snapshots the document the moment that
    // callback returns — a class written from an effect arrives too late and the sweep
    // animates between two identical frames.
    applyTheme(next);
    setThemeState(next);
  }, []);

  /**
   * Keep other tabs in step.
   *
   * A cookie fires no storage event, so this polls on focus rather than listening. Cheap,
   * and it covers the case that actually happens: switching theme in one tab and coming
   * back to another. A founder does not sit watching two tabs change colour in real time.
   */
  React.useEffect(() => {
    const sync = () => {
      const match = document.cookie.match(/(?:^|;\s*)theme=(light|dark)/);
      const current = match?.[1] as Theme | undefined;
      if (current && current !== theme) {
        applyTheme(current);
        setThemeState(current);
      }
    };
    window.addEventListener("focus", sync);
    return () => window.removeEventListener("focus", sync);
  }, [theme]);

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
