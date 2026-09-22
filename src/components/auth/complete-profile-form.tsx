"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { completeProfileAction } from "@/lib/auth/actions";
import {
  completeProfileSchema,
  type CompleteProfilePayload,
  type CompleteProfileValues,
} from "@/lib/auth/schemas";
import { FormField } from "@/components/auth/register-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

/**
 * The step that closes the gap Google leaves.
 *
 * Google verifies an email and hands over a name — it has no phone number to give, and the
 * backend will not mark a profile complete without one. Rather than block the sign-in, that
 * account arrives here with the name pre-filled and one field left to answer.
 */
export function CompleteProfileForm({
  defaultName,
  defaultPhone,
  defaultLinkedin,
}: {
  defaultName: string;
  defaultPhone: string;
  defaultLinkedin: string;
}) {
  const [formError, setFormError] = React.useState<string | null>(null);

  const form = useForm<CompleteProfileValues, unknown, CompleteProfilePayload>({
    resolver: zodResolver(completeProfileSchema),
    defaultValues: {
      name: defaultName,
      phone: defaultPhone,
      linkedinUrl: defaultLinkedin,
    },
  });

  const { isSubmitting, errors } = form.formState;

  /** The action speaks for every auth form; this one only renders three of those fields. */
  const OWN_FIELDS = ["name", "phone", "linkedinUrl"] as const;
  type OwnField = (typeof OWN_FIELDS)[number];
  const isOwnField = (field: string | undefined): field is OwnField =>
    OWN_FIELDS.includes(field as OwnField);

  async function onSubmit(values: CompleteProfilePayload) {
    setFormError(null);
    const result = await completeProfileAction(values);

    if (!result.ok) {
      if (isOwnField(result.field)) form.setError(result.field, { message: result.message });
      else setFormError(result.message);
      return;
    }

    // The action already rewrote the server-side cookie. A full navigation is what makes the
    // client SessionProvider read it — see the note in the sign-in dialog.
    window.location.assign(result.redirectTo);
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
      <FormField
        id="complete-name"
        label="Full name"
        error={errors.name?.message}
        input={
          <Input
            id="complete-name"
            autoComplete="name"
            placeholder="Ada Lovelace"
            aria-invalid={Boolean(errors.name)}
            disabled={isSubmitting}
            {...form.register("name")}
          />
        }
      />

      <FormField
        id="complete-phone"
        label="Mobile number"
        hint="Include your country code — spaces and dashes are fine."
        error={errors.phone?.message}
        input={
          <Input
            id="complete-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            autoFocus
            placeholder="+91 98765 43210"
            aria-invalid={Boolean(errors.phone)}
            disabled={isSubmitting}
            {...form.register("phone")}
          />
        }
      />

      <FormField
        id="complete-linkedin"
        label={
          <>
            LinkedIn <span className="font-normal text-muted-foreground">(optional)</span>
          </>
        }
        error={errors.linkedinUrl?.message}
        input={
          <Input
            id="complete-linkedin"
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

      <Button
        type="submit"
        disabled={isSubmitting}
        className={cn("vc-btn3d mt-1 h-11 w-full rounded-full text-[14.5px] font-semibold", "[&_svg]:size-4")}
      >
        {isSubmitting ? (
          <>
            <Spinner /> Saving…
          </>
        ) : (
          <>
            Continue to dashboard <ArrowRightIcon />
          </>
        )}
      </Button>
    </form>
  );
}
