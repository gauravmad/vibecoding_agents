"use client";

import * as React from "react";

/**
 * Reveals `text` from the moment the calling component mounts, `by` a character or a word at a
 * time. Mount-driven, so a scene that mounts its line when the scroll step arrives gets the
 * typing for free, and scrolling back unmounts it. Reduced motion shows the whole text.
 */
export function useTyped(text: string, { by = "char", every = 22 }: { by?: "char" | "word"; every?: number } = {}) {
  const units = React.useMemo(() => (by === "word" ? text.split(/(?<=\s)/) : [...text]), [text, by]);
  const [n, setN] = React.useState(0);
  const [reduce, setReduce] = React.useState(false);

  React.useEffect(() => {
    setReduce(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  React.useEffect(() => {
    if (reduce || n >= units.length) return;
    const t = window.setTimeout(() => setN(n + 1), every);
    return () => window.clearTimeout(t);
  }, [reduce, n, units.length, every]);

  const shown = reduce ? units.length : n;
  return { text: units.slice(0, shown).join(""), done: shown >= units.length };
}
