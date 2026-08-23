import { THEME_STORAGE_KEY, type Theme } from "@/lib/theme";

/**
 * The pre-paint theme script.
 *
 * Deliberately a SERVER component. Its entire job is to run before React exists — reading
 * the stored choice and putting the class on `<html>` so the first painted frame is already
 * the right colour. A script that only runs after hydration is a script that has let the
 * founder see a white flash first.
 *
 * This is also the fix for React 19's *"Encountered a script tag while rendering React
 * component"* warning. `next-themes` renders exactly this script from inside a client
 * component, where React never executes it and rightly complains. Rendered from the server
 * it lands in the HTML, runs before anything else, and React has nothing to warn about.
 *
 * The body is inlined as a string rather than a function reference because it must be
 * self-contained: it executes standalone in the document, with no bundler, no imports and
 * no React.
 *
 * `dangerouslySetInnerHTML` is safe here and only here: the two interpolated values are a
 * module constant and a `"light" | "dark"` union, both passed through `JSON.stringify`. No
 * caller can route user input into this string, and none should ever be allowed to.
 */
export function ThemeScript({ defaultTheme = "dark" as Theme }: { defaultTheme?: Theme }) {
  const js = `
(function () {
  try {
    var key = ${JSON.stringify(THEME_STORAGE_KEY)};
    var stored = localStorage.getItem(key);
    var theme = stored === "light" || stored === "dark" ? stored : ${JSON.stringify(defaultTheme)};
    var root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
    /* Tells the browser which form controls and scrollbars to draw, so they match the page
       on the very first frame rather than snapping a moment later. */
    root.style.colorScheme = theme;
  } catch (e) {
    /* Private browsing and blocked site data both make localStorage throw on READ. Falling
       through leaves the class the server rendered, which is the default theme — the right
       outcome, and better than a page that fails to paint. */
  }
})();
`.trim();

  return <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: js }} />;
}
