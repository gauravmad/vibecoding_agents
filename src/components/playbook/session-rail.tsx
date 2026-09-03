"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageSquareIcon, PinIcon, SearchIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { ChatSession, Page } from "@/lib/chat/api";
import { sessionClient } from "@/lib/chat/session-client";
import { groupSessions } from "@/lib/chat/session-groups";
import { useSessionActions } from "@/lib/chat/use-session-actions";
import { SessionMenu } from "@/components/chat/session-menu";
import { Kbd } from "@/components/ui/kbd";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarInput,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
} from "@/components/ui/sidebar";
import { routes } from "@/lib/routes";

/**
 * The session list, as a rail.
 *
 * The first page arrives from the layout (server-rendered, same URL as the pages beneath it, so
 * it costs no extra request). Everything after that — later pages, search, the optimistic
 * result of an action — is client state here. When the layout re-renders with a fresh first
 * page (after a chat turn's `router.refresh()`), it is authoritative: it replaces the first
 * page and keeps any later pages already loaded, minus rows that now appear in the first page.
 */
type State = {
  items: ChatSession[];
  nextCursor: string | null;
  q: string;
  searching: boolean;
  loading: boolean;
};

export function SessionRail({ initial }: { initial: Page<ChatSession> }) {
  const pathname = usePathname();
  const [state, setState] = React.useState<State>({
    items: initial.items,
    nextCursor: initial.nextCursor,
    q: "",
    searching: false,
    loading: false,
  });
  const [editing, setEditing] = React.useState<string | null>(null);
  const sentinel = React.useRef<HTMLLIElement | null>(null);

  // A refreshed first page wins; later pages survive, deduplicated. A search in progress is
  // untouched by a refresh — the founder is looking at filtered results, not the paged list.
  React.useEffect(() => {
    setState((prev) => {
      if (prev.q) return prev;
      const firstIds = new Set(initial.items.map((s) => s.id));
      // Slice at the actual first-page length, not a hardcoded page size — a short first page
      // (fewer sessions than a full page) would otherwise mis-split the later pages already
      // loaded, either dropping rows or duplicating them.
      const later = prev.items.slice(initial.items.length).filter((s) => !firstIds.has(s.id));
      return {
        ...prev,
        items: [...initial.items, ...later],
        nextCursor: prev.items.length > initial.items.length ? prev.nextCursor : initial.nextCursor,
      };
    });
  }, [initial]);

  const actions = useSessionActions({
    onRemoved: (id) => setState((p) => ({ ...p, items: p.items.filter((s) => s.id !== id) })),
    onRestored: (session) =>
      setState((p) => ({
        ...p,
        items: p.items.some((s) => s.id === session.id) ? p.items : [session, ...p.items],
      })),
    onRenamed: (id, title) =>
      setState((p) => ({ ...p, items: p.items.map((s) => (s.id === id ? { ...s, title } : s)) })),
    onPinned: (session) =>
      setState((p) => ({ ...p, items: p.items.map((s) => (s.id === session.id ? session : s)) })),
  });

  const loadMore = React.useCallback(async () => {
    if (state.loading || !state.nextCursor || state.q) return;
    // Captured at call time so the response below can tell a search that started mid-flight
    // apart from the paged list this request was actually for — mirrors the search effect's
    // own `p.q !== q` guard.
    const requestQ = state.q;
    const cursor = state.nextCursor;
    setState((p) => ({ ...p, loading: true }));
    const result = await sessionClient.page(cursor);
    setState((p) => {
      // A search started while this request was in flight: the founder is looking at filtered
      // results now, so this page of the *unfiltered* list must not be spliced in. `loading`
      // still clears — otherwise it would stay stuck true and block every loadMore after.
      if (p.q !== requestQ) return { ...p, loading: false };
      if (!result.ok) return { ...p, loading: false };
      const seen = new Set(p.items.map((s) => s.id));
      return {
        ...p,
        loading: false,
        items: [...p.items, ...result.data.items.filter((s) => !seen.has(s.id))],
        nextCursor: result.data.nextCursor,
      };
    });
  }, [state.loading, state.nextCursor, state.q]);

  // Infinite scroll: the sentinel row at the end asks for the next page when it becomes visible.
  React.useEffect(() => {
    const node = sentinel.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadMore();
      },
      { rootMargin: "120px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [loadMore]);

  // Search: debounced, replaces the list; clearing restores the paged list from the first page.
  // A changed query discards `nextCursor` outright — a cursor issued for one filter is never
  // valid for another.
  React.useEffect(() => {
    if (!state.q) return;
    const q = state.q;
    const handle = setTimeout(async () => {
      setState((p) => ({ ...p, searching: true }));
      const result = await sessionClient.search(q);
      setState((p) =>
        p.q !== q ? p : { ...p, searching: false, items: result.ok ? result.data.items : [], nextCursor: null },
      );
    }, 250);
    return () => clearTimeout(handle);
  }, [state.q]);

  function setQuery(q: string) {
    setState((p) =>
      q ? { ...p, q } : { ...p, q: "", searching: false, items: initial.items, nextCursor: initial.nextCursor },
    );
  }

  const groups = groupSessions(state.items);

  return (
    <>
      <div className="relative px-2 group-data-[collapsible=icon]:hidden">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <SidebarInput
          value={state.q}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search sessions"
          aria-label="Search sessions"
          className="pl-8 pr-12"
        />
        <Kbd className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2">⌘K</Kbd>
      </div>

      {state.items.length === 0 && !state.searching ? (
        <p className="px-4 py-3 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
          {state.q ? "No sessions match." : "No sessions yet. Start one to begin."}
        </p>
      ) : null}

      {groups.map((group) => (
        <SidebarGroup key={group.key} className="py-1">
          <SidebarGroupLabel className="font-mono text-[10px] tracking-[0.16em] uppercase text-muted-foreground/60">
            {group.label}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {group.sessions.map((session) => (
                <Row
                  key={session.id}
                  session={session}
                  active={pathname === routes.planSession(session.id)}
                  editing={editing === session.id}
                  onEdit={() => setEditing(session.id)}
                  onEditDone={(id) => setEditing((cur) => (cur === id ? null : cur))}
                  actions={actions}
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}

      <SidebarMenu>
        {(state.loading || state.searching) &&
          [0, 1, 2].map((i) => (
            <SidebarMenuItem key={i}>
              <SidebarMenuSkeleton />
            </SidebarMenuItem>
          ))}
        {state.nextCursor && !state.q && <li ref={sentinel} aria-hidden className="h-px" />}
      </SidebarMenu>
    </>
  );
}

function Row({
  session,
  active,
  editing,
  onEdit,
  onEditDone,
  actions,
}: {
  session: ChatSession;
  active: boolean;
  editing: boolean;
  onEdit: () => void;
  onEditDone: (id: string) => void;
  actions: ReturnType<typeof useSessionActions>;
}) {
  const [draft, setDraft] = React.useState(session.title);
  React.useEffect(() => setDraft(session.title), [session.title]);

  // `commit()` calls `onEditDone()`, which unmounts this input — and the resulting native blur
  // re-enters `onBlur` (which also calls `commit()`) before React has had a chance to reflect
  // that the edit is over. Without a guard, Enter fires `actions.rename` twice: once from the
  // key handler, once from the blur it triggers. The ref is reset when a new edit session
  // starts (not on every render) and is never reset mid-session — the input unmounts right
  // after, so there is nothing left to guard once it has fired once.
  const committingRef = React.useRef(false);
  React.useEffect(() => {
    if (editing) committingRef.current = false;
  }, [editing]);

  async function commit() {
    if (committingRef.current) return;
    committingRef.current = true;
    const title = draft.trim();
    if (title && title !== session.title) await actions.rename(session.id, title);
    onEditDone(session.id);
  }

  function cancel() {
    committingRef.current = true;
    setDraft(session.title);
    onEditDone(session.id);
  }

  return (
    <SidebarMenuItem>
      {editing ? (
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label="Session name"
          maxLength={200}
          onBlur={() => void commit()}
          onKeyDown={(e) => {
            if (e.key === "Enter") void commit();
            if (e.key === "Escape") cancel();
          }}
          className="h-8 w-full rounded-md border border-primary/50 bg-background px-2 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      ) : (
        <SidebarMenuButton
          tooltip={session.title}
          isActive={active}
          render={<Link href={routes.planSession(session.id)} />}
          className={cn(
            "h-8 pr-7 text-[13px]",
            active &&
              "bg-sidebar-primary/10 text-sidebar-primary before:absolute before:inset-y-1 before:left-0 before:w-0.5 before:rounded-full before:bg-sidebar-primary",
          )}
        >
          <MessageSquareIcon className="size-4 shrink-0 group-data-[collapsible=icon]:block" />
          <span className="truncate">{session.title}</span>
          {session.pinnedAt && <PinIcon className="ml-auto size-3 shrink-0 text-muted-foreground/70" />}
        </SidebarMenuButton>
      )}
      {!editing && (
        <SessionMenu
          session={session}
          actions={actions}
          onRenameInline={onEdit}
          // SidebarMenuItem is `group/menu-item relative`, so this sits over the row rather
          // than nested inside it — a button nested in a <Link> is invalid HTML.
          className={cn(
            "absolute top-1/2 right-1 -translate-y-1/2 size-6",
            "opacity-0 transition group-hover/menu-item:opacity-100 group-focus-within/menu-item:opacity-100 aria-expanded:opacity-100 data-popup-open:opacity-100 max-md:opacity-100",
            "group-data-[collapsible=icon]:hidden",
          )}
        />
      )}
    </SidebarMenuItem>
  );
}
