"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckIcon } from "lucide-react";

import { updateProfileAction } from "@/lib/auth/actions";
import {
  updateProfileSchema,
  type UpdateProfilePayload,
  type UpdateProfileValues,
} from "@/lib/auth/schemas";
import { FormField } from "@/components/auth/register-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

/**
 * The editable half of the settings page.
 *
 * Only the three fields a user actually owns. Email is absent because it is the account key
 * Google verified — changing it is an identity change, not a preference — and role is absent
 * because it is an authorisation decision the server makes.
 */
export function ProfileForm({
  defaultName,
  defaultPhone,
  defaultLinkedin,
}: {
  defaultName: string;
  defaultPhone: string;
  defaultLinkedin: string;
}) {
  const router = useRouter();
  const { update: updateSession } = useSession();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);

  const form = useForm<UpdateProfileValues, unknown, UpdateProfilePayload>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      name: defaultName,
      phone: defaultPhone,
      linkedinUrl: defaultLinkedin,
    },
  });

  const { isSubmitting, errors, isDirty } = form.formState;

  const OWN_FIELDS = ["name", "phone", "linkedinUrl"] as const;
  type OwnField = (typeof OWN_FIELDS)[number];
  const isOwnField = (field: string | undefined): field is OwnField =>
    OWN_FIELDS.includes(field as OwnField);

  async function onSubmit(values: UpdateProfilePayload) {
    setFormError(null);
    setSaved(false);

    const result = await updateProfileAction(values);

    if (!result.ok) {
      if (isOwnField(result.field)) form.setError(result.field, { message: result.message });
      else setFormError(result.message);
      return;
    }

    /**
     * Reset to the SAVED values, not the typed ones. The phone field is normalised on the way
     * through (`+91 98765 43210` → `+919876543210`), so resetting to what was typed would
     * leave the form dirty against a value the server already has, and the next save would
     * post a no-op change.
     */
    form.reset({
      name: values.name,
      phone: values.phone,
      linkedinUrl: values.linkedinUrl ?? "",
    });
    setSaved(true);

    /**
     * Both calls are needed, and they do different jobs. The action rewrote the session cookie
     * server-side; `updateSession()` re-reads it and broadcasts to every `useSession()` consumer
     * — the sidebar footer and the topbar avatar are client components, so a server re-render
     * alone would leave them showing the old name. `router.refresh()` then updates the server
     * components on this page.
     */
    await updateSession();
    router.refresh();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
      <FormField
        id="settings-name"
        label="Full name"
        error={errors.name?.message}
        input={
          <Input
            id="settings-name"
            autoComplete="name"
            placeholder="Ada Lovelace"
            aria-invalid={Boolean(errors.name)}
            disabled={isSubmitting}
            {...form.register("name")}
          />
        }
      />

      <FormField
        id="settings-phone"
        label="Mobile number"
        hint="Include your country code — spaces and dashes are fine."
        error={errors.phone?.message}
        input={
          <Input
            id="settings-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+91 98765 43210"
            aria-invalid={Boolean(errors.phone)}
            disabled={isSubmitting}
            {...form.register("phone")}
          />
        }
      />

      <FormField
        id="settings-linkedin"
        label={
          <>
            LinkedIn <span className="font-normal text-muted-foreground">(optional)</span>
          </>
        }
        error={errors.linkedinUrl?.message}
        input={
          <Input
            id="settings-linkedin"
            type="url"
            inputMode="url"
            placeholder="https://linkedin.com/in/yourname"
            aria-invalid={Boolean(errors.linkedinUrl)}
            disabled={isSubmitting}
            {...form.register("linkedinUrl")}
          />
        }
      />

      {formError ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12.5px] text-destructive"
        >
          {formError}
        </p>
      ) : null}

      <div className="mt-1 flex items-center gap-3">
        <Button type="submit" disabled={isSubmitting || !isDirty}>
          {isSubmitting ? (
            <>
              <Spinner /> Saving…
            </>
          ) : (
            "Save changes"
          )}
        </Button>

        {/* `aria-live` so the confirmation is announced, not just shown. */}
        <span aria-live="polite" className="text-[12.5px] text-muted-foreground">
          {saved && !isDirty ? (
            <span className="inline-flex items-center gap-1.5 text-brand-strong dark:text-brand">
              <CheckIcon className="size-3.5" />
              Saved
            </span>
          ) : null}
        </span>
      </div>
    </form>
  );
}
