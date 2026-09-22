"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeftIcon, ChevronRightIcon, EyeIcon, UsersIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { routes } from "@/lib/routes";
import { relativeAgo, istFull } from "@/lib/time";
import { initialsOf } from "@/lib/initials";
import type { AdminUser } from "@/lib/admin/api";
import { USERS_PAGE_LIMIT } from "@/lib/admin/paging";
import type { Page } from "@/lib/chat/api";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { buttonVariants } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "@/components/ui/toast";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from "@/components/ui/pagination";

const COLUMN_COUNT = 8;

const HEADER_CELL =
  "font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground";

const PILL = "rounded-full border px-2 py-0.5 font-mono text-[9.5px] tracking-[0.12em] uppercase";

/** The profile pill's label and classes. */
function profilePill(user: AdminUser): { label: string; className: string } {
  return user.profileComplete
    ? {
        label: "Complete",
        className:
          "text-primary border-primary/35 bg-[color-mix(in_oklab,var(--nexus-accent)_12%,transparent)]",
      }
    : { label: "Pending", className: "border-border/70 bg-muted/30 text-muted-foreground" };
}

/**
 * The admin Users table — every account, searchable, sortable, paged, with a way into any
 * one of them read-only.
 *
 * A client island for the same reason `SessionsTable` is one: the View as action needs
 * `fetch`, a busy state per row, and a client-side navigation once the cookie is set.
 */
export function UsersTable({
  page,
  pageNumber,
  pages,
  q,
  sort,
  currentUserId,
}: {
  page: Page<AdminUser>;
  pageNumber: number;
  pages: number;
  q?: string;
  sort: "lastActive" | "joined";
  currentUserId: string;
}) {
  const router = useRouter();
  const [starting, setStarting] = React.useState<string | null>(null);

  const rows = page.items;
  const from = rows.length === 0 || page.total === 0 ? 0 : (pageNumber - 1) * USERS_PAGE_LIMIT + 1;
  const to = from === 0 ? 0 : from + rows.length - 1;

  async function viewAs(user: AdminUser) {
    setStarting(user.id);
    let response: globalThis.Response;
    try {
      response = await fetch("/api/admin/view-as", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });
    } catch {
      setStarting(null);
      toast.add({ type: "error", title: "Could not reach the server. Please try again." });
      return;
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      setStarting(null);
      toast.add({ type: "error", title: body?.error?.message ?? "Could not open that view." });
      return;
    }
    router.push(routes.dashboard);
    router.refresh();
  }

  // Nothing at all, and no search narrowing it there — there are no users but the admin.
  if (page.total === 0 && !q) {
    return (
      <div className="vc-card flex flex-col items-center rounded-2xl border border-dashed border-border/70 px-6 py-12 text-center">
        <span className="grid size-11 place-items-center rounded-full border border-primary/25 bg-[color-mix(in_oklab,var(--nexus-accent)_8%,transparent)]">
          <UsersIcon className="size-5 text-primary" />
        </span>
        <p className="mt-4 font-heading text-[15px] font-semibold tracking-tight">No users yet</p>
        <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-muted-foreground">
          Accounts will show up here as people sign up.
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
                <TableHead className={HEADER_CELL}>User</TableHead>
                <TableHead className={HEADER_CELL}>Joined</TableHead>
                <TableHead className={HEADER_CELL}>Last active</TableHead>
                <TableHead className={HEADER_CELL}>Profile</TableHead>
                <TableHead className={cn(HEADER_CELL, "text-right")}>Plans</TableHead>
                <TableHead className={cn(HEADER_CELL, "text-right")}>Projects</TableHead>
                <TableHead className={HEADER_CELL}>Latest step</TableHead>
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
                rows.map((user) => {
                  const pill = profilePill(user);
                  const isAdmin = user.role === "ADMIN";
                  const isSelf = user.id === currentUserId;
                  const disabled = isAdmin || isSelf || starting !== null;
                  const reason = isAdmin
                    ? "Admins can't be viewed as."
                    : isSelf
                      ? "That's you."
                      : "View this user's dashboard, read-only.";

                  return (
                    <TableRow key={user.id} className="hover:bg-muted/40">
                      <TableCell className="max-w-64">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar className="size-8">
                            {user.avatarUrl ? <AvatarImage src={user.avatarUrl} alt="" /> : null}
                            <AvatarFallback className="text-[11px] font-semibold">
                              {initialsOf(user.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium">{user.name}</p>
                            <p className="truncate text-[12px] text-muted-foreground">{user.email}</p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell
                        title={istFull(user.createdAt)}
                        className="text-[12.5px] text-muted-foreground"
                      >
                        {relativeAgo(user.createdAt)}
                      </TableCell>

                      <TableCell
                        title={user.lastLoginAt ? istFull(user.lastLoginAt) : undefined}
                        className="text-[12.5px] text-muted-foreground"
                      >
                        {user.lastLoginAt ? relativeAgo(user.lastLoginAt) : "never"}
                      </TableCell>

                      <TableCell>
                        <span className={cn(PILL, pill.className)}>{pill.label}</span>
                      </TableCell>

                      <TableCell className="text-right tabular-nums text-[13px] text-muted-foreground">
                        {user.planned} / {user.plans}
                      </TableCell>

                      <TableCell className="text-right tabular-nums text-[13px] text-muted-foreground">
                        {user.projects}
                      </TableCell>

                      <TableCell className="text-[12.5px] text-muted-foreground">
                        {user.lastStep?.stepId ?? "—"}
                      </TableCell>

                      <TableCell className="w-8 text-right">
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <button
                                type="button"
                                aria-disabled={disabled}
                                disabled={disabled}
                                onClick={() => viewAs(user)}
                                className={cn(
                                  "nexus-btn-glass inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium text-muted-foreground transition-colors",
                                  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                                  disabled && "opacity-50",
                                )}
                              />
                            }
                          >
                            <EyeIcon className="size-3.5 shrink-0" />
                            {starting === user.id ? "Opening…" : "View as"}
                          </TooltipTrigger>
                          <TooltipContent>{reason}</TooltipContent>
                        </Tooltip>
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
        <UsersPagination pageNumber={pageNumber} pages={pages} q={q} sort={sort} />
      </div>
    </div>
  );
}

/** Builds `/dashboard/admin/users?…` for a given page, preserving whatever filters are active. */
function pageHref(page: number, q?: string, sort?: "lastActive" | "joined"): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (sort && sort !== "lastActive") params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `${routes.adminUsers}?${query}` : routes.adminUsers;
}

/**
 * Previous / a window of up to five page numbers / Next — each a real `Link`, not a button, so
 * the page is reachable without JavaScript and shareable as a URL.
 */
function UsersPagination({
  pageNumber,
  pages,
  q,
  sort,
}: {
  pageNumber: number;
  pages: number;
  q?: string;
  sort?: "lastActive" | "joined";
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
              href={pageHref(pageNumber - 1, q, sort)}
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
                href={pageHref(1, q, sort)}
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
              href={pageHref(number, q, sort)}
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
                href={pageHref(pages, q, sort)}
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
              href={pageHref(pageNumber + 1, q, sort)}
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
