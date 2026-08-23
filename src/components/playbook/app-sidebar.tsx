"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  BookOpenIcon,
  ChevronsUpDownIcon,
  ExternalLinkIcon,
  FolderGitIcon,
  LayoutDashboardIcon,
  Loader2Icon,
  LogOutIcon,
  MessageSquareIcon,
  PlusIcon,
  SettingsIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { logoutAction } from "@/lib/auth/actions";
import { startSession, sessionHref } from "@/lib/chat/start-session";
import { initialsOf } from "@/lib/initials";
import type { ChatSession } from "@/lib/chat/api";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { SessionMenu } from "@/components/chat/session-menu";
import {
  WorkspaceBrand,
  WorkspaceMark,
} from "@/components/chat/workspace-brand";
import { routes } from "@/lib/routes";

/**
 * The four surfaces, in the order a founder meets them.
 *
 * Named for what they are doing rather than for the data behind them — "MVP Plan", not
 * "Sessions" — because the label is the promise, and a founder arrives wanting a plan, not
 * wanting to manage conversations.
 */
const NAV = [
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
function isActiveNav(pathname: string, href: string): boolean {
  return href === routes.dashboard
    ? pathname === href
    : pathname.startsWith(href);
}

/**
 * The workspace sidebar, ported from Mesa-LMS's Nexus AI.
 *
 * Same structure: the brand lockup, a 3D "New session" button, then the sessions themselves as
 * two-line rows — title over a "when · how many messages" line. The chat list IS the navigation
 * here, so there is no separate nav section competing with it.
 *
 * `collapsible="icon"` keeps an icon rail when collapsed. The default ("offcanvas") slides the
 * whole sidebar away, which loses the session list entirely and leaves nothing to navigate with.
 */
export function AppSidebar({ sessions }: { sessions: ChatSession[] }) {
  const pathname = usePathname();

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="gap-3">
        <WorkspaceBrand className="px-1 pt-1 group-data-[collapsible=icon]:hidden" />
        <WorkspaceMark className="mx-auto hidden size-8 group-data-[collapsible=icon]:block" />
        <NewSessionButton />
      </SidebarHeader>

      {/* No nested ScrollArea: SidebarContent already scrolls, and a scroll-area viewport sizes
          itself to its content — which stops long titles truncating. */}
      <SidebarContent className="min-h-0">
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

        {sessions.length === 0 ? (
          <p className="px-4 py-3 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
            No sessions yet. Start one to begin.
          </p>
        ) : (
          <SidebarGroup>
            <SidebarGroupLabel>Recent</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {sessions.map((session) => {
                  const href = routes.planSession(session.id);
                  const active = pathname === href;
                  return (
                    <SidebarMenuItem key={session.id}>
                      <SidebarMenuButton
                        // The tooltip is what makes the collapsed rail usable — an icon alone
                        // cannot distinguish one session from another.
                        tooltip={session.title}
                        isActive={active}
                        className={cn(
                          // pr-8 reserves the action's column: without it a long title truncates
                          // underneath the trigger instead of before it.
                          "relative h-auto min-w-0 py-2 pr-8 group-data-[collapsible=icon]:pr-2",
                          active &&
                            "bg-sidebar-primary/10 text-sidebar-primary before:absolute before:inset-y-1 before:left-0 before:w-0.5 before:rounded-full before:bg-sidebar-primary",
                        )}
                        render={<Link href={href} />}
                      >
                        <MessageSquareIcon className="size-4 shrink-0" />
                        {/*
                          The two-line label needs its own min-w-0 chain. SidebarMenuButton
                          truncates its last child, which here is the flex COLUMN — and
                          `truncate` on a flex column does nothing for its children.
                        */}
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5 overflow-hidden group-data-[collapsible=icon]:hidden">
                          <span className="truncate text-sm leading-tight">
                            {session.title}
                          </span>
                          <span className="truncate text-[0.6875rem] leading-tight text-muted-foreground">
                            {relativeDay(
                              session.lastMessageAt ?? session.createdAt,
                            )}{" "}
                            · {session.messageCount} message
                            {session.messageCount === 1 ? "" : "s"}
                            {session.tier !== null
                              ? ` · Tier ${session.tier}`
                              : ""}
                          </span>
                        </span>
                      </SidebarMenuButton>

                      {/*
                        A sibling of the row rather than a child of it: the row IS the
                        <Link>, and a button nested inside an anchor is invalid HTML that
                        navigates on click no matter how many events you swallow.

                        Hidden until the row is hovered or something inside it takes focus, so
                        thirty sessions do not read as thirty dot-menus — but forced visible
                        while its own menu is open, or it would vanish the moment the pointer
                        left the row for the popup.
                      */}
                      <SessionMenu
                        sessionId={session.id}
                        title={session.title}
                        // Deleting or archiving the session you are looking at leaves the route
                        // pointing at nothing; the others just re-render the list in place.
                        redirectTo={active ? routes.plan : undefined}
                        className={cn(
                          "absolute top-1/2 right-1 -translate-y-1/2",
                          // `transition` rather than `transition-opacity`: the trigger's own
                          // base class is transition-colors, and tailwind-merge keeps only the
                          // last transition-* — the plain one covers both.
                          "opacity-0 transition group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 aria-expanded:opacity-100 data-popup-open:opacity-100",
                          // Coarse pointers never hover, so on touch the action is always there.
                          "max-md:opacity-100",
                          "group-data-[collapsible=icon]:hidden",
                        )}
                      />
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarUserMenu />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

/**
 * "New session" as a sidebar row.
 *
 * Deliberately not a shared Button: this has to inherit the collapsed-rail behaviour (shrinking
 * to an icon square) which a plain Button does not do, and it carries `nexus-btn-3d` — the
 * bevelled, coloured-spill surface that no cva variant here expresses.
 */
function NewSessionButton() {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  async function onClick() {
    setPending(true);
    const result = await startSession();
    if (!result.ok) {
      setPending(false);
      return;
    }
    router.push(sessionHref(result.id));
    // Reset AFTER navigating, not on unmount. This button lives in the sidebar, which is part
    // of the layout and therefore survives the route change — so nothing ever unmounts it and
    // a pending flag left set stays set, leaving "Starting…" on screen forever.
    setPending(false);
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className={cn(
        "nexus-btn-3d relative flex w-full items-center justify-start gap-2 overflow-hidden rounded-xl px-3 py-2 text-sm font-medium",
        "text-primary-foreground disabled:opacity-70",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        "group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0",
      )}
    >
      {pending ? (
        <Loader2Icon className="relative size-4 animate-spin" />
      ) : (
        <PlusIcon className="relative size-4" />
      )}
      <span className="relative group-data-[collapsible=icon]:hidden">
        {pending ? "Starting…" : "New session"}
      </span>
    </button>
  );
}

/** The role enum is internal vocabulary; this is what belongs on screen. */
const ROLE_LABELS: Record<string, string> = {
  USER: "founder",
  MANAGER: "manager",
  ADMIN: "admin",
};

/**
 * The sidebar account control.
 *
 * Reads the real session, renders the actual avatar — a short-lived signed URL for an object in
 * our own private bucket, re-minted by the backend on every session read — and signs the user
 * out for real.
 */
function SidebarUserMenu() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [isSigningOut, setIsSigningOut] = React.useState(false);

  if (status === "loading") {
    return (
      <div className="flex w-full items-center gap-2 p-2">
        <Skeleton className="size-6 shrink-0 rounded-full" />
        <div className="grid flex-1 gap-1 group-data-[collapsible=icon]:hidden">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-2.5 w-16" />
        </div>
      </div>
    );
  }
  if (!session?.user) return null;

  const { name, email, avatarUrl, role } = session.user;

  async function onSignOut() {
    setIsSigningOut(true);
    // Revokes the backend refresh token too, via the signOut event in src/auth.ts — clearing
    // the cookie alone would leave that token live for its full seven days.
    await logoutAction();
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center gap-2 rounded-md p-2 text-left text-sm transition-colors outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-1">
        <Avatar size="sm">
          {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
          <AvatarFallback className="bg-primary/20 font-heading text-[10px] font-semibold text-primary">
            {initialsOf(name)}
          </AvatarFallback>
        </Avatar>
        <span className="grid flex-1 leading-tight group-data-[collapsible=icon]:hidden">
          <span className="truncate text-[13px] font-medium">{name}</span>
          <span className="truncate text-[10.5px] text-muted-foreground">
            {ROLE_LABELS[role] ?? role.toLowerCase()}
          </span>
        </span>
        <ChevronsUpDownIcon className="size-3.5 text-muted-foreground group-data-[collapsible=icon]:hidden" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-56">
        {/*
          Wrapped in a group because DropdownMenuLabel is Base UI's Menu.GroupLabel, which throws
          "MenuGroupContext is missing" outside one — that error was taking this whole menu down
          when it opened.
        */}
        <DropdownMenuGroup>
          <DropdownMenuLabel className="truncate">{email}</DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/dashboard/settings" />}>
          <SettingsIcon />
          Profile &amp; settings
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/" />}>
          <ExternalLinkIcon />
          View landing page
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={onSignOut}
          disabled={isSigningOut}
          variant="destructive"
        >
          <LogOutIcon />
          {isSigningOut ? "Logging out…" : "Log out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function relativeDay(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  // Same IST pin as the transcript's stamps. Unpinned, this formatted in whatever zone the
  // process happened to run in — so a session started at 2am IST rendered as the previous day
  // on a UTC server, and the sidebar disagreed with the timestamps inside the session.
  return new Date(iso).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
  });
}
