"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ImageUpIcon, Trash2Icon } from "lucide-react";

import { removeAvatarAction, uploadAvatarAction } from "@/lib/auth/actions";
import { AVATAR_ACCEPT, AVATAR_MAX_BYTES } from "@/lib/auth/schemas";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { initialsOf } from "@/lib/initials";

/**
 * The profile picture control.
 *
 * The image itself lives in a private GCS bucket; `avatarUrl` on the session is a signed URL
 * the backend re-mints on every read, so this component treats it as display-only and never
 * stores it. While an upload is in flight it shows a local `blob:` preview instead — the
 * signed URL for the NEW object does not exist until the round trip finishes, and showing the
 * old picture during the wait makes a successful upload look like it did nothing.
 */
export function AvatarUploader({
  name,
  avatarUrl,
}: {
  name: string;
  avatarUrl: string | null;
}) {
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [preview, setPreview] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<"upload" | "remove" | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  // An object URL is a document-lifetime allocation; without this it leaks on every pick.
  React.useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Let the same file be chosen twice in a row: without clearing, picking the identical file
    // after a failure fires no `change` event and the UI looks frozen.
    event.target.value = "";
    if (!file) return;

    setError(null);

    // Checked here purely so an obvious mistake fails instantly instead of after an upload.
    // The server action re-checks both; this is feedback, not enforcement.
    if (!(AVATAR_ACCEPT as readonly string[]).includes(file.type)) {
      setError("Use a JPEG, PNG or WebP image.");
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      setError("That image is larger than 5MB. Please choose a smaller one.");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    setBusy("upload");

    const body = new FormData();
    body.set("avatar", file);
    const result = await uploadAvatarAction(body);

    setBusy(null);
    if (!result.ok) {
      setPreview(null);
      setError(result.message);
      return;
    }

    // The action rewrote the session cookie server-side. `refresh()` re-renders the server
    // components that read it, which is what pulls the new signed URL into the sidebar too.
    router.refresh();
    setPreview(null);
  }

  async function onRemove() {
    setError(null);
    setBusy("remove");
    const result = await removeAvatarAction();
    setBusy(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    router.refresh();
  }

  const shown = preview ?? avatarUrl;
  const isBusy = busy !== null;

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <Avatar size="lg" className="size-16 shrink-0">
        {shown ? <AvatarImage src={shown} alt="" /> : null}
        <AvatarFallback className="bg-brand/20 font-heading text-base font-semibold text-brand-strong dark:text-brand">
          {initialsOf(name)}
        </AvatarFallback>
      </Avatar>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept={AVATAR_ACCEPT.join(",")}
            onChange={onPick}
            className="sr-only"
            // Named so the label-free button below still announces what it controls.
            aria-label="Choose a profile picture"
            disabled={isBusy}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            onClick={() => inputRef.current?.click()}
          >
            {busy === "upload" ? (
              <>
                <Spinner /> Uploading…
              </>
            ) : (
              <>
                <ImageUpIcon data-icon="inline-start" />
                {avatarUrl ? "Change picture" : "Upload picture"}
              </>
            )}
          </Button>

          {avatarUrl ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isBusy}
              onClick={onRemove}
              className="text-muted-foreground hover:text-destructive"
            >
              {busy === "remove" ? (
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
        </div>

        {error ? (
          <p role="alert" className="text-[12.5px] text-destructive">
            {error}
          </p>
        ) : (
          <p className="text-[12.5px] text-muted-foreground">
            JPEG, PNG or WebP — up to 5MB.
          </p>
        )}
      </div>
    </div>
  );
}
