"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BlocksIcon,
  ChevronsUpDownIcon,
  CompassIcon,
  ExternalLinkIcon,
  LogOutIcon,
  MessageCircleIcon,
  RouteIcon,
  SettingsIcon,
  ShieldCheckIcon,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { LogoGlyph } from "@/components/shared/logo";
import { CURRENT_TIER, stepProgress } from "@/lib/guide/steps";

const PLAYBOOK_NAV = [
  { label: "Build path", href: "/dashboard", icon: RouteIcon, exact: true },
  { label: "Choose your tier", href: "/dashboard/tiers", icon: CompassIcon },
  { label: "Modules", href: "/dashboard/modules", icon: BlocksIcon, badge: "14" },
  { label: "Launch gates", href: "/dashboard/gates", icon: ShieldCheckIcon, badge: "3" },
];

const RESEARCH_NAV = [
  { label: "Chat playground", href: "/dashboard/chat", icon: MessageCircleIcon },
];

export function AppSidebar() {
  const pathname = usePathname();
  const progress = stepProgress();

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname.startsWith(href);

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              render={<Link href="/" />}
              className="group-data-[collapsible=icon]:justify-center"
            >
              <LogoGlyph className="size-6 shrink-0" />
              <span className="grid leading-tight group-data-[collapsible=icon]:hidden">
                <span className="font-heading text-sm font-semibold tracking-tight">
                  your AI CTO
                </span>
                <span className="font-mono text-[9px] tracking-[0.22em] text-muted-foreground">
                  THE PLAYBOOK
                </span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Playbook</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {PLAYBOOK_NAV.map((item) => (
                <SidebarMenuItem key={item.label}>
                  <SidebarMenuButton
                    tooltip={item.label}
                    isActive={isActive(item.href, item.exact)}
                    render={<Link href={item.href} />}
                  >
                    <item.icon />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                  {item.badge && <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Research</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {RESEARCH_NAV.map((item) => (
                <SidebarMenuItem key={item.label}>
                  <SidebarMenuButton
                    tooltip={item.label}
                    isActive={isActive(item.href)}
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
      </SidebarContent>

      <SidebarFooter>
        <div className="rounded-lg border border-sidebar-border bg-sidebar-accent/60 p-3 group-data-[collapsible=icon]:hidden">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] tracking-[0.2em] text-muted-foreground">
              {CURRENT_TIER.code} · {CURRENT_TIER.name.toUpperCase()}
            </span>
            <span className="font-mono text-[10px] text-brand-strong dark:text-brand">
              {progress.done}/{progress.total}
            </span>
          </div>
          <Progress value={progress.pct} className="mt-2 gap-1.5" />
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            steps done — next: scaffold the boilerplate
          </p>
        </div>

        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger className="flex w-full items-center gap-2 rounded-md p-2 text-left text-sm outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-1">
                <Avatar size="sm">
                  <AvatarFallback className="bg-brand/20 font-heading text-[10px] font-semibold text-brand-strong dark:text-brand">
                    GM
                  </AvatarFallback>
                </Avatar>
                <span className="grid flex-1 leading-tight group-data-[collapsible=icon]:hidden">
                  <span className="truncate text-[13px] font-medium">Gaurav Madan</span>
                  <span className="truncate text-[10.5px] text-muted-foreground">
                    founder · tier 1 build
                  </span>
                </span>
                <ChevronsUpDownIcon className="size-3.5 text-muted-foreground group-data-[collapsible=icon]:hidden" />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="w-56">
                {/*
                  Wrapped in a group because DropdownMenuLabel is Base UI's Menu.GroupLabel,
                  which throws "MenuGroupContext is missing" outside one — that error was
                  taking this whole menu down when it opened.
                */}
                <DropdownMenuGroup>
                  <DropdownMenuLabel>admissions@mesaschool.co</DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<Link href="/" />}>
                  <ExternalLinkIcon />
                  View landing page
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <SettingsIcon />
                  Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive">
                  <LogOutIcon />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
