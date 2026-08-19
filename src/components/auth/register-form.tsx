"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "next-auth/react";
import { ArrowRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { registerAction } from "@/lib/auth/actions";
import { registerSchema, type RegisterPayload, type RegisterValues } from "@/lib/auth/schemas";
import { GoogleButton } from "@/components/auth/google-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";

/**
 * Account creation: everything the backend needs to have a real person on file.
 *
 * The phone number is required and LinkedIn is not, which is a deliberate split — the phone is
 * the field Google can never supply, and the reason a Google sign-up gets sent to a completion
 * step rather than straight through.
 */
export function RegisterForm() {
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isGooglePending, setIsGooglePending] = React.useState(false);

  // Three type arguments, because the schema transforms: the fields hold raw strings
  // (`RegisterValues`), while a valid submit yields the parsed shape (`RegisterPayload`).
  const form = useForm<RegisterValues, unknown, RegisterPayload>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", phone: "", linkedinUrl: "" },
  });

  const { isSubmitting, errors } = form.formState;
  const isBusy = isSubmitting || isGooglePending;

  async function onSubmit(values: RegisterPayload) {
    setFormError(null);
    const result = await registerAction(values);

    if (!result.ok) {
      if (result.field) form.setError(result.field, { message: result.message });
      else setFormError(result.message);
      return;
    }

    /**
     * A full document navigation, not `router.push`.
     *
     * The session cookie was just set by a server action, and the client SessionProvider has no
     * way to learn that — it holds the `null` it fetched before sign-in and would keep reporting
     * "unauthenticated" until something else made it refetch. A hard navigation reloads the
     * provider along with the page, so the user menu and the CTA agree with the cookie the moment
     * the next screen paints.
     */
    window.location.assign(result.redirectTo);
  }

  async function onGoogle() {
    setFormError(null);
    setIsGooglePending(true);
    // Google users land on the completion step, because Google has no phone number to give.
    await signIn("google", { callbackUrl: "/dashboard" });
  }

  return (
    <div className="flex flex-col gap-5">
      <GoogleButton
        onClick={onGoogle}
        pending={isGooglePending}
        disabled={isBusy}
        label="Sign up with Google"
      />

      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-border" />
        <span className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground">OR</span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <FormField
          id="register-name"
          label="Full name"
          error={errors.name?.message}
          input={
            <Input
              id="register-name"
              autoComplete="name"
              placeholder="Ada Lovelace"
              aria-invalid={Boolean(errors.name)}
              disabled={isBusy}
              {...form.register("name")}
            />
          }
        />

        <FormField
          id="register-email"
          label="Work email"
          error={errors.email?.message}
          input={
            <Input
              id="register-email"
              type="email"
              autoComplete="email"
              placeholder="founder@company.com"
              aria-invalid={Boolean(errors.email)}
              disabled={isBusy}
              {...form.register("email")}
            />
          }
        />

        <FormField
          id="register-password"
          label="Password"
          hint="At least 8 characters."
          error={errors.password?.message}
          input={
            <Input
              id="register-password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              aria-invalid={Boolean(errors.password)}
              disabled={isBusy}
              {...form.register("password")}
            />
          }
        />

        <FormField
          id="register-phone"
          label="Mobile number"
          hint="Include your country code — spaces and dashes are fine."
          error={errors.phone?.message}
          input={
            <Input
              id="register-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+91 98765 43210"
              aria-invalid={Boolean(errors.phone)}
              disabled={isBusy}
              {...form.register("phone")}
            />
          }
        />

        <FormField
          id="register-linkedin"
          label={
            <>
              LinkedIn{" "}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </>
          }
          error={errors.linkedinUrl?.message}
          input={
            <Input
              id="register-linkedin"
              type="url"
              inputMode="url"
              placeholder="https://linkedin.com/in/yourname"
              aria-invalid={Boolean(errors.linkedinUrl)}
              disabled={isBusy}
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
          disabled={isBusy}
          className={cn("vc-btn3d mt-1 h-11 w-full rounded-full text-[14.5px] font-semibold", "[&_svg]:size-4")}
        >
          {isSubmitting ? (
            <>
              <Spinner /> Creating your account…
            </>
          ) : (
            <>
              Create account <ArrowRightIcon />
            </>
          )}
        </Button>
      </form>
    </div>
  );
}

/** A labelled input with its hint and error in one consistent block. */
export function FormField({
  id,
  label,
  hint,
  error,
  input,
}: {
  id: string;
  label: React.ReactNode;
  hint?: string;
  error?: string;
  input: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {input}
      {error ? (
        <p className="text-[12.5px] text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-[12.5px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
