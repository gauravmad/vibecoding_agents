"use client";

import * as React from "react";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  MoreHorizontalIcon,
  PencilLineIcon,
  PinIcon,
  PinOffIcon,
  Trash2Icon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import type { ChatSession } from "@/lib/chat/api";
import type { useSessionActions } from "@/lib/chat/use-session-actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

/**
 * Per-session actions: pin, rename, archive (or restore, once archived), delete.
 *
 * Only delete is behind a confirmation, because only delete is irreversible — the transcript and
 * the embedded memory go with the session, and a founder who has spent twenty minutes reaching a
 * plan should not lose it to a mis-click on a row they were trying to open. Archive and delete
 * both get an undo toast from `actions`, which is where the irreversibility actually lives now;
 * the confirm dialog here is just a second gate in front of it.
 *
 * `actions` is `useSessionActions()`, called once by the surface that owns this menu (the rail,
 * the table, the session view) — never once per row. This component only reads it.
 *
 * `onRenameInline` lets a caller with its own inline editor (the rail) take over the rename
 * affordance instead of the dialog below.
 */
export function SessionMenu({
  session,
  actions,
  onRenameInline,
  className,
  align = "end",
}: {
  session: ChatSession;
  actions: ReturnType<typeof useSessionActions>;
  onRenameInline?: () => void;
  className?: string;
  align?: "start" | "end";
}) {
  const [renaming, setRenaming] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const pending = actions.busy.has(session.id);
  const archived = session.status === "ARCHIVED";

  async function onRename(nextTitle: string) {
    setError(null);
    const result = await actions.rename(session.id, nextTitle.trim());
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setRenaming(false);
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`Actions for ${session.title}`}
          onClick={(event) => {
            // The row is a link; without this the menu opens and then navigates away from it.
            event.preventDefault();
            event.stopPropagation();
          }}
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground",
            "transition-colors hover:bg-muted hover:text-foreground",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            className,
          )}
        >
          <MoreHorizontalIcon className="size-4" />
        </DropdownMenuTrigger>

        <DropdownMenuContent align={align} className="w-44">
          <DropdownMenuItem
            onClick={(event) => {
              event.preventDefault();
              void actions.pin(session.id, !session.pinnedAt);
            }}
          >
            {session.pinnedAt ? <PinOffIcon /> : <PinIcon />}
            {session.pinnedAt ? "Unpin" : "Pin"}
          </DropdownMenuItem>

          <DropdownMenuItem
            onClick={(event) => {
              event.preventDefault();
              setError(null);
              if (onRenameInline) onRenameInline();
              else setRenaming(true);
            }}
          >
            <PencilLineIcon />
            Rename
          </DropdownMenuItem>

          {archived ? (
            <DropdownMenuItem
              onClick={(event) => {
                event.preventDefault();
                void actions.restore(session);
              }}
            >
              <ArchiveRestoreIcon />
              Restore
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              onClick={(event) => {
                event.preventDefault();
                actions.archive(session);
              }}
            >
              <ArchiveIcon />
              Archive
            </DropdownMenuItem>
          )}

          <DropdownMenuSeparator />

          <DropdownMenuItem
            variant="destructive"
            onClick={(event) => {
              event.preventDefault();
              setError(null);
              setConfirming(true);
            }}
          >
            <Trash2Icon />
            Delete session
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <RenameDialog
        open={renaming}
        title={session.title}
        pending={pending}
        error={error}
        onOpenChange={(open) => !pending && setRenaming(open)}
        onSubmit={onRename}
      />

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this session?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium text-foreground">{session.title}</span> and everything
              in it — the conversation and any plan it produced — will be removed. This cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                // Optimistic and deferred: the request itself does not go out until the undo
                // toast expires, so there is nothing to wait for here — close right away.
                actions.remove(session);
                setConfirming(false);
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/**
 * Rename, as a form.
 *
 * The field is uncontrolled so typing never waits on a render, and the form is keyed on `title`
 * so reopening the dialog after a successful rename starts from the *new* name rather than from
 * stale state — remounting is what resets an uncontrolled input.
 */
function RenameDialog({
  open,
  title,
  pending,
  error,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  title: string;
  pending: boolean;
  error: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (title: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form
          key={title}
          onSubmit={(event) => {
            event.preventDefault();
            const next = new FormData(event.currentTarget).get("title");
            onSubmit(typeof next === "string" ? next : "");
          }}
          className="grid gap-4"
        >
          <DialogHeader>
            <DialogTitle>Rename session</DialogTitle>
            <DialogDescription>
              Sessions are named from your first message. Give this one something you will
              recognise in a list of thirty.
            </DialogDescription>
          </DialogHeader>

          <Input
            name="title"
            defaultValue={title}
            maxLength={200}
            autoFocus
            disabled={pending}
            aria-label="Session name"
            placeholder="Session name"
          />

          {error && <InlineError>{error}</InlineError>}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? (
                <>
                  <Spinner /> Saving…
                </>
              ) : (
                "Save"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function InlineError({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12.5px] text-destructive"
    >
      {children}
    </p>
  );
}
