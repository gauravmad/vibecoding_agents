"use client";

import * as React from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";
import { citationHref, splitCitations } from "@/lib/chat/citations";
import { headingStyle, withScrollMargin, type HeadingScale } from "@/lib/chat/heading-scale";
import type { Source } from "@/lib/chat/api";

/**
 * The advisor's reply, rendered as markdown.
 *
 * Every element is mapped explicitly rather than styled through a prose plugin. Two reasons.
 * The first is that the transcript has a voice — 14.5px at 1.72 leading, no bubble, running at
 * full measure — and a generic typography reset fights it on every tag. The second is that
 * this renders text arriving over SSE: the component re-parses on every chunk, so the mapping
 * has to be stable and cheap, and a mapping written out is both.
 *
 * HTML is enabled, and SANITISED. Those two are one decision, not two.
 *
 * The content is model output relayed through an API, which means it is untrusted: anything a
 * founder pastes into the conversation can come back out of the model, so a reply is a path
 * from attacker-controlled text to this component. Rendering raw HTML without a sanitiser turns
 * that path into script execution in an authenticated session - one <img onerror> is enough,
 * and it would run with the founder's cookies against the API.
 *
 * So rehype-raw parses the HTML and rehype-sanitize immediately throws away everything not on
 * the allowlist below. ORDER MATTERS: raw must run first to produce the nodes, sanitize second
 * to prune them. Reversed, the sanitiser inspects a tree that still has the HTML as inert text
 * and passes it straight through.
 *
 * Accents use `primary`, not `brand`. The transcript renders inside .theme-nexus, which rebinds
 * --primary to the workspace accent; --brand stays the landing page's blue. They are close
 * enough to look like a mistake rather than a decision if the wrong one is used here.
 *
 * remark-gfm is what supplies tables, strikethrough and task lists. Plain CommonMark has no
 * table syntax at all, so without it a pipe table renders as a paragraph full of pipes.
 */

/** Shared by <code> and <pre>: mono, dimmed surface, never wider than the column. */
const CODE_SURFACE = "rounded-md bg-foreground/[0.07] font-mono";

/**
 * `h1`/`h2`/`h3`, built from `headingStyle` at the given scale.
 *
 * A dynamic tag via `React.createElement` rather than three literal `<h1>`/`<h2>`/`<h3>` JSX
 * branches per scale: the table in `@/lib/chat/heading-scale` is the single place that says which
 * element each level is, and this is the one spot that reads it into an actual element.
 */
function headingComponents(scale: HeadingScale): Pick<Components, "h1" | "h2" | "h3"> {
  const h1 = headingStyle(scale, 1);
  const h2 = headingStyle(scale, 2);
  const h3 = headingStyle(scale, 3);
  return {
    h1: ({ children }) => React.createElement(h1.tag, { className: h1.className }, children),
    h2: ({ children }) => React.createElement(h2.tag, { className: h2.className }, children),
    h3: ({ children }) => React.createElement(h3.tag, { className: h3.className }, children),
  };
}

