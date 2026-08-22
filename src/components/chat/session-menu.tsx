"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArchiveIcon, MoreHorizontalIcon, PencilLineIcon, Trash2Icon } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  archiveSessionAction,
  deleteSessionAction,
  renameSessionAction,
} from "@/lib/chat/actions";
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
 * Per-session actions: rename, archive, delete.
 *
 * Only delete is behind a confirmation, because only delete is irreversible — the transcript and
 * the embedded memory go with the session, and a founder who has spent twenty minutes reaching a
 * plan should not lose it to a mis-click on a row they were trying to open. Archive only moves
 * the session out of the way, so gating it too would be ceremony for its own sake.
 *
 * `redirectTo` is passed when the menu is rendered inside the session being acted on: once it is
 * deleted or archived there is nothing left to render, so the caller says where to go instead.
 */
export function SessionMenu({
  sessionId,
  title,
  redirectTo,
  className,
}: {
  sessionId: string;
  title: string;
  redirectTo?: string;
  className?: string;
}) {
  const router = useRouter();
  const [renaming, setRenaming] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  /**
   * Every action revalidates the layout server-side, so the sidebar and the list drop or
   * relabel the row on their own. All this has to decide is whether the route the user is
   * currently on still exists afterwards.
   */
  function settle(rowIsGone: boolean) {
    if (rowIsGone && redirectTo) router.push(redirectTo);
    else router.refresh();
  }

  async function onRename(nextTitle: string) {
    setError(null);
    setPending(true);

    const result = await renameSessionAction(sessionId, nextTitle);
    setPending(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    setRenaming(false);
    settle(false);
  }

  async function onArchive() {
    setError(null);
    setPending(true);

    const result = await archiveSessionAction(sessionId);
    setPending(false);

    // The menu has already closed, so there is nowhere to surface an inline error. A failed
    // archive simply leaves the row exactly where it was, which is the honest outcome.
    if (!result.ok) return;
    settle(true);
  }

  async function onDelete() {
    setError(null);
    setPending(true);

    const result = await deleteSessionAction(sessionId);

    if (!result.ok) {
      setPending(false);
      setError(result.message);
      return;
    }

    setConfirming(false);
    settle(true);
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`Actions for ${title}`}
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

        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem
            onClick={(event) => {
              event.preventDefault();
              setError(null);
              setRenaming(true);
            }}
          >
            <PencilLineIcon />
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={(event) => {
              event.preventDefault();
              void onArchive();
            }}
          >
            <ArchiveIcon />
            Archive
          </DropdownMenuItem>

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
        title={title}
        pending={pending}
        error={error}
        onOpenChange={(open) => !pending && setRenaming(open)}
        onSubmit={onRename}
      />

      <AlertDialog open={confirming} onOpenChange={(open) => !pending && setConfirming(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this session?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium text-foreground">{title}</span> and everything in it —
              the conversation and any plan it produced — will be removed. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {error && <InlineError>{error}</InlineError>}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={(event) => {
                // Held open while the request runs: closing on click would hide the spinner and
                // any error the delete comes back with.
                event.preventDefault();
                void onDelete();
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {pending ? (
                <>
                  <Spinner /> Deleting…
                </>
              ) : (
                "Delete"
              )}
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
