"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontalIcon, Trash2Icon } from "lucide-react";

import { cn } from "@/lib/utils";
import { deleteSessionAction } from "@/lib/chat/actions";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";

/**
 * Per-session actions.
 *
 * Delete is behind a confirmation because it is genuinely irreversible — the transcript and the
 * embedded memory go with the session, and a founder who has spent twenty minutes reaching a
 * plan should not lose it to a mis-click on a row they were trying to open.
 *
 * `redirectTo` is passed when the menu is rendered inside the session being deleted: once it is
 * gone there is nothing to render, so the caller says where to go instead.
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
  const [confirming, setConfirming] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function onDelete() {
    setError(null);
    setDeleting(true);

    const result = await deleteSessionAction(sessionId);

    if (!result.ok) {
      setDeleting(false);
      setError(result.message);
      return;
    }

    setConfirming(false);
    // The action revalidates the layout, so the sidebar and list drop the row on their own.
    if (redirectTo) router.push(redirectTo);
    else router.refresh();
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
            variant="destructive"
            onClick={(event) => {
              event.preventDefault();
              setConfirming(true);
            }}
          >
            <Trash2Icon />
            Delete session
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirming} onOpenChange={(open) => !deleting && setConfirming(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this session?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium text-foreground">{title}</span> and everything in it —
              the conversation and any plan it produced — will be removed. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12.5px] text-destructive"
            >
              {error}
            </p>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={(event) => {
                // Held open while the request runs: closing on click would hide the spinner and
                // any error the delete comes back with.
                event.preventDefault();
                void onDelete();
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {deleting ? (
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
