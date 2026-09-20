"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { routes } from "@/lib/routes";
import { byCategory, displayName } from "@/lib/docs/catalogue";
import type { InstallStep } from "@/lib/docs/steps";

const INSTALL_LINKS: readonly { step: InstallStep; label: string }[] = [
  { step: "machine", label: "Your machine" },
  { step: "agent", label: "Your AI" },
  { step: "project", label: "Your project" },
];

/**
 * The documentation index, as a rail.
 *
 * Grouped by what a module is *for* rather than by tier, because a founder reading about
 * auth wants to know how auth works — not to first pick a tier and then discover their
 * question was answered on a different page. One page per module; the tiers become
 * variants inside it, which is also the only arrangement that lets them be compared.
 *
 * The count on the right is load-bearing rather than decorative: it is how a reader learns,
 * without clicking, that auth has four answers and notifications has one.
 */
export function DocsNav() {
  const pathname = usePathname();
  const groups = byCategory();

  return (
    <nav aria-label="Documentation" className="flex flex-col gap-7 text-sm">
      {/* The installation guide's three tabs, as three rail entries.
          `usePathname` cannot see `?step=`, so all three highlight together on that route.
          That is the honest answer rather than a bug: the rail says where you are, the tab
          bar on the page says which part. Tracking the query here would mean a second
          source of truth for a control the page already owns. */}
      <div className="flex flex-col gap-1">
        <p className="mb-1 px-2.5 font-mono text-[10px] tracking-[0.16em] text-muted-foreground/60 uppercase">
          Getting set up
        </p>
        {INSTALL_LINKS.map(({ step, label }) => (
          <Link
            key={step}
            href={routes.docsInstallStep(step)}
            className={cn(
              "rounded-md px-2.5 py-1.5 transition-colors",
              pathname === routes.docsInstall
                ? "bg-primary/12 font-medium text-primary"
                : "text-foreground/70 hover:bg-muted/60 hover:text-foreground",
            )}
          >
            {label}
          </Link>
        ))}
      </div>

      {groups.map(({ category, modules }) => (
        <div key={category} className="flex flex-col gap-1">
          {/* Not `ds-label`: a category heading in the rail sits above six items and needs to
              separate them, where the same colour that works over a table column here reads
              as noise. */}
          <p className="mb-1 px-2.5 font-mono text-[10px] tracking-[0.16em] text-muted-foreground/60 uppercase">
            {category}
          </p>
          {modules.map((module) => {
            const href = `${routes.docs}/${module.name}`;
            const active = pathname === href;
            return (
              <Link
                key={module.id}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 capitalize transition-colors",
                  active
                    ? "bg-primary/12 font-medium text-primary"
                    : "text-foreground/70 hover:bg-muted/60 hover:text-foreground",
                )}
              >
                <span className="truncate">{displayName(module)}</span>
                <span
                  className={cn(
                    "font-mono text-[10px] tabular-nums transition-colors",
                    active ? "text-primary/70" : "text-muted-foreground/50",
                  )}
                >
                  {module.variants.length}
                </span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
