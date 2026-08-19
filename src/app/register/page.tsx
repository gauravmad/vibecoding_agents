import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "Create your account",
  description:
    "Create an account to open the AI CTO playbook — the build path, the tier decision tree, and the module docs.",
};

export default async function RegisterPage() {
  // Someone already signed in has no business on a signup form; send them where they belong.
  const session = await auth();
  if (session?.user) {
    redirect(session.user.profileComplete ? "/dashboard" : "/register/complete");
  }

  return (
    <AuthShell
      eyebrow="CREATE YOUR ACCOUNT"
      title="Start with your size."
      description="One account gets you the whole playbook: the build path, the tier decision tree, and a doc page for every module."
      footer={
        <>
          Already have an account?{" "}
          <Link
            href="/?auth=signin"
            className="font-medium text-brand underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
