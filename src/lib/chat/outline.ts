import type { Source } from "@/lib/chat/api";

/**
 * The plan document's structure, read straight off the markdown the backend renders.
 *
 * The outline rail links to headings, and `Markdown` has to put the matching ids on them. Both
 * come from here so there is ONE place anchors are generated: if the rail and the renderer each
 * slugged heading text on their own, the first disagreement (a repeated "Sources", a heading
 * with `**` in it) would be a rail entry that silently scrolls nowhere.
 *
 * Deliberately a line scanner rather than a second markdown parse. The only syntax that can
 * make a `## ` line NOT a heading in this document is a fenced code block, and tracking fences
 * is a handful of lines; pulling remark in here would put a full parser on the server path of a
 * page that already parses the same text once to render it.
 */

export type Heading = { depth: 2 | 3; text: string; id: string };

type Line = { number: number; text: string };

/** An opening or closing fence: three or more backticks or tildes, indented at most 3 spaces. */
const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const HEADING = /^ {0,3}(##|###)\s+(.+?)\s*$/;
const TITLE = /^ {0,3}#\s+(.+?)\s*$/;
/** A numbered source line, as the backend writes it: `1. [Title](url) — domain`. */
const SOURCE = /^\s*(\d+)\.\s+\[(.*)\]\((\S+)\)(?:\s+—\s+(.*?))?\s*$/;
const THEMATIC_BREAK = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
const SECTION_END = /^ {0,3}#{1,2}\s/;

/**
 * Every line that is not inside a fenced code block, numbered from 1.
 *
 * Line numbers are counted the way remark counts them — CRLF is one line ending, a bare CR is
 * another — because `Markdown` matches ids to headings by the source line its parser reports.
 *
 * A fence closes only on the same character, at least as long as the opener, with nothing else
 * on the line: that is CommonMark's rule, and it is what keeps a ``` line inside a ~~~ block
 * from ending it early. An unclosed fence runs to the end of the document, as it renders.
 */
function proseLines(markdown: string): Line[] {
  const lines: Line[] = [];
  let fence: string | null = null;

  markdown.split(/\r\n|\r|\n/).forEach((text, index) => {
    const marker = FENCE.exec(text)?.[1];
    if (fence === null) {
      if (marker) fence = marker;
      else lines.push({ number: index + 1, text });
      return;
    }
    if (marker && marker[0] === fence[0] && marker.length >= fence.length && text.trim() === marker) {
      fence = null;
    }
  });

  return lines;
}

/**
 * A heading's text as it reads on screen: emphasis, code and link syntax removed, and the
 * optional closing run of `#` that ATX headings allow.
 */
function plain(raw: string): string {
  return raw
    .replace(/\s+#+$/, "")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`+([^`]*)`+/g, "$1")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/(^|\W)_([^_]+)_(?=\W|$)/g, "$1$2")
    .trim();
}

/**
 * A URL fragment for a heading.
 *
 * Letters and digits in any script survive, so a heading written in Hindi still gets a
 * readable anchor rather than collapsing to the fallback. Hyphen runs collapse along with
 * whitespace, so "Build — and only this" does not become `build---and-only-this`.
 */
export function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "section";
}

type LocatedHeading = Heading & { line: number };

function locateHeadings(markdown: string): LocatedHeading[] {
  const used = new Set<string>();
  const headings: LocatedHeading[] = [];

  for (const { number, text } of proseLines(markdown)) {
    const match = HEADING.exec(text);
    if (!match) continue;
    const label = plain(match[2]);
    if (!label) continue;

    // Checked against every id handed out so far, not a per-slug counter: "Sources", "Sources"
    // and then a heading literally called "Sources 2" would otherwise both claim `sources-2`.
    const base = slugify(label);
    let id = base;
    for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`;
    used.add(id);

    headings.push({ depth: match[1].length === 2 ? 2 : 3, text: label, id, line: number });
  }

  return headings;
}

/** The level-two and level-three headings, in document order, each with a unique anchor. */
export function extractHeadings(markdown: string): Heading[] {
  return locateHeadings(markdown).map(({ depth, text, id }) => ({ depth, text, id }));
}

/**
 * The same anchors, keyed by the 1-based source line of the heading they belong to.
 *
 * Keyed by line rather than by text because text cannot tell two "Sources" headings apart, and
 * both must get different ids. The line is also the one thing the renderer can read about a
 * heading without re-deriving anything: react-markdown hands every component its source
 * position, and `rehype-sanitize` carries positions through.
 */
export function headingIdsByLine(markdown: string): Map<number, string> {
  return new Map(locateHeadings(markdown).map((heading) => [heading.line, heading.id]));
}

/** The document's title — its first level-one heading — or null when it has none. */
export function extractTitle(markdown: string): string | null {
  for (const { text } of proseLines(markdown)) {
    const match = TITLE.exec(text);
    const title = match ? plain(match[1]) : "";
    if (title) return title;
  }
  return null;
}

/**
 * The sources listed under the document's `## Sources` heading.
 *
 * The review inside the plan cites them as `[n]`, and the backend numbers this list so the
 * review's numbering is the list's numbering. Reading them back off the markdown is what lets
 * those markers link without the page asking the API for the same sources a second way.
 *
 * The LAST such section wins, and it ends at the next level-one or level-two heading or at the
 * horizontal rule the backend writes before its footer.
 */
export function extractSources(markdown: string): Source[] {
  const lines = proseLines(markdown);

  let start = -1;
  lines.forEach(({ text }, index) => {
    const match = HEADING.exec(text);
    if (match && match[1] === "##" && plain(match[2]) === "Sources") start = index;
  });
  if (start === -1) return [];

  const sources: Source[] = [];
  for (const { text } of lines.slice(start + 1)) {
    if (THEMATIC_BREAK.test(text) || SECTION_END.test(text)) break;
    const match = SOURCE.exec(text);
    if (match) {
      sources.push({ n: Number(match[1]), title: match[2], url: match[3], domain: match[4] ?? "" });
    }
  }
  return sources;
}
