import { describe, expect, it } from "vitest";

import { citationHref, splitCitations, toCitationItems } from "@/lib/chat/citations";

const sources = [
  { n: 1, title: "Supabase pricing", url: "https://a.example/p", domain: "a.example" },
  { n: 2, title: "Vercel pricing", url: "https://b.example/q", domain: "b.example" },
];

describe("toCitationItems", () => {
  it("maps sources onto the citation shape, keyed by url", () => {
    expect(toCitationItems(sources)).toEqual([
      { id: "https://a.example/p", title: "Supabase pricing", domain: "a.example", url: "https://a.example/p" },
      { id: "https://b.example/q", title: "Vercel pricing", domain: "b.example", url: "https://b.example/q" },
    ]);
  });

  it("returns an empty list for no sources", () => {
    expect(toCitationItems([])).toEqual([]);
    expect(toCitationItems(null)).toEqual([]);
  });
});

describe("citationHref", () => {
  it("resolves a marker number to its source url", () => {
    expect(citationHref(sources, 2)).toBe("https://b.example/q");
  });

  it("returns null for a number with no source, so the text stays plain", () => {
    expect(citationHref(sources, 9)).toBeNull();
    expect(citationHref([], 1)).toBeNull();
  });
});

describe("splitCitations", () => {
  it("returns the whole string as one text token when there are no markers", () => {
    expect(splitCitations("hello world")).toEqual([{ text: "hello world" }]);
  });

  it("splits out one marker", () => {
    expect(splitCitations("hello [1] world")).toEqual([
      { text: "hello " },
      { n: 1 },
      { text: " world" },
    ]);
  });

  it("splits out two markers", () => {
    expect(splitCitations("a [1] b [2] c")).toEqual([
      { text: "a " },
      { n: 1 },
      { text: " b " },
      { n: 2 },
      { text: " c" },
    ]);
  });

  it("handles a marker at the very start, with no leading text token", () => {
    expect(splitCitations("[1] hello")).toEqual([{ n: 1 }, { text: " hello" }]);
  });

  it("leaves a non-numeric bracket as plain text", () => {
    expect(splitCitations("see [abc] here")).toEqual([{ text: "see [abc] here" }]);
  });

  it("leaves a marker with no matching source as plain text (via citationHref, not splitCitations)", () => {
    // splitCitations only tokenises; whether [9] resolves is citationHref's job.
    expect(splitCitations("cite [9] here")).toEqual([
      { text: "cite " },
      { n: 9 },
      { text: " here" },
    ]);
    expect(citationHref(sources, 9)).toBeNull();
  });

  it("returns an empty text token for an empty string", () => {
    expect(splitCitations("")).toEqual([{ text: "" }]);
  });

  /*
   * Found live: a grounded research answer does not always cite one source at a time — a claim
   * backed by several sources came back from the model as `[1, 4]`, not `[1][4]`. Each number
   * in the group becomes its own token, joined by a plain ", " text run.
   */
  it("splits a comma-grouped citation into one token per number", () => {
    expect(splitCitations("costs average $500/mo [1, 4] in year one")).toEqual([
      { text: "costs average $500/mo " },
      { n: 1 },
      { text: ", " },
      { n: 4 },
      { text: " in year one" },
    ]);
  });

  it("splits a three-way comma-grouped citation the same way", () => {
    expect(splitCitations("[14, 19, 2]")).toEqual([
      { n: 14 },
      { text: ", " },
      { n: 19 },
      { text: ", " },
      { n: 2 },
    ]);
  });
});
