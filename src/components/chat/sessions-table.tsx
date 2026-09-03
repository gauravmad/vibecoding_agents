"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon, MessageCircleIcon, PinIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { routes } from "@/lib/routes";
import { relativeAgo, istFull } from "@/lib/time";
import type { ChatSession, Page } from "@/lib/chat/api";
import { useSessionActions } from "@/lib/chat/use-session-actions";
import { SessionMenu } from "@/components/chat/session-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { buttonVariants } from "@/components/ui/button";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from "@/components/ui/pagination";

const PAGE_LIMIT = 20;
const COLUMN_COUNT = 7;

const HEADER_CELL =
  "font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground";

/** The status pill's label and classes, per the controller's mapping. */
function statusPill(session: ChatSession): { label: string; className: string } {
  if (session.status === "ARCHIVED") {
    return { label: "Archived", className: "text-muted-foreground border-border" };
  }
  if (session.planReady) {
    return {
      label: "Plan ready",
      className:
        "text-primary border-primary/35 bg-[color-mix(in_oklab,var(--nexus-accent)_12%,transparent)]",
    };
  }
  return {
    label: "In progress",
    className: "border-border/70 bg-muted/30 text-muted-foreground",
  };
}

const PILL = "rounded-full border px-2 py-0.5 font-mono text-[9.5px] tracking-[0.12em] uppercase";

/**
 * The MVP Plan index — a searchable, filterable, page-numbered table.
 *
 * A client island for one reason: session actions (pin, rename, archive, delete) need the undo
 * toast and the optimistic hide that only run in the browser. Everything else here — the rows,
 * the pagination links — is data the server already fetched.
 *
 * `useSessionActions` is called exactly ONCE here, not per row: it owns one `busy` set and one
 * undo-toast lifecycle for the whole table, and `actions` is handed down to every row's
 * `SessionMenu` unchanged.
 */
