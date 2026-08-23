"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { routes } from "@/lib/routes";
import { byCategory, displayName } from "@/lib/docs/catalogue";

/**
 * The documentation index, as a rail.
 *
 * Grouped by what a module is *for* rather than by tier, because a founder reading about
 * auth wants to know how auth works — not to first pick a tier and then discover their
 * question was answered on a different page. One page per module; the tiers become
 * variants inside it, which is also the only arrangement that lets them be compared.
 */
export function DocsNav() {
  const pathname = usePathname();
  const groups = byCategory();

  return (
    <nav aria-label="Documentation" className="flex flex-col gap-6 text-sm">
      <div className="flex flex-col gap-1">
        <Link
          href={routes.docsInstall}
          className={cn(
            "rounded-md px-2 py-1.5 transition-colors",
            pathname === routes.docsInstall
              ? "bg-sidebar-primary/10 font-medium text-sidebar-primary"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          Installation
        </Link>
      </div>

      {groups.map(({ category, modules }) => (
        <div key={category} className="flex flex-col gap-1">
          <p className="px-2 font-mono text-[10.5px] tracking-[0.14em] text-muted-foreground/70 uppercase">
            {category}
          </p>
          {modules.map((module) => {
            const href = `${routes.docs}/${module.name}`;
            const active = pathname === href;
            return (
              <Link
                key={module.id}
                href={href}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-md px-2 py-1.5 capitalize transition-colors",
                  active
                    ? "bg-sidebar-primary/10 font-medium text-sidebar-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span>{displayName(module)}</span>
                {/* How many ways this module can be built. A reader deciding between tiers
                    should see at a glance that auth has four answers and payments has one. */}
                <span className="font-mono text-[10px] tabular-nums opacity-50">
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
