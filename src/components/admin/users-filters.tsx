"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SearchIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { routes } from "@/lib/routes";
import { Input } from "@/components/ui/input";
import type { AdminUserListParams } from "@/lib/admin/api";

type SortKey = NonNullable<AdminUserListParams["sort"]>;

const SORTS: { value: SortKey; label: string }[] = [
  { value: "lastActive", label: "Last active" },
  { value: "joined", label: "Joined" },
];

const DEBOUNCE_MS = 300;

/**
 * Search and sort, both bound to the URL — the same pattern `SessionFilters` uses, and for the
 * same reason: the URL is what the server component reads to fetch, what a reload reproduces,
 * and what the pagination links already have to preserve.
 *
 * "Last active" is the default and sends no `sort` param at all, matching how the page resolves
 * an absent or unrecognized value.
 */
export function UsersFilters({ q, sort }: { q?: string; sort: SortKey }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [draft, setDraft] = React.useState(q ?? "");

  // Keep the input in sync when the URL changes from elsewhere (back/forward, a cleared filter).
  React.useEffect(() => {
    setDraft(q ?? "");
  }, [q]);

  function navigate(next: { q?: string; sort?: SortKey }) {
    const params = new URLSearchParams(searchParams.toString());

    const nextQ = "q" in next ? next.q : q;
    if (nextQ) params.set("q", nextQ);
    else params.delete("q");

    const nextSort = "sort" in next ? next.sort : sort;
    if (nextSort && nextSort !== "lastActive") params.set("sort", nextSort);
    else params.delete("sort");

    // Any filter change starts back at page 1 — a stale page number from a wider result set
    // could land past the end of a narrower one.
    params.delete("page");

    const query = params.toString();
    router.replace(query ? `${routes.adminUsers}?${query}` : routes.adminUsers);
  }

  const debounceRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  React.useEffect(() => () => clearTimeout(debounceRef.current), []);

  function onSearchChange(value: string) {
    setDraft(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      navigate({ q: value.trim() || undefined });
    }, DEBOUNCE_MS);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="relative w-full max-w-64">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={draft}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search users…"
          aria-label="Search users"
          className="pl-8"
        />
      </div>

      <div className="flex items-center gap-1.5">
        {SORTS.map((entry) => {
          const active = entry.value === sort;
          return (
            <button
              key={entry.value}
              type="button"
              aria-pressed={active}
              onClick={() => navigate({ sort: entry.value })}
              className={cn(
                "nexus-btn-glass rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                active && "bg-primary/12 text-primary",
              )}
            >
              {entry.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