export function SessionsTable({
  page,
  pageNumber,
  pages,
  q,
  status,
}: {
  page: Page<ChatSession>;
  pageNumber: number;
  pages: number;
  q?: string;
  status?: string;
}) {
  const [hidden, setHidden] = React.useState<Set<string>>(() => new Set());

  const actions = useSessionActions({
    onRemoved: (id) => setHidden((h) => new Set(h).add(id)),
    onRestored: (session) =>
      setHidden((h) => {
        if (!h.has(session.id)) return h;
        const next = new Set(h);
        next.delete(session.id);
        return next;
      }),
  });

  const rows = page.items.filter((session) => !hidden.has(session.id));
  // `rows` can be shorter than `page.items` — every row on this page can be optimistically
  // hidden (deleted, archived) while `page.total` still reflects the server's last count. A
  // range built from the page size regardless would read backwards, e.g. "21–20 of 47".
  const from = rows.length === 0 || page.total === 0 ? 0 : (pageNumber - 1) * PAGE_LIMIT + 1;
  const to = from === 0 ? 0 : from + rows.length - 1;

  const filtered = Boolean(q) || Boolean(status);

  // Nothing at all, and no filter narrowing it there — the founder has never started a session.
  if (page.total === 0 && !filtered) {
    return (
      <div className="vc-card flex flex-col items-center rounded-2xl border border-dashed border-border/70 px-6 py-12 text-center">
        <span className="grid size-11 place-items-center rounded-full border border-primary/25 bg-[color-mix(in_oklab,var(--nexus-accent)_8%,transparent)]">
          <MessageCircleIcon className="size-5 text-primary" />
        </span>
        <p className="mt-4 font-heading text-[15px] font-semibold tracking-tight">
          No sessions yet
        </p>
        <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-muted-foreground">
          Start one and talk through the business. About ten minutes to reach a plan.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="vc-card overflow-hidden rounded-2xl border border-border/70 bg-card/70">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className={HEADER_CELL}>Title</TableHead>
                <TableHead className={HEADER_CELL}>Status</TableHead>
                <TableHead className={HEADER_CELL}>Tier</TableHead>
                <TableHead className={HEADER_CELL}>Stack</TableHead>
                <TableHead className={cn(HEADER_CELL, "text-right")}>Messages</TableHead>
                <TableHead className={HEADER_CELL}>Last active</TableHead>
                <TableHead className={HEADER_CELL}>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={COLUMN_COUNT}
                    className="py-10 text-center text-[13px] text-muted-foreground"
                  >
                    Nothing matches.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((session) => {
                  const pill = statusPill(session);
                  const lastActive = session.lastMessageAt ?? session.createdAt;
                  return (
                    <TableRow key={session.id} className="hover:bg-muted/40">
                      <TableCell className="max-w-64">
                        <Link
                          href={routes.planSession(session.id)}
                          className="inline-flex min-w-0 items-center gap-1.5 font-medium hover:underline"
                        >
                          {session.pinnedAt && (
                            <PinIcon className="size-3 shrink-0 text-primary" />
                          )}
                          <span className="truncate">{session.title}</span>
                        </Link>
                      </TableCell>

                      <TableCell>
                        <span className={cn(PILL, pill.className)}>{pill.label}</span>
                      </TableCell>

                      <TableCell>
                        {session.tier !== null ? (
                          <span
                            className={cn(
                              PILL,
                              "border-primary/35 bg-[color-mix(in_oklab,var(--nexus-accent)_12%,transparent)] text-primary",
                            )}
                          >
                            Tier {session.tier}
                          </span>
                        ) : (
                          <span className="text-[12.5px] text-muted-foreground/60">—</span>
                        )}
                      </TableCell>

                      <TableCell>
                        {session.stack ? (
                          <span className={cn(PILL, "border-border text-muted-foreground")}>
                            {session.stack}
                          </span>
                        ) : (
                          <span className="text-[12.5px] text-muted-foreground/60">—</span>
                        )}
                      </TableCell>

                      <TableCell className="text-right tabular-nums text-[13px] text-muted-foreground">
                        {session.messageCount}
                      </TableCell>

                      <TableCell
                        title={istFull(lastActive)}
                        className="text-[12.5px] text-muted-foreground"
                      >
                        {relativeAgo(lastActive)}
                      </TableCell>

                      <TableCell className="w-8">
                        <SessionMenu session={session} actions={actions} align="end" />
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12.5px] text-muted-foreground">
          {from === 0 ? `0 of ${page.total}` : `${from}–${to} of ${page.total}`}
        </p>
        <SessionsPagination pageNumber={pageNumber} pages={pages} q={q} status={status} />
      </div>
    </div>
  );
}

/** Builds `/dashboard/plan?…` for a given page, preserving whatever filters are active. */
function pageHref(page: number, q?: string, status?: string): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `${routes.plan}?${query}` : routes.plan;
}

/**
 * Previous / a window of up to five page numbers / Next — each a real `Link`, not a button, so
 * the page is reachable without JavaScript and shareable as a URL.
 */
function SessionsPagination({
  pageNumber,
  pages,
  q,
  status,
}: {
  pageNumber: number;
  pages: number;
  q?: string;
  status?: string;
}) {
  if (pages <= 1) return null;

  const windowSize = 5;
  let start = Math.max(1, pageNumber - Math.floor(windowSize / 2));
  const end = Math.min(pages, start + windowSize - 1);
  start = Math.max(1, end - windowSize + 1);
  const numbers = Array.from({ length: end - start + 1 }, (_, i) => start + i);

  return (
    <Pagination className="mx-0 w-auto justify-end">
      <PaginationContent>
        <PaginationItem>
          {pageNumber > 1 ? (
            <Link
              href={pageHref(pageNumber - 1, q, status)}
              aria-label="Go to previous page"
              className={cn(buttonVariants({ variant: "ghost", size: "default" }), "pl-1.5!")}
            >
              <ChevronLeftIcon data-icon="inline-start" />
              <span className="hidden sm:block">Previous</span>
            </Link>
          ) : (
            <span
              aria-hidden
              className={cn(
                buttonVariants({ variant: "ghost", size: "default" }),
                "pl-1.5! pointer-events-none opacity-40",
              )}
            >
              <ChevronLeftIcon data-icon="inline-start" />
              <span className="hidden sm:block">Previous</span>
            </span>
          )}
        </PaginationItem>

        {start > 1 && (
          <>
            <PaginationItem>
              <Link
                href={pageHref(1, q, status)}
                className={cn(buttonVariants({ variant: "ghost", size: "icon" }))}
              >
                1
              </Link>
            </PaginationItem>
            {start > 2 && (
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
            )}
          </>
        )}

        {numbers.map((number) => (
          <PaginationItem key={number}>
            <Link
              href={pageHref(number, q, status)}
              aria-current={number === pageNumber ? "page" : undefined}
              className={cn(
                buttonVariants({ variant: number === pageNumber ? "outline" : "ghost", size: "icon" }),
              )}
            >
              {number}
            </Link>
          </PaginationItem>
        ))}

        {end < pages && (
          <>
            {end < pages - 1 && (
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
            )}
            <PaginationItem>
              <Link
                href={pageHref(pages, q, status)}
                className={cn(buttonVariants({ variant: "ghost", size: "icon" }))}
              >
                {pages}
              </Link>
            </PaginationItem>
          </>
        )}

        <PaginationItem>
          {pageNumber < pages ? (
            <Link
              href={pageHref(pageNumber + 1, q, status)}
              aria-label="Go to next page"
              className={cn(buttonVariants({ variant: "ghost", size: "default" }), "pr-1.5!")}
            >
              <span className="hidden sm:block">Next</span>
              <ChevronRightIcon data-icon="inline-end" />
            </Link>
          ) : (
            <span
              aria-hidden
              className={cn(
                buttonVariants({ variant: "ghost", size: "default" }),
                "pr-1.5! pointer-events-none opacity-40",
              )}
            >
              <span className="hidden sm:block">Next</span>
              <ChevronRightIcon data-icon="inline-end" />
            </span>
          )}
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
