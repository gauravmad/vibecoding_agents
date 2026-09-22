"use server";

import { AuthError } from "next-auth";
import { unstable_rethrow } from "next/navigation";

import { auth, signIn, signOut, refreshSession } from "@/auth";
import * as api from "@/lib/auth/api";
import { ApiError } from "@/lib/auth/api";
import { exitViewAs, readViewAs } from "@/lib/auth/view-as";
import {
  AVATAR_ACCEPT,
  AVATAR_MAX_BYTES,
  completeProfileSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from "@/lib/auth/schemas";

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

/**
 * Settings saves in place — there is nowhere to redirect to, so success carries no
 * destination. Kept separate from `ActionResult` so a caller cannot read a `redirectTo` that
 * was never going to be there.
 */
export type ProfileResult =
  | { ok: true }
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
  // These use the admin's own token, so while viewing someone else they would silently edit the
  // admin's account. Refuse instead.
  if (await readViewAs()) {
    return { ok: false, message: "This is a read-only view. Exit the view to change your own profile." };
  }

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

/**
 * Save the settings page.
 *
 * Ends with `refreshSession()` for the same reason profile completion does: the NextAuth cookie
 * holds a SNAPSHOT of the user, so without rewriting it the sidebar and menus would go on
 * showing the old name until the access token happened to rotate.
 */
export async function updateProfileAction(values: unknown): Promise<ProfileResult> {
  // These use the admin's own token, so while viewing someone else they would silently edit the
  // admin's account. Refuse instead.
  if (await readViewAs()) {
    return { ok: false, message: "This is a read-only view. Exit the view to change your own profile." };
  }

  const session = await auth();
  if (!session?.accessToken) {
    return { ok: false, message: "Your session expired. Please sign in again." };
  }

  const parsed = updateProfileSchema.safeParse(values);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return {
      ok: false,
      message: first?.message ?? "Check the details you entered and try again.",
      field: fieldOf(first?.path[0]),
    };
  }

  try {
    await api.updateProfile(session.accessToken, parsed.data);
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, message: error.message };
    return { ok: false, message: "Could not save your details. Please try again." };
  }

  await refreshSession();
  return { ok: true };
}

/**
 * Upload a new profile picture.
 *
 * The file crosses as FormData because that is the only way a File reaches a server action;
 * it is then unwrapped to raw bytes, since the backend parses the body with `express.raw`
 * rather than a multipart parser. Note `next.config.ts` raises the server-action body limit to
 * match — the 1MB default would reject most phone photos before this function ever ran.
 */
export async function uploadAvatarAction(formData: FormData): Promise<ProfileResult> {
  // These use the admin's own token, so while viewing someone else they would silently edit the
  // admin's account. Refuse instead.
  if (await readViewAs()) {
    return { ok: false, message: "This is a read-only view. Exit the view to change your own profile." };
  }

  const session = await auth();
  if (!session?.accessToken) {
    return { ok: false, message: "Your session expired. Please sign in again." };
  }

  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Choose an image to upload." };
  }
  // Checked again here rather than trusting the file picker: `accept` on an input is a filter
  // for the dialog, not a constraint — a caller can post anything to a server action.
  if (!(AVATAR_ACCEPT as readonly string[]).includes(file.type)) {
    return { ok: false, message: "Use a JPEG, PNG or WebP image." };
  }
  if (file.size > AVATAR_MAX_BYTES) {
    return { ok: false, message: "That image is larger than 5MB. Please choose a smaller one." };
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    await api.uploadAvatar(session.accessToken, bytes, file.type);
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, message: error.message };
    return { ok: false, message: "Could not upload that image. Please try again." };
  }

  await refreshSession();
  return { ok: true };
}

export async function removeAvatarAction(): Promise<ProfileResult> {
  // These use the admin's own token, so while viewing someone else they would silently edit the
  // admin's account. Refuse instead.
  if (await readViewAs()) {
    return { ok: false, message: "This is a read-only view. Exit the view to change your own profile." };
  }

  const session = await auth();
  if (!session?.accessToken) {
    return { ok: false, message: "Your session expired. Please sign in again." };
  }

  try {
    await api.removeAvatar(session.accessToken);
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, message: error.message };
    return { ok: false, message: "Could not remove your picture. Please try again." };
  }

  await refreshSession();
  return { ok: true };
}

export async function logoutAction(): Promise<void> {
  // Cleared before signing out: the cookie otherwise survives up to its own expiry (well after
  // the session dies), and a second admin signing in on the same browser would inherit a view
  // whose audit trail names the first admin.
  await exitViewAs();
  // The backend session is revoked by the `signOut` event in the NextAuth config, so a stolen
  // refresh token dies here too rather than living out its full seven days.
  await signOut({ redirectTo: "/" });
}
