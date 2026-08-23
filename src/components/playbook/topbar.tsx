"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";

import { SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeSwitch } from "@/components/shared/theme-switch";
import { SessionMenu } from "@/components/chat/session-menu";
import { routes } from "@/lib/routes";

/**
 * The workspace topbar, ported from Mesa-LMS's Nexus AI.
 *
 * Sticky, one line, and deliberately quiet: a trigger, the title, and the way out. The route
 * name comes from the path rather than being threaded down as a prop, so a new page cannot ship
 * with a stale heading.
 *
 * "View site" sits top-right rather than in the sidebar footer, because leaving is a
 * destination, not a session — and the footer belongs to the signed-in user. Glass rather than
 * the 3D fill, so it never competes with the composer's send button for attention.
 */

// Longest prefix first: `/dashboard/docs/install` must not be matched by `/dashboard/docs`,
// and `/dashboard` would swallow everything if it came before its own children.
const SECTION_LABELS: [string, string][] = [
  [routes.docsInstall, "Installation guide"],
  [routes.docs, "Documentation"],
  [routes.projects, "Projects"],
  [routes.plan, "MVP Plan"],
  [routes.settings, "Profile & settings"],
  [routes.dashboard, "Dashboard"],
];

function sectionLabel(pathname: string): string {
  const match = SECTION_LABELS.find(([prefix]) => pathname.startsWith(prefix));
  return match ? match[1] : "AI CTO";
}

export function Topbar({ sessionTitle }: { sessionTitle?: string } = {}) {
  const pathname = usePathname();

  // `/dashboard/plan/<uuid>` — the only route with a session to act on.
  const match = /^\/dashboard\/plan\/([0-9a-f-]{36})$/.exec(pathname);
  const sessionId = match?.[1];

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur">
      <SidebarTrigger />
      <h1 className="min-w-0 flex-1 truncate font-heading text-sm font-semibold tracking-tight">
        {sessionTitle ?? sectionLabel(pathname)}
      </h1>

      {sessionId && (
        <SessionMenu
          sessionId={sessionId}
          title={sessionTitle ?? "this session"}
          // Nothing to render once it is gone, so leave for the workspace home.
          redirectTo="/dashboard"
        />
      )}

      <ThemeSwitch />

      <Link
        href="/"
        className="nexus-btn-glass flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium text-foreground/80 transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <ArrowLeftIcon className="size-3.5" />
        <span className="hidden sm:inline">View site</span>
      </Link>
    </header>
  );
}
