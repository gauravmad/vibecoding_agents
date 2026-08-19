import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { AuthShell } from "@/components/auth/auth-shell";
import { CompleteProfileForm } from "@/components/auth/complete-profile-form";

export const metadata: Metadata = {
  title: "One more thing",
  description: "Add the details we need before the playbook opens.",
};

/**
 * Where a fresh Google sign-in lands. The proxy already gates this route, but a page that can
 * be reached signed-out by any other means still checks for itself — a gate you only enforce in
 * one layer is a gate you eventually forget to enforce.
 */
export default async function CompleteProfilePage() {
  const session = await auth();
  if (!session?.user) redirect("/?auth=signin&next=/register/complete");
  if (session.user.profileComplete) redirect("/dashboard");

  const firstName = session.user.name?.split(" ")[0];

  return (
    <AuthShell
      eyebrow="ONE MORE THING"
      title={firstName ? `Nice to meet you, ${firstName}.` : "Nice to meet you."}
      description="Google told us your name and email but not how to reach you. Add a mobile number and the playbook opens."
    >
      <CompleteProfileForm
        defaultName={session.user.name ?? ""}
        defaultPhone={session.user.phone ?? ""}
        defaultLinkedin={session.user.linkedinUrl ?? ""}
      />
    </AuthShell>
  );
}
