"use client";

import * as React from "react";

/** Tiny haptics helper — no-ops wherever the Vibration API is unavailable. */
export function useHaptics() {
  return React.useMemo(
    () => ({
      select() {
        try {
          navigator.vibrate?.(8);
        } catch {
          // haptics are a nicety, never an error
        }
      },
    }),
    []
  );
}
