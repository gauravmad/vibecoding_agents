"use client";

import { useEffect } from "react";

/**
 * Applies `.theme-nexus` to <html> for as long as the workspace is mounted.
 *
 * On <html> rather than on the shell element, because Base UI portals — dropdowns, dialogs,
 * tooltips — mount on document.body, outside the sidebar tree. A theme scoped to the shell
 * would leave every popover rendering in the landing page's indigo while the surface behind it
 * is the workspace blue.
 *
 * Removed on unmount so navigating back to the marketing site restores AI CTO's own palette.
 */
export function WorkspaceTheme() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("theme-nexus");
    return () => root.classList.remove("theme-nexus");
  }, []);

  return null;
}
