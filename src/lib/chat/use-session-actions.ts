"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";

import type { ChatSession } from "@/lib/chat/api";
import { sessionClient } from "@/lib/chat/session-client";
import type { ActionResult } from "@/lib/chat/session-client";
import { DeferredActions } from "@/lib/chat/deferred-actions";
import { toast } from "@/components/ui/toast";
import { routes } from "@/lib/routes";

/**
 * Every session action, once.
 *
 * The rail, the table and the session view all pin, rename, archive and delete; this is the one
 * place that knows the optimistic order of operations, the undo toast, and when the router
 * needs a refresh. Callers supply how THEIR list reacts (`onRemoved`, `onRestored`) and nothing
 * else.
 *
 * Called once per surface — not once per row. A hook instance owns one `DeferredActions`
 * timer map; a per-row instance would give every row its own undo clock instead of one shared
 * by the list it belongs to.
 */
export type SessionActionHandlers = {
  onRemoved?: (id: string) => void;
  onRestored?: (session: ChatSession) => void;
  onRenamed?: (id: string, title: string) => void;
  onPinned?: (session: ChatSession) => void;
  /** Where to go when the session being acted on is the one on screen. */
  redirectTo?: string;
};

const UNDO_MS = 5000;

export function useSessionActions(handlers: SessionActionHandlers = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const deferred = React.useRef<DeferredActions | null>(null);
  deferred.current ??= new DeferredActions({ delayMs: UNDO_MS });
  const [busy, setBusy] = React.useState<Set<string>>(() => new Set());

  // A tab closed mid-countdown must still honour the delete the founder did not undo.
  React.useEffect(() => {
    const flush = () => void deferred.current?.flush();
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const mark = React.useCallback((id: string, on: boolean) => {
    setBusy((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const leaveIfCurrent = React.useCallback(
    (id: string) => {
      if (pathname === routes.planSession(id)) router.push(handlers.redirectTo ?? routes.plan);
    },
    [pathname, router, handlers.redirectTo],
  );

  const rename = React.useCallback(
    async (id: string, title: string): Promise<ActionResult<ChatSession>> => {
      mark(id, true);
      const result = await sessionClient.rename(id, title);
      mark(id, false);
      if (result.ok) {
        handlers.onRenamed?.(id, result.data.title);
        router.refresh();
      }
      return result;
    },
    [handlers, mark, router],
  );

  const pin = React.useCallback(
    async (id: string, pinned: boolean): Promise<ActionResult<ChatSession>> => {
      const result = await sessionClient.pin(id, pinned);
      if (result.ok) {
        handlers.onPinned?.(result.data);
        router.refresh();
      } else {
        toast.add({ type: "error", title: result.message });
      }
      return result;
    },
    [handlers, router],
  );

  const archive = React.useCallback(
    (session: ChatSession) => {
      handlers.onRemoved?.(session.id);
      leaveIfCurrent(session.id);
      void sessionClient.archive(session.id).then((result) => {
        if (!result.ok) {
          handlers.onRestored?.(session);
          toast.add({ type: "error", title: result.message });
          return;
        }
        toast.add({
          title: "Session archived",
          description: session.title,
          timeout: UNDO_MS,
          actionProps: {
            children: "Undo",
            onClick: () => {
              void sessionClient.unarchive(session.id).then((undo) => {
                if (undo.ok) handlers.onRestored?.(session);
                else toast.add({ type: "error", title: undo.message });
                router.refresh();
              });
            },
          },
          onClose: () => router.refresh(),
        });
      });
    },
    [handlers, leaveIfCurrent, router],
  );

  const remove = React.useCallback(
    (session: ChatSession) => {
      handlers.onRemoved?.(session.id);
      leaveIfCurrent(session.id);
      deferred.current!.schedule(session.id, async () => {
        const result = await sessionClient.remove(session.id, { keepalive: true });
        if (!result.ok) {
          handlers.onRestored?.(session);
          toast.add({ type: "error", title: result.message });
        }
        router.refresh();
      });
      toast.add({
        title: "Session deleted",
        description: session.title,
        timeout: UNDO_MS,
        actionProps: {
          children: "Undo",
          onClick: () => {
            if (deferred.current!.undo(session.id)) handlers.onRestored?.(session);
          },
        },
      });
    },
    [handlers, leaveIfCurrent, router],
  );

  /** For the archived table: bring a session back without the delete-style undo toast. */
  const restore = React.useCallback(
    async (session: ChatSession) => {
      const result = await sessionClient.unarchive(session.id);
      if (result.ok) {
        handlers.onRestored?.(session);
        router.refresh();
      } else {
        toast.add({ type: "error", title: result.message });
      }
    },
    [handlers, router],
  );

  return { rename, pin, archive, remove, restore, busy };
}
