"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";

import type { ChatSession } from "@/lib/chat/api";
import { sessionClient } from "@/lib/chat/session-client";
import type { ActionResult } from "@/lib/chat/session-client";
import { pendingSessionDeletes } from "@/lib/chat/deferred-actions";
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
 * Called once per surface — not once per row. Deferred deletes are queued on the module-level
 * `pendingSessionDeletes` (see `deferred-actions.ts`), not on anything owned by this hook, so a
 * scheduled delete survives this component unmounting — which is exactly what happens when
 * deleting the session on screen navigates the founder away from it.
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
  const [busy, setBusy] = React.useState<Set<string>>(() => new Set());

  // Read through a ref rather than closing over `handlers` directly: the five callbacks below
  // are memoised once and then fired later — by a timer, by an Undo click — by which point a
  // re-render may have handed this hook a new `handlers` object. Closing over the object itself
  // would call whichever `onRemoved`/`onRestored` was current at *schedule* time; the ref always
  // reads the one current at *fire* time.
  const handlersRef = React.useRef(handlers);
  handlersRef.current = handlers;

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
      if (pathname === routes.planSession(id)) {
        router.push(handlersRef.current.redirectTo ?? routes.plan);
      }
    },
    [pathname, router],
  );

  const rename = React.useCallback(
    async (id: string, title: string): Promise<ActionResult<ChatSession>> => {
      mark(id, true);
      const result = await sessionClient.rename(id, title);
      mark(id, false);
      if (result.ok) {
        handlersRef.current.onRenamed?.(id, result.data.title);
        router.refresh();
      }
      return result;
    },
    [mark, router],
  );

  const pin = React.useCallback(
    async (id: string, pinned: boolean): Promise<ActionResult<ChatSession>> => {
      const result = await sessionClient.pin(id, pinned);
      if (result.ok) {
        handlersRef.current.onPinned?.(result.data);
        router.refresh();
      } else {
        toast.add({ type: "error", title: result.message });
      }
      return result;
    },
    [router],
  );

  const archive = React.useCallback(
    (session: ChatSession) => {
      handlersRef.current.onRemoved?.(session.id);
      leaveIfCurrent(session.id);
      void sessionClient.archive(session.id).then((result) => {
        if (!result.ok) {
          handlersRef.current.onRestored?.(session);
          toast.add({ type: "error", title: result.message });
          return;
        }
        const toastId = toast.add({
          title: "Session archived",
          description: session.title,
          timeout: UNDO_MS,
          actionProps: {
            children: "Undo",
            onClick: () => {
              toast.close(toastId);
              void sessionClient.unarchive(session.id).then((undo) => {
                if (undo.ok) handlersRef.current.onRestored?.(session);
                else toast.add({ type: "error", title: undo.message });
                router.refresh();
              });
            },
          },
          onClose: () => router.refresh(),
        });
      });
    },
    [leaveIfCurrent, router],
  );

  const remove = React.useCallback(
    (session: ChatSession) => {
      // The rail and the table each run their own `useSessionActions()` with their own
      // optimistic state, so the same session can reach here twice — once per surface. The
      // shared `pendingSessionDeletes` queue is keyed by session id and `schedule` silently
      // replaces whatever timer and closure were already there, so a second call would cancel
      // the first surface's delete and hand its Undo button a closure that only restores the
      // *second* surface's list. Bail out before any of that happens.
      if (pendingSessionDeletes.has(session.id)) return;
      handlersRef.current.onRemoved?.(session.id);
      leaveIfCurrent(session.id);
      pendingSessionDeletes.schedule(session.id, async () => {
        const result = await sessionClient.remove(session.id, { keepalive: true });
        if (!result.ok) {
          handlersRef.current.onRestored?.(session);
          toast.add({ type: "error", title: result.message });
        }
        router.refresh();
      });
      const toastId = toast.add({
        title: "Session deleted",
        description: session.title,
        timeout: UNDO_MS,
        actionProps: {
          children: "Undo",
          onClick: () => {
            toast.close(toastId);
            if (pendingSessionDeletes.undo(session.id)) handlersRef.current.onRestored?.(session);
          },
        },
      });
    },
    [leaveIfCurrent, router],
  );

  /** For the archived table: bring a session back without the delete-style undo toast. */
  const restore = React.useCallback(
    async (session: ChatSession) => {
      const result = await sessionClient.unarchive(session.id);
      if (result.ok) {
        handlersRef.current.onRestored?.(session);
        router.refresh();
      } else {
        toast.add({ type: "error", title: result.message });
      }
    },
    [router],
  );

  return { rename, pin, archive, remove, restore, busy };
}
