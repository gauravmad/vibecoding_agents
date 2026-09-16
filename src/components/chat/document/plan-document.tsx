import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";

import { routes } from "@/lib/routes";
import {
  extractHeadings,
  extractSources,
  extractTitle,
  headingIdsByLine,
  slugify,
} from "@/lib/chat/outline";
import { isReviewStale } from "@/lib/chat/review";
import type { ChatSession, PlanRevisionView } from "@/lib/chat/api";
import { Markdown } from "@/components/chat/markdown";
import { DocumentToolbar } from "@/components/chat/document/document-toolbar";
import { OutlineRail } from "@/components/chat/document/outline-rail";
import { ReviewRunner } from "@/components/chat/document/review-runner";

/** Placed straight after the document so the rail can tell when the reader has reached the end. */
const DOCUMENT_END_ID = "plan-document-end";

/**
 * The plan, as a document.
 *
 * The one surface in the workspace a founder prints, saves as a PDF or hands to a cofounder, so
 * it is laid out as a page to be read rather than as another panel: one column at a reading
 * measure, the outline beside it, and the controls above it kept small and out of the text.
 *
 * A server component. Everything derived from the markdown — outline, anchors, sources, the
 * download's filename — is computed here once, from the same text that is rendered; the rail and
 * the toolbar are islands handed only what they need. The session's transcript never crosses
 * into them.
 *
 * The rail sits in the margin BESIDE the document rather than inside its measure: the column keeps
 * `max-w-3xl` and the pair is centred together, so adding an outline never narrows the text.
 *
 * Which is why the rail is gated on a CONTAINER query rather than on the viewport. `lg:block` was
 * measurably not that promise: at a 1024–1280px viewport the rail appeared but there was no room
 * for it, so it took its 13rem out of the column — the document rendered 424px wide at 1024px,
 * NARROWER than the 540px it got at 900px where the rail was hidden. Widening the window made the
 * text column smaller. `@5xl/main` asks the page's own content area (`ScrollablePage`'s
 * `@container/main`, which already accounts for the sidebar being open or collapsed) whether it
 * has 64rem — enough for a full-measure column, the gap and the rail — and the rail appears only
 * then. Below that it is simply absent: every heading is still in the document, and a narrow
 * window has no room for a second column.
 */
export function PlanDocument({
  session,
  markdown,
  revisions,
  version,
}: {
  session: ChatSession;
  markdown: string;
  revisions: PlanRevisionView[];
  version: number;
}) {
  const headings = extractHeadings(markdown);
  const headingIds = headingIdsByLine(markdown);
  // The review's `[n]` markers resolve against the document's own Sources list, which the backend
  // numbers so that the review's numbering is the list's numbering.
  const sources = extractSources(markdown);
  // The markdown's own title rather than the session's: the session title is the founder's label
  // for a conversation, and the file should be named after the plan inside it.
  const filename = `${slugify(extractTitle(markdown) ?? session.title)}-v${version}.md`;

  return (
    <div className="px-4 py-8 md:px-6 @5xl/main:flex @5xl/main:justify-center @5xl/main:gap-8 print:p-0">
      {/*
        Only when there is an outline to put in it. `OutlineRail` already renders nothing for a
        plan with no `##` headings, but an empty <aside> still occupies its 13rem and the gap —
        which pushed the document 120px off centre with a blank gutter beside it.
      */}
      {headings.length > 0 && (
        <aside
          data-print-hide
          className="sticky top-8 hidden max-h-[calc(100svh-8rem)] w-52 shrink-0 self-start overflow-y-auto @5xl/main:block"
        >
          <OutlineRail headings={headings} endId={DOCUMENT_END_ID} />
        </aside>
      )}

      <div className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-4 print:max-w-none">
        <div data-print-hide className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <Link
            href={routes.planSession(session.id)}
            className="inline-flex items-center gap-1.5 rounded-sm text-[12.5px] text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <ArrowLeftIcon className="size-3.5" />
            Back to the conversation
          </Link>

          <DocumentToolbar
            sessionId={session.id}
            markdown={markdown}
            filename={filename}
            revisions={revisions}
            version={version}
            currentVersion={session.planVersion}
            /*
             * Only on the current version. The review is written against the plan as it stands
             * now — the backend re-reads it off the session, not off the page — so offering it
             * while a past revision is on screen would run it against a document the founder is
             * not looking at.
             */
            reviewAction={
              version === session.planVersion ? (
                <ReviewRunner
                  sessionId={session.id}
                  hasReview={session.hasReview}
                  stale={isReviewStale(session)}
                />
              ) : undefined
            }
          />
        </div>

        <article
          data-print-document
          className="vc-card rounded-2xl border border-border/70 bg-card/70 p-6 md:p-8"
        >
          <Markdown
            sources={sources}
            headingIds={headingIds}
            headingScale="document"
            className="text-[14.5px] leading-[1.72] break-words text-foreground/90"
          >
            {markdown}
          </Markdown>
        </article>

        {/* A pixel tall, not zero: an IntersectionObserver has nothing to intersect with an
            empty rect, and this is the only thing telling the rail the document has ended. */}
        <div id={DOCUMENT_END_ID} aria-hidden className="h-px" />
      </div>
    </div>
  );
}