const COMPONENTS: Components = {
  /*
   * `mt-0 first:mt-0` on every block rather than a wrapper with space-y: a markdown reply
   * often opens mid-thought with a paragraph, and a top margin on that first element pushes
   * the text off the mark it is aligned to.
   */
  p: ({ children }) => <p className="mt-3.5 first:mt-0">{children}</p>,

  strong: ({ children }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  em: ({ children }) => <em className="italic">{children}</em>,
  del: ({ children }) => (
    <del className="text-muted-foreground line-through">{children}</del>
  ),

  /*
   * Headings inside a chat turn are small. A reply is not a document, and an <h1> at document
   * scale inside a 14.5px transcript reads as a different page having been pasted in — so the
   * three levels separate by weight and colour far more than by size.
   *
   * Tag and classes both come from `headingStyle` in `@/lib/chat/heading-scale` rather than being
   * written out here — see that module for why (it is what makes this mapping unit-testable at
   * all). This is the "chat" scale, which is the default for every `Markdown` caller except the
   * plan document.
   */
  ...headingComponents("chat"),
  h4: ({ children }) => (
    <h5 className="mt-5 mb-1.5 font-mono text-[10.5px] tracking-[0.18em] text-muted-foreground uppercase first:mt-0">
      {children}
    </h5>
  ),

  /*
   * `marker:` rather than a custom ::before, so the browser keeps ownership of list semantics
   * and numbering — including the restart behaviour on an ordered list with a `start`.
   */
  ul: ({ children }) => (
    <ul className="mt-3.5 ml-0.5 list-outside list-disc space-y-1.5 pl-4 marker:text-primary/70 first:mt-0">
      {children}
    </ul>
  ),
  ol: ({ children, ...props }) => (
    <ol
      {...props}
      className="mt-3.5 ml-0.5 list-outside list-decimal space-y-1.5 pl-4.5 marker:font-mono marker:text-[12px] marker:text-primary/70 first:mt-0"
    >
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-1 leading-[1.62]">{children}</li>,

  /*
   * The table is the reason remark-gfm is here, and the one element that can overflow the
   * column. It scrolls inside its own box; the transcript itself must never scroll sideways.
   */
  table: ({ children }) => (
    <div className="mt-4 mb-1 w-full overflow-x-auto rounded-xl border border-border first:mt-0">
      <table className="w-full border-collapse text-[13.5px]">{children}</table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-foreground/4">{children}</thead>
  ),
  tr: ({ children }) => (
    <tr className="border-b border-border last:border-b-0">{children}</tr>
  ),
  th: ({ children }) => (
    <th className="px-3.5 py-2.5 text-left font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-3.5 py-2.5 align-top leading-[1.55]">{children}</td>
  ),

  blockquote: ({ children }) => (
    <blockquote className="mt-4 border-l-2 border-primary/60 pl-4 text-muted-foreground first:mt-0">
      {children}
    </blockquote>
  ),

  hr: () => <hr className="my-6 border-border" />,

  // Collapsible aside. The marker is left to the browser: a custom one has to be re-implemented
  // per engine, and the native triangle already reads as "this opens".
  details: ({ children }) => (
    <details className="mt-4 rounded-xl border border-border bg-foreground/3 px-4 py-3 first:mt-0">
      {children}
    </details>
  ),
  summary: ({ children }) => (
    <summary className="cursor-pointer font-medium text-foreground/90 select-none">
      {children}
    </summary>
  ),

  a: ({ children, href }) => {
    /*
     * No href means the sanitiser just stripped one - a javascript: or data: URL. Rendering an
     * <a> anyway leaves something that is underlined, coloured like a link and does nothing
     * when clicked, which reads as a broken app rather than as a blocked attack. Degrade it to
     * plain text instead.
     */
    if (!href) return <>{children}</>;
    return (
      <a
        href={href}
        // Model output can carry any URL. noreferrer is the half that matters: it stops the
        // destination learning which conversation the founder followed it from.
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="text-primary underline decoration-primary/40 underline-offset-2 transition-colors hover:decoration-primary"
      >
        {children}
      </a>
    );
  },

  code: ({ className, children, ...props }) => {
    // react-markdown v10 gives no `inline` flag; a fenced block is the one that carries a
    // `language-*` class from the info string. Anything else is an inline span.
    const fenced = /language-/.test(className ?? "");
    if (!fenced) {
      return (
        <code
          {...props}
          className={cn(CODE_SURFACE, "px-1.5 py-0.5 text-[0.86em]")}
        >
          {children}
        </code>
      );
    }
    return (
      <code {...props} className="font-mono text-[12.5px] leading-[1.65]">
        {children}
      </code>
    );
  },
  pre: ({ children }) => (
    <pre
      className={cn(
        CODE_SURFACE,
        "mt-4 overflow-x-auto border border-border p-3.5 first:mt-0",
      )}
    >
      {children}
    </pre>
  ),
};

/*
 * The allowlist.
 *
 * Deliberately additive over rehype-sanitize's default schema rather than hand-rolled: the
 * default already blocks script, style, iframe, object, embed, form, every on* handler, and
 * javascript:/data: URLs. Rewriting that from scratch is how allowlists grow holes.
 *
 * What is added is only what markdown genuinely cannot express and this product actually needs:
 * <br> for a hard break inside a table cell, <details>/<summary> for a collapsible aside, and
 * <sub>/<sup>. No `style` attribute and no `class` on arbitrary elements - a style attribute is
 * enough to cover the viewport with a transparent overlay.
 *
 * `img` is REMOVED from the default set. An advisor answering in text has no reason to embed
 * one, and allowing it costs twice: a stripped-but-surviving <img src="x"> leaves a broken-image
 * icon in the transcript, and any remote src is a tracking pixel that tells a third party the
 * founder opened this reply, from this IP, at this moment. Nothing is lost by dropping it.
 */
const SANITIZE_SCHEMA = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames ?? []),
    "br",
    "details",
    "summary",
    "sub",
    "sup",
  ].filter((t) => t !== "img"),
  attributes: {
    ...defaultSchema.attributes,
    // `open` so a <details> can be rendered already-expanded; nothing else.
    details: [["open"]],
  },
};

