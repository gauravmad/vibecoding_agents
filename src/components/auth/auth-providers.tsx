"use client";

import * as React from "react";
import { SessionProvider } from "next-auth/react";

import { AuthDialogProvider } from "@/components/auth/auth-dialog-provider";

/** The client-side auth context for the whole app: session state plus the shared sign-in dialog. */
export function AuthProviders({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <AuthDialogProvider>{children}</AuthDialogProvider>
    </SessionProvider>
  );
}
