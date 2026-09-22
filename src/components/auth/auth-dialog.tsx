"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "next-auth/react";
import { ArrowRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { loginAction } from "@/lib/auth/actions";
import { loginSchema, type LoginValues } from "@/lib/auth/schemas";
import type { SignInNotice } from "@/lib/auth/sign-in-notice";
import { LogoGlyph } from "@/components/shared/logo";
import { GoogleButton } from "@/components/auth/google-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";

/**
 * The sign-in modal behind every signed-out "Sign in" / "Get started" CTA.
 *
 * Sign-in only, deliberately. Creating an account asks for a name, a phone number and an
 * optional LinkedIn URL — five fields and a validation story that does not belong in a dialog
 * someone opened expecting to be one click from the dashboard. That flow gets its own page.
 */

export function AuthDialog({
  open,
  onOpenChange,
  next,
  notice,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the user was headed before the proxy intercepted them, if anywhere. */
  next?: string | null;
  /**
   * Why the dialog opened on its own, when it did. Rendered above the buttons rather than
   * beside the password field: it explains the redirect that just happened, and half the time
   * — a refused Google sign-in — it has nothing to do with the form below it.
   */
  notice?: SignInNotice | null;
}) {
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isGooglePending, setIsGooglePending] = React.useState(false);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const { isSubmitting } = form.formState;
  const isBusy = isSubmitting || isGooglePending;

  // Stale errors from a previous attempt should not greet the next person to open the dialog.
  React.useEffect(() => {
    if (!open) {
      setFormError(null);
      setIsGooglePending(false);
      form.reset();
    }
  }, [open, form]);

  async function onSubmit(values: LoginValues) {
    setFormError(null);
    const result = await loginAction(values);

    if (!result.ok) {
      if (result.field === "email" || result.field === "password") {
        form.setError(result.field, { message: result.message });
      }
      setFormError(result.message);
      return;
    }

    onOpenChange(false);
    // `next` wins when the proxy set it — but only if the profile is complete, which is what
    // the action already decided. An incomplete profile always routes to the completion form.
    const destination = next && result.redirectTo === "/dashboard" ? next : result.redirectTo;
    /**
     * A full document navigation, not `router.push`.
     *
     * The session cookie was just set by a server action, and the client SessionProvider has no
     * way to learn that — it holds the `null` it fetched before sign-in and would keep reporting
     * "unauthenticated" until something else made it refetch. A hard navigation reloads the
     * provider along with the page, so the user menu and the CTA agree with the cookie the moment
     * the next screen paints.
     */
    window.location.assign(destination);
  }

  async function onGoogle() {
    setFormError(null);
    setIsGooglePending(true);
    // A full redirect, not `redirect: false`: the OAuth flow leaves the site entirely, and the
    // callback lands on /dashboard where the proxy decides whether the profile is complete.
    await signIn("google", { callbackUrl: next ?? "/dashboard" });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="vc sm:max-w-[26rem]" showCloseButton={!isBusy}>
        <DialogHeader className="items-center text-center">
          <span className="mb-1 inline-flex size-11 items-center justify-center rounded-2xl border border-border bg-card/70">
            <LogoGlyph className="size-6" />
          </span>
          <DialogTitle className="font-heading text-xl font-semibold tracking-tight">
            Sign in to AI CTO
          </DialogTitle>
          <DialogDescription className="text-[13.5px]">
            Pick up your plan and project where you left them.
          </DialogDescription>
        </DialogHeader>

        {notice ? (
          <p
            role="status"
            className={cn(
              "rounded-lg border px-3 py-2 text-[12.5px]",
              notice.tone === "error"
                ? "border-destructive/30 bg-destructive/10 text-destructive"
                : "border-border bg-muted/50 text-muted-foreground",
            )}
          >
            {notice.message}
          </p>
        ) : null}

        <GoogleButton onClick={onGoogle} pending={isGooglePending} disabled={isBusy} />

        <div className="flex items-center gap-3">
          <span className="h-px flex-1 bg-border" />
          <span className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground">
            OR
          </span>
          <span className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="signin-email">Email</Label>
            <Input
              id="signin-email"
              type="email"
              autoComplete="email"
              placeholder="founder@company.com"
              aria-invalid={Boolean(form.formState.errors.email)}
              disabled={isBusy}
              {...form.register("email")}
            />
            {form.formState.errors.email ? (
              <p className="text-[12.5px] text-destructive">
                {form.formState.errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="signin-password">Password</Label>
            <Input
              id="signin-password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              aria-invalid={Boolean(form.formState.errors.password)}
              disabled={isBusy}
              {...form.register("password")}
            />
            {form.formState.errors.password ? (
              <p className="text-[12.5px] text-destructive">
                {form.formState.errors.password.message}
              </p>
            ) : null}
          </div>

          {/*
            The form-level error is the one the backend sent. It is intentionally the same
            wording for a wrong password and an unknown email — anything more specific turns
            this dialog into an account enumerator.
          */}
          {formError && !form.formState.errors.email && !form.formState.errors.password ? (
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
            className={cn(
              "vc-btn3d h-11 w-full rounded-full text-[14.5px] font-semibold",
              "[&_svg]:size-4",
            )}
          >
            {isSubmitting ? (
              <>
                <Spinner /> Signing in…
              </>
            ) : (
              <>
                Sign in <ArrowRightIcon />
              </>
            )}
          </Button>
        </form>

        <p className="text-center text-[13px] text-muted-foreground">
          New here?{" "}
          <Link
            href="/register"
            onClick={() => onOpenChange(false)}
            className="font-medium text-brand underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </p>
      </DialogContent>
    </Dialog>
  );
}
