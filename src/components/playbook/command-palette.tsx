"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { MessageSquareIcon, PlusIcon } from "lucide-react";

import type { ChatSession } from "@/lib/chat/api";
import { sessionClient } from "@/lib/chat/session-client";
import { startSession, sessionHref } from "@/lib/chat/start-session";
import { NAV } from "@/lib/config/navigation";
import { useViewAs } from "@/components/playbook/view-as-provider";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { routes } from "@/lib/routes";

/**
 * ⌘K. One box that reaches every surface and every session, for the founder who would rather
 * type than scroll. The session search is the same endpoint the rail uses, so the two never
 * disagree about what a query matches.
 */
export function CommandPalette() {
  const router = useRouter();
  const { data } = useSession();
  const { viewing } = useViewAs();
  const isAdmin = data?.user?.role === "ADMIN";
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [results, setResults] = React.useState<ChatSession[]>([]);

  // Same filter as the sidebar's nav — an admin-only entry left unfiltered here would still be
  // reachable via ⌘K even though the sidebar hides it.
  const destinations = NAV.filter((item) => !item.adminOnly || (isAdmin && !viewing));

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Escape and an outside click both close the dialog through `onOpenChange` rather than
  // through `go()`, so without this the query and its results survive a close and the next
  // ⌘K reopens showing stale rows from a search the founder already dismissed.
  React.useEffect(() => {
    if (open) return;
    setQ("");
    setResults([]);
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const query = q.trim();
    if (query.length < 2) {
      setResults([]);
      return;
    }
    const handle = setTimeout(async () => {
      const r = await sessionClient.search(query, 20);
      // Guard against a slower, older request landing after a faster, newer one — the query
      // may have changed (or been cleared) while this response was in flight.
      if (r.ok && q.trim() === query) setResults(r.data.items);
    }, 250);
    return () => clearTimeout(handle);
  }, [q, open]);

  function go(href: string) {
    setOpen(false);
    setQ("");
    router.push(href);
  }

  return (
    <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Jump to a page or a session">
      <Command shouldFilter={false}>
        <CommandInput value={q} onValueChange={setQ} placeholder="Search sessions or jump to…" />
        <CommandList>
          <CommandEmpty>{q.trim().length < 2 ? "Type to search your sessions." : "Nothing matches."}</CommandEmpty>
          <CommandGroup heading="Go to">
            <CommandItem
              onSelect={async () => {
                const r = await startSession();
                if (r.ok) go(sessionHref(r.id));
                else setOpen(false);
              }}
            >
              <PlusIcon /> New session
            </CommandItem>
            {destinations.map((item) => (
              <CommandItem key={item.href} onSelect={() => go(item.href)}>
                <item.icon /> {item.title}
              </CommandItem>
            ))}
          </CommandGroup>
          {results.length > 0 && (
            <CommandGroup heading="Sessions">
              {results.map((s) => (
                <CommandItem key={s.id} onSelect={() => go(routes.planSession(s.id))}>
                  <MessageSquareIcon /> <span className="truncate">{s.title}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
