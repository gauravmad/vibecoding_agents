import { DEFAULT_THEME, THEME_STORAGE_KEY, type Theme } from "@/lib/theme";

/**
 * The pre-paint theme script.
 *
 * Its whole job is to run before React exists — reading the stored choice and putting the
 * class on `<html>` so the first painted frame is already the right colour. A script that
 * only runs after hydration is a script that has let the founder see a white flash first.
 *
 * **A plain `<script>`, deliberately, and from a server component.**
 *
 * `next/script` with `beforeInteractive` was tried and reverted: measured at document
 * commit, the theme class was NOT yet applied, so it reintroduced the flash this component
 * exists to prevent. React 19 may warn that a script rendered by a component does not
 * execute on the client — but this one is not meant to run on the client. It runs once, in
 * the server-rendered HTML, before React loads, which is the only moment that matters.
 *
 * If that warning is ever reproduced on a specific route, the fix is to render the class
 * server-side from a cookie and delete this file — not to move the script somewhere it
 * fires too late. That trade costs static rendering of the landing page, which is why it
 * has not been taken yet.
 *
 * The body is inlined as a string rather than a function because it must be self-contained:
 * it executes standalone in the document, with no bundler, no imports and no React.
 *
 * `dangerouslySetInnerHTML` is safe here and only here: the two interpolated values are a
 * module constant and a `"light" | "dark"` union, both passed through `JSON.stringify`. No
 * caller can route user input into this string, and none should ever be allowed to.
 */
export function ThemeScript({ defaultTheme = DEFAULT_THEME }: { defaultTheme?: Theme }) {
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
