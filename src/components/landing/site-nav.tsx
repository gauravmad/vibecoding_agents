"use client";

import * as React from "react";
import Link from "next/link";

import { cn } from "@/lib/utils";
import { Wordmark } from "@/components/shared/logo";
import { AuthCta } from "@/components/auth/auth-cta";

// Kept in step with the section ids in app/page.tsx.
const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#kit", label: "What you get" },
  { href: "#compare", label: "Compared" },
];

export function SiteNav({ signedIn }: { signedIn: boolean }) {
  const [scrolled, setScrolled] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-300",
        scrolled
          ? "border-b border-border bg-background/75 backdrop-blur-xl"
          : "border-b border-transparent"
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 md:px-8">
        <Link href="/" className="transition-opacity hover:opacity-80">
          <Wordmark />
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <AuthCta
          signedIn={signedIn}
          className={cn(
            "inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-full px-4.5 text-[13.5px] font-semibold whitespace-nowrap",
            // Signed in, the button is the way back to work, so it carries the brand weight.
            // Signed out it sits quieter: the hero's "Get started" is the page's main action.
            signedIn ? "vc-btn3d" : "vc-btn3d-dark"
          )}
        >
          {signedIn ? "Dashboard" : "Sign in"}
        </AuthCta>
      </div>
    </header>
  );
}
