"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Wordmark } from "@/components/shared/logo";
import { PlaybookCta } from "@/components/auth/playbook-cta";

// Kept in step with the section ids in app/page.tsx. "#modules" pointed at a section that no
// longer exists on this page - and had not existed for a while, so the link did nothing.
const LINKS = [
  { href: "#gap", label: "The gap" },
  { href: "#tiers", label: "Tiers" },
  { href: "#stack", label: "Stack" },
  { href: "#how", label: "How it works" },
  { href: "#faq", label: "FAQ" },
];

export function SiteNav() {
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

        <PlaybookCta className="vc-btn3d inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold whitespace-nowrap sm:px-4.5 sm:text-[13.5px] [&_svg]:size-3.5">
          <span className="sm:hidden">Playbook</span>
          <span className="hidden sm:inline">Open the playbook</span>
          <ArrowRightIcon />
        </PlaybookCta>
      </div>
    </header>
  );
}
