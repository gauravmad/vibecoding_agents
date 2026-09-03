"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SearchIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { routes } from "@/lib/routes";
import { Input } from "@/components/ui/input";
import type { SessionListParams } from "@/lib/chat/api";

type StatusFilter = NonNullable<SessionListParams["status"]> | "ALL";

/**
 * The segments a founder actually reasons in.
 *
 * "All" sends no `status` param at all — that is the backend's own default view, which already
 * hides archived sessions. Sending `status=ALL` would be a different query: it would ask the
 * backend to include archived rows, which is not what a founder scanning "everything" expects
 * to see mixed in with live work. So "All" and "no param" are the same request on purpose.
 */
const SEGMENTS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "ACTIVE", label: "Active" },
  { value: "PLANNED", label: "Planned" },
  { value: "ARCHIVED", label: "Archived" },
];

const DEBOUNCE_MS = 300;

/**
 * Search and status, both bound to the URL.
 *
 * The URL is the source of truth rather than local state: it is what the server component reads
 * to fetch, it is what a reload or a shared link reproduces, and it is what the pagination links
 * already have to preserve. A search box that only updated local state would need its own sync
 * back into the URL anyway, so there is no simpler alternative here.
 *
 * Search is debounced so a founder typing "acme" doesn't fire four navigations; the status
 * segment is not, because a click is already one discrete action.
 */
export function SessionFilters({ q, status }: { q?: string; status?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [draft, setDraft] = React.useState(q ?? "");

  // Keep the input in sync when the URL changes from elsewhere (back/forward, a cleared filter).
  React.useEffect(() => {
    setDraft(q ?? "");
  }, [q]);

  function navigate(next: { q?: string; status?: string }) {
    const params = new URLSearchParams(searchParams.toString());

    const nextQ = "q" in next ? next.q : q;
    if (nextQ) params.set("q", nextQ);
    else params.delete("q");

    const nextStatus = "status" in next ? next.status : status;
    if (nextStatus) params.set("status", nextStatus);
    else params.delete("status");

    // Any filter change starts back at page 1 — a stale page number from a wider result set
    // could land past the end of a narrower one.
    params.delete("page");

    const query = params.toString();
    router.replace(query ? `${routes.plan}?${query}` : routes.plan);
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

  const activeStatus: StatusFilter = (status as StatusFilter | undefined) ?? "ALL";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="relative w-full max-w-64">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={draft}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search sessions…"
          aria-label="Search sessions"
          className="pl-8"
        />
      </div>

      <div className="flex items-center gap-1.5">
        {SEGMENTS.map((segment) => {
          const active = segment.value === activeStatus;
          return (
            <button
              key={segment.value}
              type="button"
              aria-pressed={active}
              onClick={() => navigate({ status: segment.value === "ALL" ? undefined : segment.value })}
              className={cn(
                "nexus-btn-glass rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                active && "bg-primary/12 text-primary",
              )}
            >
              {segment.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
