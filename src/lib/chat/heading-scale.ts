/**
 * What `#`, `##` and `###` become, in the two surfaces `Markdown` renders for.
 *
 * Pulled out of `markdown.tsx` as plain data — no React, no JSX — for one reason: this project
 * tests React trees in a real browser, not jsdom (see `vitest.config.ts`), so a mapping that only
 * existed as JSX inside the component could never be pinned by a unit test. As a table, it can.
 * `markdown.tsx` reads this rather than hard-coding tag/class pairs inline, so the test and the
 * render can never quietly drift apart.
 *
 * Two scales:
 *  - `"chat"` — the transcript, and the default everywhere `Markdown` is used. A reply is not a
 *    document: none of the three levels are a real `<h1>`/`<h2>`/`<h3>`, and they separate mostly
 *    by weight and colour rather than by size. Handing a screen reader a heading outline for every
 *    chat turn, or a printed transcript an h1 per reply, is not what a chat message is.
 *  - `"document"` — the plan document page ONLY, opted into explicitly. Real `<h1>`/`<h2>`/`<h3>`,
 *    because that page is the one surface in the workspace a founder prints, saves as a PDF or
 *    hands to a cofounder — a screen reader and a PDF outline both need real heading semantics,
 *    and the sizes need to read as a document against its 14.5px body: a clear title, a clearly
 *    subordinate section heading, and a third level that stays distinct but quiet.
 */

export type HeadingScale = "chat" | "document";
export type HeadingLevel = 1 | 2 | 3;
export type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5";

export type HeadingStyle = { tag: HeadingTag; className: string };

// None of the three levels is a real heading element — see the module comment. Sizes and weights
// are exactly what shipped before this table existed; this scale must never change by accident.
const CHAT: Record<HeadingLevel, HeadingStyle> = {
  1: { tag: "h4", className: "mt-6 mb-2 font-heading text-[15.5px] font-semibold tracking-tight first:mt-0" },
  2: { tag: "h4", className: "mt-6 mb-2 font-heading text-[15px] font-semibold tracking-tight first:mt-0" },
  3: { tag: "h5", className: "mt-5 mb-1.5 font-heading text-[14.5px] font-medium tracking-tight first:mt-0" },
};

// Real headings, house tokens throughout: `font-heading` (Poppins) as every other page heading in
// this app uses, the existing colour tokens (no new palette), `text-balance` so a long title or
// section heading wraps on a sensible line break, and top/bottom spacing built for a long
// scrolling page rather than a chat bubble. `text-2xl`/`text-lg`/`text-base` are the same scale
// the rest of the dashboard already uses for a page title, a section heading and a card heading
// respectively (see `dashboard-overview.tsx`, `settings/page.tsx`) — not a new set of numbers.
const DOCUMENT: Record<HeadingLevel, HeadingStyle> = {
  1: { tag: "h1", className: "mb-4 font-heading text-2xl font-semibold tracking-tight text-balance first:mt-0" },
  2: { tag: "h2", className: "mt-10 mb-3 font-heading text-lg font-semibold tracking-tight text-balance first:mt-0" },
  3: { tag: "h3", className: "mt-7 mb-2 font-heading text-base font-medium tracking-tight first:mt-0" },
};

/** The element and classes `#`/`##`/`###` (level 1/2/3) render as, at the given scale. */
export function headingStyle(scale: HeadingScale, level: HeadingLevel): HeadingStyle {
  return (scale === "document" ? DOCUMENT : CHAT)[level];
}

/**
 * `className`, with `scroll-mt-6` appended — for a heading that carries an anchor id, so a
 * heading reached from the outline rail lands with air above it rather than flush against the
 * top edge of the scroller. Only `##`/`###` ever carry an id (see `headingIdsByLine` in
 * `outline.ts`), so only those call this.
 */
export function withScrollMargin(className: string): string {
  return `${className} scroll-mt-6`;
}
