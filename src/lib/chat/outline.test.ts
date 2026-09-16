import { describe, expect, it } from "vitest";
import {
  extractHeadings,
  extractSources,
  extractTitle,
  headingIdsByLine,
  slugify,
} from "@/lib/chat/outline";

describe("slugify", () => {
  it("lowercases, strips punctuation and joins with hyphens", () => {
    expect(slugify("Build this — and only this")).toBe("build-this-and-only-this");
    expect(slugify("What's missing?")).toBe("whats-missing");
  });
  it("never returns an empty string", () => {
    expect(slugify("###")).toBe("section");
  });
});

describe("extractHeadings", () => {
  it("takes level two and three headings in document order", () => {
    const md = "# Title\n\nprose\n\n## At a glance\n\n### Stack\n\n## Sources\n";
    expect(extractHeadings(md)).toEqual([
      { depth: 2, text: "At a glance", id: "at-a-glance" },
      { depth: 3, text: "Stack", id: "stack" },
      { depth: 2, text: "Sources", id: "sources" },
    ]);
  });

  it("ignores a hash inside a fenced code block", () => {
    const md = "## Real\n\n```\n## Not a heading\n```\n\n## Also real\n";
    expect(extractHeadings(md).map((h) => h.text)).toEqual(["Real", "Also real"]);
  });

  it("disambiguates repeated headings so anchors stay unique", () => {
    expect(extractHeadings("## Sources\n\n## Sources\n").map((h) => h.id)).toEqual(["sources", "sources-2"]);
  });

  it("returns an empty list for a document with no headings", () => {
    expect(extractHeadings("just prose\n")).toEqual([]);
  });

  it("labels a heading with its rendered text, not its markdown", () => {
    // The rail shows this text, so `**` and backticks would read as noise; a closing hash run
    // is optional ATX syntax, not part of the title.
    expect(extractHeadings("## **Risks** in `auth` ##\n")).toEqual([
      { depth: 2, text: "Risks in auth", id: "risks-in-auth" },
    ]);
  });

  it("does not end a tilde fence on a backtick line", () => {
    const md = "~~~\n```\n## Still code\n~~~\n\n## After\n";
    expect(extractHeadings(md).map((h) => h.text)).toEqual(["After"]);
  });
});

describe("headingIdsByLine", () => {
  it("keys each outline anchor by its 1-based source line", () => {
    const md = "# Title\n\n## At a glance\n\n### Stack\n\n## Sources\n\n## Sources\n";
    expect([...headingIdsByLine(md)]).toEqual([
      [3, "at-a-glance"],
      [5, "stack"],
      [7, "sources"],
      [9, "sources-2"],
    ]);
  });

  it("counts CRLF line endings as one line", () => {
    expect([...headingIdsByLine("# T\r\n\r\n## A\r\n")]).toEqual([[3, "a"]]);
  });
});

describe("extractTitle", () => {
  it("reads the first level-one heading", () => {
    expect(extractTitle("# Women-only ride hailing\n\n## At a glance\n")).toBe("Women-only ride hailing");
  });

  it("returns null when there is none outside a code block", () => {
    expect(extractTitle("```\n# not a title\n```\n\n## At a glance\n")).toBeNull();
  });
});

describe("extractSources", () => {
  const md = [
    "# Plan",
    "",
    "## CTO review",
    "",
    "Razorpay settles in two days [1].",
    "",
    "## Sources",
    "",
    "1. [Razorpay settlements](https://razorpay.com/docs/settlements) — razorpay.com",
    "2. [Payment aggregators (RBI)](https://en.wikipedia.org/wiki/Payment_(finance)) — en.wikipedia.org",
    "",
    "---",
    "",
    "1. [Not a source](https://example.com) — example.com",
    "",
  ].join("\n");

  it("parses the numbered list under the Sources heading", () => {
    expect(extractSources(md)).toEqual([
      {
        n: 1,
        title: "Razorpay settlements",
        url: "https://razorpay.com/docs/settlements",
        domain: "razorpay.com",
      },
      {
        n: 2,
        title: "Payment aggregators (RBI)",
        url: "https://en.wikipedia.org/wiki/Payment_(finance)",
        domain: "en.wikipedia.org",
      },
    ]);
  });

  it("returns an empty list when the plan has no sources", () => {
    expect(extractSources("# Plan\n\n## At a glance\n\n- **Tier:** 1\n")).toEqual([]);
  });
});
