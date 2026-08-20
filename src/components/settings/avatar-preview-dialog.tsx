"use client";

import * as React from "react";
import { ImageUpIcon, Trash2Icon } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { initialsOf } from "@/lib/initials";

/** `1.8 MB` — so the size means something to a person deciding whether to shrink it. */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export type AvatarDialogMode = "view" | "confirm";

/**
 * The profile-picture popup, in two modes.
 *
 * `view` shows the picture already on the account, with the actions that change it.
 * `confirm` shows a picture just chosen from disk, before anything is uploaded.
 *
 * The preview is a large CIRCLE on purpose rather than the raw rectangle. Every avatar in the
 * app is a circular `object-cover` crop, so showing the full image here would preview something
 * the user is never going to see — and a portrait photo would look fine in the dialog and lose
 * its subject's head in the sidebar. This shows the actual crop, at a size worth looking at.
 */
export function AvatarPreviewDialog({
  open,
  onOpenChange,
  mode,
  name,
  imageUrl,
  file,
  busy,
  error,
  onChoose,
  onConfirm,
  onRemove,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: AvatarDialogMode;
  name: string;
  imageUrl: string | null;
  file: { name: string; size: number } | null;
  busy: boolean;
  error: string | null;
  onChoose: () => void;
  onConfirm: () => void;
  onRemove: () => void;
}) {
  const isConfirm = mode === "confirm";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // A dismiss mid-upload would leave the spinner running behind a closed dialog with no
        // way to see the outcome, so the dialog is held open until the request settles.
        if (busy) return;
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isConfirm ? "Use this photo?" : "Profile picture"}</DialogTitle>
          <DialogDescription>
            {isConfirm
              ? "This is how it will appear across the playbook."
              : "How you appear in the sidebar, the header and anywhere else you show up."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-3 py-2">
          <div className="relative size-44 shrink-0 overflow-hidden rounded-full ring-1 ring-border">
            {imageUrl ? (
              // A plain <img>: this is either a `blob:` URL for a file that has not been
              // uploaded yet, or a signed GCS URL — neither is something next/image can
              // usefully optimise, and both change identity on every pick.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt={isConfirm ? "The photo you selected" : `${name}'s profile picture`}
                className="size-full object-cover"
              />
            ) : (
              <div className="flex size-full items-center justify-center bg-brand/20 font-heading text-4xl font-semibold text-brand-strong dark:text-brand">
                {initialsOf(name)}
              </div>
            )}
          </div>

          {file ? (
            <p className="max-w-full truncate text-center text-[12.5px] text-muted-foreground">
              <span className="font-medium text-foreground">{file.name}</span>
              {" · "}
              {formatBytes(file.size)}
            </p>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="w-full rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-center text-[12.5px] text-destructive"
            >
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter className="gap-2 sm:flex-row sm:justify-end">
          {isConfirm ? (
            <>
              <Button type="button" variant="ghost" disabled={busy} onClick={onChoose}>
                Choose a different photo
              </Button>
              <Button type="button" disabled={busy} onClick={onConfirm}>
                {busy ? (
                  <>
                    <Spinner /> Uploading…
                  </>
                ) : (
                  "Use this photo"
                )}
              </Button>
            </>
          ) : (
            <>
              {imageUrl ? (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={onRemove}
                  className="text-muted-foreground hover:text-destructive sm:mr-auto"
                >
                  {busy ? (
                    <>
                      <Spinner /> Removing…
                    </>
                  ) : (
                    <>
                      <Trash2Icon data-icon="inline-start" />
                      Remove
                    </>
                  )}
                </Button>
              ) : null}
              <Button type="button" disabled={busy} onClick={onChoose}>
                <ImageUpIcon data-icon="inline-start" />
                {imageUrl ? "Change photo" : "Upload a photo"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