// rehype-raw BEFORE rehype-sanitize. See the note in the header block.
const REMARK_PLUGINS = [remarkGfm];
const REHYPE_PLUGINS = [rehypeRaw, [rehypeSanitize, SANITIZE_SCHEMA]] as const;

/**
 * Renders `[n]` markers inside a text run as small superscript links, resolved against
 * `sources`. Deliberately NOT a remark plugin — see the note on `splitCitations` in
 * `@/lib/chat/citations` for why. Only string children are split; an already-rendered element
 * (a real markdown link, inline code, a nested list) is left untouched, because a paragraph or
 * list item only ever needs its own raw text runs examined.
 *
 * These anchors are built here, in the component layer, on children `rehype-sanitize` has
 * already approved — they are never nodes IN the sanitised tree, so its allowlist has nothing
 * to say about their `target`/`rel`/`aria-label`. That mirrors the `a` component below, which
 * also always sets `target`/`rel` in JSX rather than reading them off the sanitised node: no
 * schema change was needed for any of the three. Checked directly against `rehype-sanitize`'s
 * default schema, which permits `href` on `a` but not `target`/`rel`/`aria-label` — confirming
 * those attributes really do only ever reach the DOM because this file hardcodes them, not
 * because the sanitiser passed them through.
 *
 * The `aria-label` itself exists because a bare `[n]` marker has no accessible name of its own
 * — a screen reader announces "link, bracket one bracket", indistinguishable from every other
 * citation in the reply. Naming it after the source it resolves to (title, and domain when the
 * source has one) is what makes the citation list navigable by ear.
 */
function citationChildren(children: React.ReactNode, sources: Source[]): React.ReactNode {
  return React.Children.map(children, (child) => {
    if (typeof child !== "string") return child;

    const tokens = splitCitations(child);
    if (tokens.length === 1 && "text" in tokens[0]) return child;

    return tokens.map((token, i) => {
      if ("text" in token) {
        return token.text.length ? <React.Fragment key={i}>{token.text}</React.Fragment> : null;
      }
      const href = citationHref(sources, token.n);
      if (!href) {
        // The model cited a source it never had. Leave the marker as plain text rather than a
        // link to nowhere.
        return <React.Fragment key={i}>{`[${token.n}]`}</React.Fragment>;
      }
      // `href` alone confirms the source exists (same lookup `citationHref` just did), so the
      // full record is here for the label — the title, and the domain when there is one.
      // Without this, a screen reader announces nothing but "link, bracket one bracket": no
      // source name, no domain, indistinguishable from every other citation in the reply.
      const source = sources.find((s) => s.n === token.n);
      const label = source
        ? source.domain
          ? `Source: ${source.title} (${source.domain})`
          : `Source: ${source.title}`
        : `Source ${token.n}`;
      return (
        <a
          key={i}
          href={href}
          target="_blank"
          rel="noreferrer"
          aria-label={label}
          className="ml-0.5 align-super text-[0.7em] font-medium text-primary no-underline hover:underline"
        >
          [{token.n}]
        </a>
      );
    });
  });
}

