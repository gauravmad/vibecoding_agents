"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpenIcon,
  FolderGitIcon,
  LayoutDashboardIcon,
  MessageSquareIcon,
} from "lucide-react";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { routes } from "@/lib/routes";

/**
 * The four surfaces, in the order a founder meets them.
 *
 * Named for what they are doing rather than for the data behind them — "MVP Plan", not
 * "Sessions" — because the label is the promise, and a founder arrives wanting a plan, not
 * wanting to manage conversations.
 */
export const NAV = [
  { href: routes.dashboard, label: "Dashboard", icon: LayoutDashboardIcon },
  { href: routes.plan, label: "MVP Plan", icon: MessageSquareIcon },
  { href: routes.projects, label: "Projects", icon: FolderGitIcon },
  { href: routes.docs, label: "Documentation", icon: BookOpenIcon },
] as const;

/**
 * `/dashboard` is a prefix of every other route, so a plain `startsWith` would light up the
 * whole nav at once. It alone matches exactly; the rest own their subtrees, which is what
 * keeps "MVP Plan" highlighted while reading one session.
 */
export function isActiveNav(pathname: string, href: string): boolean {
  return href === routes.dashboard
    ? pathname === href
    : pathname.startsWith(href);
}

/** The primary nav: the four workspace surfaces, above the session rail. */
export function PrimaryNav() {
  const pathname = usePathname();

  return (
    <SidebarGroup>
      <SidebarGroupContent>
        <SidebarMenu>
          {NAV.map((item) => (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton
                tooltip={item.label}
                isActive={isActiveNav(pathname, item.href)}
                render={<Link href={item.href} />}
              >
                <item.icon />
                <span>{item.label}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
