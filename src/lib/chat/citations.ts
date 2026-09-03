import type { Source } from "@/lib/chat/api";

/**
 * Sources, as the transcript needs them.
 *
 * The vendored citation components key on an opaque `id`; the url is the natural one, because it
 * is what makes two mentions of the same page the same citation.
 */
export type CitationItem = { id: string; title: string; domain?: string; url?: string };

export function toCitationItems(sources: Source[] | null | undefined): CitationItem[] {
  return (sources ?? []).map((source) => ({
    id: source.url,
    title: source.title,
    domain: source.domain,
    url: source.url,
  }));
}

/** Where a `[n]` marker points, or null when the model cited a source it did not have. */
export function citationHref(sources: Source[] | null | undefined, n: number): string | null {
  return (sources ?? []).find((source) => source.n === n)?.url ?? null;
}

/** One piece of a paragraph: either plain text, or a `[n]` marker to resolve against sources. */
export type CitationToken = { text: string } | { n: number };

/**
 * Splits inline text on `[n]` markers, keeping everything else as plain text runs.
 *
 * Deliberately not a remark plugin: a plugin would have to inject its own hast node and then
 * survive `rehype-sanitize` on the way out. This runs one layer up, inside the `p`/`li`
 * renderers, on text that has already been sanitised — so it only ever has to decide what a
 * `[n]` run of digits means, not defend an anchor tag through the sanitiser's allowlist.
 *
 * Only digits count as a marker. `[abc]`, `[1a]` and the like are left as plain text — the
 * model's own bracketed asides should not be mistaken for citations.
 *
 * A grounded answer does not always cite one source at a time — a claim backed by several
 * sources at once comes back as `[1, 4]`, not `[1][4]`, confirmed against a real research
 * reply during browser verification. Each number inside such a group becomes its own token —
 * `[1, 4]` yields `{n:1}`, a `", "` text run, then `{n:4}` — so the renderer still only ever
 * has to know how to link ONE number; the comma is what holds the group together visually.
 */
export function splitCitations(text: string): CitationToken[] {
  const tokens: CitationToken[] = [];
  const pattern = /\[(\d+(?:\s*,\s*\d+)*)\]/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ text: text.slice(lastIndex, match.index) });
    }
    match[1]
      .split(/\s*,\s*/)
      .map(Number)
      .forEach((n, i) => {
        if (i > 0) tokens.push({ text: ", " });
        tokens.push({ n });
      });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length || tokens.length === 0) {
    tokens.push({ text: text.slice(lastIndex) });
  }

  return tokens;
}
