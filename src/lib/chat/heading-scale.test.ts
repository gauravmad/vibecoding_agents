import { describe, expect, it } from "vitest";

import { headingStyle, withScrollMargin } from "@/lib/chat/heading-scale";

/**
 * Pins the ONE table `Markdown` reads to decide what `#`/`##`/`###` become.
 *
 * Two things must hold forever:
 *  - "chat" is untouched. The transcript has never rendered a real `<h1>`/`<h2>`/`<h3>` — all
 *    three levels are small, non-semantic elements that separate by weight and colour, per
 *    `markdown.tsx`'s own comment. If this table ever drifts, a chat reply silently gets a
 *    different size or a real heading tag it was never meant to have.
 *  - "document" is real headings, sized as a document against 14.5px body text: a clear title
 *    (`h1`), a subordinate section (`h2`), a quiet third level (`h3`) — not three flavours of the
 *    same size, which was exactly Finding 1 of the whole-branch review.
 */
describe("headingStyle", () => {
  it("chat: keeps # and ## as non-semantic h4s, and ### as a non-semantic h5 — exact classes, unchanged", () => {
    expect(headingStyle("chat", 1)).toEqual({
      tag: "h4",
      className: "mt-6 mb-2 font-heading text-[15.5px] font-semibold tracking-tight first:mt-0",
    });
    expect(headingStyle("chat", 2)).toEqual({
      tag: "h4",
      className: "mt-6 mb-2 font-heading text-[15px] font-semibold tracking-tight first:mt-0",
    });
    expect(headingStyle("chat", 3)).toEqual({
      tag: "h5",
      className: "mt-5 mb-1.5 font-heading text-[14.5px] font-medium tracking-tight first:mt-0",
    });
  });

  it("document: # is a real h1, ## a real h2, ### a real h3 — three distinct semantic levels", () => {
    expect(headingStyle("document", 1).tag).toBe("h1");
    expect(headingStyle("document", 2).tag).toBe("h2");
    expect(headingStyle("document", 3).tag).toBe("h3");

    // Every level distinct from the other two — the bug this fixes was all three reading as the
    // near-identical size.
    const sizes = [1, 2, 3].map((level) => headingStyle("document", level as 1 | 2 | 3).className);
    expect(new Set(sizes).size).toBe(3);
  });

  it("document: exact classes — house tokens (font-heading, text-balance), reading as a document", () => {
    expect(headingStyle("document", 1)).toEqual({
      tag: "h1",
      className: "mb-4 font-heading text-2xl font-semibold tracking-tight text-balance first:mt-0",
    });
    expect(headingStyle("document", 2)).toEqual({
      tag: "h2",
      className: "mt-10 mb-3 font-heading text-lg font-semibold tracking-tight text-balance first:mt-0",
    });
    expect(headingStyle("document", 3)).toEqual({
      tag: "h3",
      className: "mt-7 mb-2 font-heading text-base font-medium tracking-tight first:mt-0",
    });
  });

  it("document and chat never share a tag at the same level (the whole point of the opt-in)", () => {
    for (const level of [1, 2, 3] as const) {
      expect(headingStyle("document", level).tag).not.toBe(headingStyle("chat", level).tag);
    }
  });
});

describe("withScrollMargin", () => {
  it("appends scroll-mt-6 for a heading that carries an anchor id, without disturbing the rest", () => {
    expect(withScrollMargin("a b c")).toBe("a b c scroll-mt-6");
  });
});
