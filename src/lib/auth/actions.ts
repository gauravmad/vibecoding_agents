"use server";

import { AuthError } from "next-auth";
import { unstable_rethrow } from "next/navigation";

import { auth, signIn, signOut, refreshSession } from "@/auth";
import * as api from "@/lib/auth/api";
import { ApiError } from "@/lib/auth/api";
import { completeProfileSchema, loginSchema, registerSchema } from "@/lib/auth/schemas";

/**
 * The server actions the auth forms call. Each returns a result object rather than throwing, so
 * a failure renders as a message beside the field instead of an error boundary.
 *
 * Credentials never touch the browser: the form posts here, this runs on the server, and the
 * call to the backend is server-to-server.
 */

export type AuthField = "name" | "email" | "password" | "phone" | "linkedinUrl";

export type ActionResult =
  | { ok: true; redirectTo: string }
  | { ok: false; message: string; field?: AuthField };

const FIELDS = new Set<string>(["name", "email", "password", "phone", "linkedinUrl"]);

/** Point the message at the offending input when the issue names one we render. */
function fieldOf(path: PropertyKey | undefined): AuthField | undefined {
  return typeof path === "string" && FIELDS.has(path) ? (path as AuthField) : undefined;
}

/** Where a signed-in user belongs: the dashboard, unless the profile still lacks a phone. */
export async function destinationFor(profileComplete: boolean): Promise<string> {
  return profileComplete ? "/dashboard" : "/register/complete";
}

export async function loginAction(values: unknown): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, message: "Check the details you entered and try again." };
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirect: false,
    });
  } catch (error) {
    // Next signals redirects by throwing; swallowing one would strand the user on the form.
    unstable_rethrow(error);
    if (error instanceof AuthError) {
      // The backend's own wording, carried through by CredentialsError. It is deliberately
      // identical for a wrong password and an unknown email — see the backend service.
      const cause = error.cause as { err?: Error } | undefined;
      return {
        ok: false,
        message: cause?.err?.message ?? "Incorrect email or password",
        field: "password",
      };
    }
    return { ok: false, message: "Could not sign you in. Please try again." };
  }

  // Read the session back rather than trusting the login response: this is the same value the
  // proxy gates on, so the two cannot disagree about where the user should land.
  const session = await auth();
  return { ok: true, redirectTo: session?.user?.profileComplete ? "/dashboard" : "/register/complete" };
}

export async function registerAction(values: unknown): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(values);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return {
      ok: false,
      message: first?.message ?? "Check the details you entered and try again.",
      field: fieldOf(first?.path[0]),
    };
  }

  /**
   * One call, not two. The credentials provider's register mode creates the account AND
   * establishes the session in a single `authorize`, so a signup can no longer half-succeed —
   * and it spends one slot of the backend's credential rate limit instead of two.
   */
  try {
    await signIn("credentials", {
      mode: "register",
      name: parsed.data.name,
      email: parsed.data.email,
      password: parsed.data.password,
      phone: parsed.data.phone,
      linkedinUrl: parsed.data.linkedinUrl ?? "",
      redirect: false,
    });
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AuthError) {
      const cause = error.cause as { err?: { message?: string; apiCode?: string } } | undefined;
      if (cause?.err?.apiCode === "EMAIL_TAKEN") {
        return {
          ok: false,
          message: "An account with that email already exists. Sign in instead.",
          field: "email",
        };
      }
      return {
        ok: false,
        message: cause?.err?.message ?? "Could not create your account. Please try again.",
      };
    }
    return { ok: false, message: "Could not create your account. Please try again." };
  }

  // The signup form collects a phone number, so a new account is complete on arrival.
  return { ok: true, redirectTo: "/dashboard" };
}

export async function completeProfileAction(values: unknown): Promise<ActionResult> {
  const session = await auth();
  if (!session?.accessToken) {
    return { ok: false, message: "Your session expired. Please sign in again." };
  }

  const parsed = completeProfileSchema.safeParse(values);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return {
      ok: false,
      message: first?.message ?? "Check the details you entered and try again.",
      field: fieldOf(first?.path[0]),
    };
  }

  try {
    await api.completeProfile(session.accessToken, {
      name: parsed.data.name,
      phone: parsed.data.phone,
      linkedinUrl: parsed.data.linkedinUrl,
    });
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, message: error.message };
    return { ok: false, message: "Could not save your details. Please try again." };
  }

  // Without this the cookie still says `profileComplete: false`, and the proxy bounces the user
  // straight back to this page — a redirect loop out of a successful save.
  await refreshSession();

  return { ok: true, redirectTo: "/dashboard" };
}

export async function logoutAction(): Promise<void> {
  // The backend session is revoked by the `signOut` event in the NextAuth config, so a stolen
  // refresh token dies here too rather than living out its full seven days.
  await signOut({ redirectTo: "/" });
}
