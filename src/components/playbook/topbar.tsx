"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeSwitch } from "@/components/shared/theme-switch";
import { crumbsFor, type Crumb } from "@/lib/config/navigation";
import { routes } from "@/lib/routes";

/**
 * The workspace topbar, ported from Mesa-LMS's Nexus AI.
 *
 * Sticky, one line, and deliberately quiet: a trigger, the section label, and the way out. The
 * route name comes from the path rather than being threaded down as a prop, so a new page cannot
 * ship with a stale heading.
 *
 * A session's own title and its actions menu live in `ChatSessionView`'s header instead of here
 * — this component is rendered once by the layout, above every route, so it never has a session
 * object to act on; only `/dashboard/plan/<id>` does, and that page renders its own header row.
 *
 * "View site" sits top-right rather than in the sidebar footer, because leaving is a
 * destination, not a session — and the footer belongs to the signed-in user. Glass rather than
 * the 3D fill, so it never competes with the composer's send button for attention.
 */

/**
 * Settings sits outside NAV_SECTIONS — it is reached from the account menu, not the nav — so
 * it needs its own trail. Everything else derives from the nav config.
 */
const STANDALONE: [string, string, string][] = [
  [routes.settings, "Account", "Profile & settings"],
  [routes.docsInstall, "Library", "Installation guide"],
];

function trailFor(pathname: string): Crumb[] {
  const standalone = STANDALONE.find(([prefix]) => pathname.startsWith(prefix));
  if (standalone) {
    const [href, section, label] = standalone;
    return [
      { label: "Dashboard", href: routes.dashboard },
      { label: section },
      { label, href },
    ];
  }
  return crumbsFor(pathname);
}

export function Topbar() {
  const pathname = usePathname();
  const router = useRouter();
  const trail = trailFor(pathname);
  // Nothing to go back to from the front door; every other surface sits under it.
  const canGoBack = pathname !== routes.dashboard;

  return (
    <header
      data-print-hide
      className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur"
    >
      <SidebarTrigger />

      {canGoBack && (
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Go back"
          className="nexus-btn-glass hidden size-8 shrink-0 items-center justify-center rounded-lg border text-foreground/70 transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:flex"
        >
          <ChevronLeftIcon className="size-4" />
        </button>
      )}

      {/* The trail, not a single heading: on a nested page a lone label says where you are but
          not what you are inside, which is the question a founder three clicks deep is asking. */}
      <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-1.5 text-sm">
          {trail.map((crumb, i) => {
            const last = i === trail.length - 1;
            return (
              <li key={`${crumb.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
                {i > 0 && (
                  <ChevronRightIcon
                    aria-hidden
                    className="size-3.5 shrink-0 text-muted-foreground/50"
                  />
                )}
                {crumb.href && !last ? (
                  <Link
                    href={crumb.href}
                    className="hidden shrink-0 text-muted-foreground transition-colors hover:text-foreground sm:inline"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    aria-current={last ? "page" : undefined}
                    className={
                      last
                        ? "truncate font-heading font-semibold tracking-tight"
                        : "hidden shrink-0 text-muted-foreground sm:inline"
                    }
                  >
                    {crumb.label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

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
