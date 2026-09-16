"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import type { Heading } from "@/lib/chat/outline";

/**
 * Where a heading has to reach before its section counts as the one being read, as a fraction
 * of the viewport from the top. The top third, because that is where the eye sits in a column
 * of prose — a heading that has only just appeared at the bottom has not been reached yet.
 */
const READING_LINE = 0.3;

/**
 * The plan's outline, beside the document, marking the section on screen.
 *
 * An IntersectionObserver over the headings, watching a band across the top of the viewport,
 * decides WHEN to look; which section is active is then read off the headings' positions: the
 * last one above the reading line. Positions rather than the entries themselves, because a jump
 * (a click here, a Page Down) can carry a heading straight past the band between two frames, and
 * an observer only reports what changed, not where everything now is.
 *
 * Two things the band alone gets wrong, and what handles them:
 *
 * - The last sections of a plan are short, so the page runs out before their headings can climb
 *   to the reading line. A second observer watches the end of the document; once it is on
 *   screen, any heading on screen counts.
 * - Clicking an entry for one of those short tail sections lands with a LATER heading also on
 *   screen, and that rule would highlight the later one. So a click pins its entry until the
 *   position-derived answer next changes — which is to say, until the reader scrolls.
 *
 * A plain anchor, not a scripted scroll: the browser's own fragment navigation moves focus to the
 * section for keyboard and screen-reader users, updates the URL so a section can be linked to,
 * and scrolls the nearest scroll container — here the page's ScrollArea, not the window.
 */
export function OutlineRail({
  headings,
  endId,
}: {
  headings: Heading[];
  /** The id of an element placed straight after the document, marking where it ends. */
  endId: string;
}) {
  const [activeId, setActiveId] = React.useState<string | null>(headings[0]?.id ?? null);
  /** Set by a click; `baseline` is the position-derived answer where that click's jump landed. */
  const pin = React.useRef<{ baseline: string | null } | null>(null);

  React.useEffect(() => {
    const elements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((element): element is HTMLElement => element !== null);
    if (elements.length === 0) return;

    const end = document.getElementById(endId);

    const update = () => {
      // Read from geometry on every call, not remembered from the end observer's last entry:
      // after a jump both observers fire, and whichever runs first must already see the end.
      const atEnd = end !== null && end.getBoundingClientRect().top <= window.innerHeight;
      const limit = atEnd ? window.innerHeight : window.innerHeight * READING_LINE;
      let current = elements[0];
      for (const element of elements) {
        if (element.getBoundingClientRect().top > limit) break;
        current = element;
      }

      const pinned = pin.current;
      if (pinned) {
        // The first reading after a click is where the jump landed; hold the clicked entry until
        // the reading moves off it.
        if (pinned.baseline === null) pinned.baseline = current.id;
        if (pinned.baseline === current.id) return;
        pin.current = null;
      }
      setActiveId(current.id);
    };

    const band = new IntersectionObserver(update, {
      rootMargin: `0px 0px -${Math.round((1 - READING_LINE) * 100)}% 0px`,
    });
    elements.forEach((element) => band.observe(element));

    const tail = new IntersectionObserver(update);
    if (end) tail.observe(end);

    return () => {
      band.disconnect();
      tail.disconnect();
    };
  }, [headings, endId]);

  if (headings.length === 0) return null;

  // Navigating to another version hands this a different outline while React keeps the instance,
  // so the remembered id can be one this document does not have. Fall back to the first entry
  // rather than leaving nothing marked until the observer's first reading arrives.
  const active = headings.some((heading) => heading.id === activeId) ? activeId : headings[0].id;

  return (
    <nav aria-label="Plan outline">
      <p className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
        On this page
      </p>
      <ul className="mt-3 flex flex-col border-l border-border/70">
        {headings.map((heading) => {
          const current = heading.id === active;
          return (
            <li key={heading.id}>
              <a
                href={`#${heading.id}`}
                aria-current={current ? "location" : undefined}
                onClick={() => {
                  pin.current = { baseline: null };
                  setActiveId(heading.id);
                }}
                className={cn(
                  "-ml-px block border-l py-1 pr-2 text-[12.5px] leading-snug transition-colors focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  heading.depth === 3 ? "pl-6" : "pl-3",
                  current
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {heading.text}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
