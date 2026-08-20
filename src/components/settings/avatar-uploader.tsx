"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ImageUpIcon } from "lucide-react";

import { removeAvatarAction, uploadAvatarAction } from "@/lib/auth/actions";
import { AVATAR_ACCEPT, AVATAR_MAX_BYTES } from "@/lib/auth/schemas";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { AvatarPreviewDialog, type AvatarDialogMode } from "@/components/settings/avatar-preview-dialog";
import { initialsOf } from "@/lib/initials";

/**
 * The profile picture control.
 *
 * Picking a file does NOT upload it. The file opens in a dialog first, at a size where the
 * user can actually judge the crop, and only "Use this photo" sends it. The image itself lives
 * in a private GCS bucket; `avatarUrl` is a signed URL the backend re-mints on every read, so
 * this component treats it as display-only and never stores it.
 */
export function AvatarUploader({
  name,
  avatarUrl,
}: {
  name: string;
  avatarUrl: string | null;
}) {
  const router = useRouter();
  const { update: updateSession } = useSession();

  const inputRef = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState(false);
  const [mode, setMode] = React.useState<AvatarDialogMode>("view");
  const [pending, setPending] = React.useState<{ file: File; url: string } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  /**
   * An object URL is a document-lifetime allocation. Revoking on unmount alone is not enough —
   * picking three photos in a row creates three, and only the last would ever be released.
   */
  const releasePending = React.useCallback(() => {
    setPending((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return null;
    });
  }, []);

  React.useEffect(() => releasePending, [releasePending]);

  /**
   * Push the change everywhere, not just here.
   *
   * `router.refresh()` alone re-renders server components — which is why the sidebar footer and
   * the topbar avatar used to keep showing the old picture: both are CLIENT components reading
   * a cached `SessionProvider`, and a server re-render never touches that cache. `updateSession()`
   * re-reads `/api/auth/session` and broadcasts to every `useSession()` consumer in the tree, so
   * the header and sidebar update in the same tick as this page.
   */
  async function propagate() {
    await updateSession();
    router.refresh();
  }

  function openPicker() {
    setError(null);
    inputRef.current?.click();
  }

  function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Let the same file be chosen twice in a row: without clearing, re-picking the identical
    // file after a cancel fires no `change` event and the button looks broken.
    event.target.value = "";
    if (!file) return;

    setError(null);

    // Checked here so an obvious mistake fails instantly instead of after an upload. The server
    // action re-checks both; this is feedback, not enforcement.
    if (!(AVATAR_ACCEPT as readonly string[]).includes(file.type)) {
      setError("Use a JPEG, PNG or WebP image.");
      setMode("view");
      setOpen(true);
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      setError("That image is larger than 5MB. Please choose a smaller one.");
      setMode("view");
      setOpen(true);
      return;
    }

    releasePending();
    setPending({ file, url: URL.createObjectURL(file) });
    setMode("confirm");
    setOpen(true);
  }

  async function onConfirm() {
    if (!pending) return;
    setError(null);
    setBusy(true);

    const body = new FormData();
    body.set("avatar", pending.file);
    const result = await uploadAvatarAction(body);

    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }

    await propagate();
    releasePending();
    setOpen(false);
  }

  async function onRemove() {
    setError(null);
    setBusy(true);
    const result = await removeAvatarAction();
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    await propagate();
    setOpen(false);
  }

  function openViewer() {
    setError(null);
    releasePending();
    setMode("view");
    setOpen(true);
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <button
        type="button"
        onClick={openViewer}
        className="group relative shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Preview your profile picture"
      >
        <Avatar className="size-20">
          {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
          <AvatarFallback className="bg-brand/20 font-heading text-xl font-semibold text-brand-strong dark:text-brand">
            {initialsOf(name)}
          </AvatarFallback>
        </Avatar>
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-black/45 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          <ImageUpIcon className="size-5 text-white" />
        </span>
      </button>

      <div className="flex flex-col gap-2">
        <input
          ref={inputRef}
          type="file"
          accept={AVATAR_ACCEPT.join(",")}
          onChange={onPick}
          className="sr-only"
          aria-label="Choose a profile picture"
          disabled={busy}
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={openPicker}>
            <ImageUpIcon data-icon="inline-start" />
            {avatarUrl ? "Change picture" : "Upload picture"}
          </Button>
          {avatarUrl ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={openViewer}
              className="text-muted-foreground"
            >
              Preview
            </Button>
          ) : null}
        </div>

        {/* Errors raised while the dialog is closed still need somewhere to land. */}
        {error && !open ? (
          <p role="alert" className="text-[12.5px] text-destructive">
            {error}
          </p>
        ) : (
          <p className="text-[12.5px] text-muted-foreground">
            JPEG, PNG or WebP — up to 5MB. You&apos;ll see a preview before it saves.
          </p>
        )}
      </div>

      <AvatarPreviewDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            // Dropping the pending file on close is what makes "Cancel" mean cancel.
            releasePending();
            setError(null);
          }
        }}
        mode={mode}
        name={name}
        imageUrl={mode === "confirm" ? (pending?.url ?? null) : avatarUrl}
        file={mode === "confirm" && pending ? { name: pending.file.name, size: pending.file.size } : null}
        busy={busy}
        error={error}
        onChoose={openPicker}
        onConfirm={onConfirm}
        onRemove={onRemove}
      />
    </div>
  );
}
