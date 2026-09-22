import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { auth } from "@/auth";
import { readViewAs } from "@/lib/auth/view-as";
import { AvatarUploader } from "@/components/settings/avatar-uploader";
import { ProfileForm } from "@/components/settings/profile-form";
import { Separator } from "@/components/ui/separator";
import { ScrollablePage } from "@/components/playbook/scrollable-page";

export const metadata: Metadata = {
  title: "Profile & settings",
};

/** The role enum is an internal vocabulary; this is what a person should read. */
const ROLE_LABELS: Record<string, string> = {
  USER: "Founder",
  MANAGER: "Manager",
  ADMIN: "Admin",
};

/**
 * Account settings.
 *
 * A server component so the user is read from the session cookie on the server and the page
 * arrives already populated — no loading flash, and no client-side fetch of a profile the
 * server already had in hand.
 */
export default async function SettingsPage() {
  const session = await auth();
  // The layout guards this already; repeated here because `session.user` is destructured below
  // and a layout is one refactor away from no longer being the thing that protects this route.
  if (!session?.user) redirect("/?auth=signin&next=/dashboard/settings");

  // These forms edit the admin's OWN account, and the actions behind them already refuse to
  // run while viewing (lib/auth/actions.ts) — so rendering them here would show the admin's own
  // profile inside the "Viewing as X" frame, not the viewed user's. Same treatment as the admin
  // Users page: notFound() rather than a page that only pretends to work.
  if (await readViewAs()) notFound();

  const { name, email, phone, linkedinUrl, avatarUrl, role } = session.user;

  return (
    <ScrollablePage>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.24em] text-brand-strong dark:text-brand">
            YOUR ACCOUNT
          </p>
          <h1 className="mt-2 font-heading text-2xl font-semibold tracking-tight md:text-3xl">
            Profile &amp; settings
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
            How you show up across the playbook. Your picture is stored on our
            own bucket, so it keeps working long after a Google link would have
            expired.
          </p>
        </div>

        <section className="rounded-xl border bg-card p-5 md:p-6">
          <h2 className="font-heading text-sm font-semibold tracking-tight">
            Profile picture
          </h2>
          <div className="mt-4">
            <AvatarUploader name={name} avatarUrl={avatarUrl} />
          </div>

          <Separator className="my-6" />

          <h2 className="font-heading text-sm font-semibold tracking-tight">
            Details
          </h2>
          <div className="mt-4">
            <ProfileForm
              defaultName={name}
              defaultPhone={phone ?? ""}
              defaultLinkedin={linkedinUrl ?? ""}
            />
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5 md:p-6">
          <h2 className="font-heading text-sm font-semibold tracking-tight">
            Account
          </h2>
          <p className="mt-1 text-[12.5px] text-muted-foreground">
            Set when you signed up. Get in touch if either needs to change.
          </p>

          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[12.5px] text-muted-foreground">Email</dt>
              <dd className="mt-0.5 truncate font-medium">{email}</dd>
            </div>
            <div>
              <dt className="text-[12.5px] text-muted-foreground">Role</dt>
              <dd className="mt-0.5 font-medium">
                {ROLE_LABELS[role] ?? role}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </ScrollablePage>
  );
}