/** `COMPONENTS`, with `p` and `li` rewritten to resolve `[n]` markers against `sources`. */
function withCitations(components: Components, sources: Source[]): Components {
  return {
    ...components,
    p: ({ children }) => (
      <p className="mt-3.5 first:mt-0">{citationChildren(children, sources)}</p>
    ),
    li: ({ children }) => (
      <li className="pl-1 leading-[1.62]">{citationChildren(children, sources)}</li>
    ),
  };
}

/**
 * `h2` and `h3` carrying the anchors an outline links to, looked up by the heading's source line.
 *
 * The ids are generated by `headingIdsByLine` in `@/lib/chat/outline` — the same pass that
 * builds the outline — and never here, so the rail and the document cannot disagree.
 *
 * Set in JSX, AFTER `rehype-sanitize`, and that ordering is the point. The default schema does
 * allow `id`, but it clobbers it to `user-content-<id>` so model output cannot shadow the page's
 * own ids; an id added to the tree before the sanitiser would come out prefixed and every
 * `#anchor` in the rail would miss. Nothing from the node's own properties is spread either, so
 * a raw `<h2 id="...">` in model output still cannot choose an id. `position` survives the
 * sanitiser (it patches it onto every node it keeps), which is what makes the line lookup work.
 *
 * `scroll-mt-6` so a heading reached from the rail lands with air above it, not flush against
 * the top edge of the scroller — `withScrollMargin` appends it to whichever scale's own classes.
 *
 * Only `h2`/`h3` ever carry an id (only `##`/`###` are in `headingIdsByLine`'s map at all — the
 * title, `#`, is never a rail target), so only those two are overridden here, at whichever tag
 * `headingStyle` says that scale uses for them.
 */
function withHeadingIds(
  components: Components,
  headingIds: Map<number, string>,
  scale: HeadingScale,
): Components {
  const idFor = (line: number | undefined) =>
    line === undefined ? undefined : headingIds.get(line);
  const h2 = headingStyle(scale, 2);
  const h3 = headingStyle(scale, 3);
  return {
    ...components,
    h2: ({ children, node }) =>
      React.createElement(
        h2.tag,
        { id: idFor(node?.position?.start.line), className: withScrollMargin(h2.className) },
        children,
      ),
    h3: ({ children, node }) =>
      React.createElement(
        h3.tag,
        { id: idFor(node?.position?.start.line), className: withScrollMargin(h3.className) },
        children,
      ),
  };
}

export const Markdown = React.memo(function Markdown({
  children,
  sources,
  headingIds,
  headingScale,
  className,
}: {
  children: string;
  /** Grounded sources this reply may cite as `[n]`. Omit, or pass none, for plain markdown. */
  sources?: Source[];
  /**
   * Anchor ids for `##`/`###` headings, keyed by 1-based source line — build it with
   * `headingIdsByLine` from `@/lib/chat/outline`. Omit it and headings carry no id, as in chat.
   */
  headingIds?: Map<number, string>;
  /**
   * Opt-in only — omit this and headings render at chat scale, exactly as before. Pass
   * `"document"` ONLY on the plan document page: it renders `#`/`##`/`###` as real
   * `<h1>`/`<h2>`/`<h3>`, sized to read as a printed document rather than a chat bubble. See
   * `@/lib/chat/heading-scale` for the mapping this switches between.
   */
  headingScale?: "document";
  className?: string;
}) {
  const scale: HeadingScale = headingScale === "document" ? "document" : "chat";
  const components = React.useMemo(() => {
    let mapped: Components = scale === "document" ? { ...COMPONENTS, ...headingComponents("document") } : COMPONENTS;
    if (headingIds && headingIds.size > 0) mapped = withHeadingIds(mapped, headingIds, scale);
    if (sources && sources.length > 0) mapped = withCitations(mapped, sources);
    return mapped;
  }, [sources, headingIds, scale]);

  return (
    <div className={cn("min-w-0", className)}>
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the tuple form of a
        // plugin-with-options does not narrow to PluggableList without a cast.
        rehypePlugins={REHYPE_PLUGINS as any}
        components={components}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
});
