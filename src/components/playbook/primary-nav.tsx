"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { NAV_SECTIONS, isNavItemActive } from "@/lib/config/navigation";
import { cn } from "@/lib/utils";

/**
 * The primary nav: the workspace surfaces, grouped, above the session rail.
 *
 * Every item renders from `lib/config/navigation.ts` — to add a link you edit that config,
 * never this component. The command palette reads the same source.
 *
 * The active item gets `.nav-gloss` (globals.css), which carries the material: a gradient
 * face, a lit top edge, a hairline ring, and a left accent bar. All four read `--primary`,
 * so the selection recolours with the workspace theme without this file knowing a hue.
 */
export function PrimaryNav() {
  const pathname = usePathname();

  return (
    <>
      {NAV_SECTIONS.map((section) => (
        <SidebarGroup key={section.title} className="px-2 py-1">
          {/* Hidden in the icon rail: a group label with no rows under it is just a stripe. */}
          <SidebarGroupLabel className="h-6 px-2 text-[10px] font-semibold tracking-[0.12em] text-muted-foreground/70 uppercase group-data-[collapsible=icon]:hidden">
            {section.title}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {section.items.map((item) => {
                const active = isNavItemActive(item, pathname);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      tooltip={item.title}
                      isActive={active}
                      className={cn(
                        "h-8 gap-2.5 rounded-lg text-[13px] [&>svg]:size-4",
                        active
                          // 800 on light / 500 on dark, and the pair is NOT symmetric by
                          // accident: the ramp inverts its roles across the toggle, so the
                          // step that reads on a near-white face is not the mirror of the one
                          // that reads on the near-black one. Measured against the LIGHTEST
                          // stop of the .nav-gloss gradient — 6.10:1 light, 6.30:1 dark.
                          // brand-300 and brand-400 both fail dark (2.81:1, 4.28:1).
                          ? "nav-gloss font-medium text-brand-800 hover:text-brand-800 dark:text-brand-500 dark:hover:text-brand-500 [&>svg]:text-primary"
                          : "text-sidebar-foreground/65 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground [&>svg]:text-sidebar-foreground/45",
                      )}
                      render={
                        <Link href={item.href}>
                          <item.icon />
                          <span className="truncate">{item.title}</span>
                          {item.step != null && (
                            <span
                              className={cn(
                                "ml-auto grid size-[18px] shrink-0 place-items-center rounded-md border text-[9px] font-semibold tabular-nums transition-colors",
                                "group-data-[collapsible=icon]:hidden",
                                active
                                  ? "border-sidebar-primary/40 bg-sidebar-primary/15 text-sidebar-primary"
                                  : "border-sidebar-border text-muted-foreground",
                              )}
                              aria-hidden
                            >
                              {item.step}
                            </span>
                          )}
                        </Link>
                      }
                    />
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </>
  );
}
