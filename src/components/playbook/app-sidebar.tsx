"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ChevronsUpDownIcon,
  ExternalLinkIcon,
  LogOutIcon,
  Loader2Icon,
  PlusIcon,
  SettingsIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { logoutAction } from "@/lib/auth/actions";
import { startSession, sessionHref } from "@/lib/chat/start-session";
import { initialsOf } from "@/lib/initials";
import type { ChatSession, Page } from "@/lib/chat/api";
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
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { PrimaryNav } from "@/components/playbook/primary-nav";
import { SessionRail } from "@/components/playbook/session-rail";
import { useViewAs } from "@/components/playbook/view-as-provider";
import {
  WorkspaceBrand,
  WorkspaceMark,
} from "@/components/chat/workspace-brand";

/**
 * The workspace sidebar, ported from Mesa-LMS's Nexus AI.
 *
 * Same structure: the brand lockup, a 3D "New session" button, the primary nav, then the
 * session rail — grouped by recency, searchable, infinitely paginated. The chat list IS
 * navigation here, so it sits directly under the four surfaces rather than behind a separate
 * "sessions" page.
 *
 * `collapsible="icon"` keeps an icon rail when collapsed. The default ("offcanvas") slides the
 * whole sidebar away, which loses the session list entirely and leaves nothing to navigate with.
 */
export function AppSidebar({ initial }: { initial: Page<ChatSession> }) {
  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="gap-3">
        <WorkspaceBrand className="px-1 pt-1 group-data-[collapsible=icon]:hidden" />
        <WorkspaceMark className="mx-auto hidden size-8 group-data-[collapsible=icon]:block" />
        <NewSessionButton />
      </SidebarHeader>

      {/* No nested ScrollArea: SidebarContent already scrolls, and a scroll-area viewport sizes
          itself to its content — which stops long titles truncating. */}
      <SidebarContent className="min-h-0 gap-0">
        <PrimaryNav />
        <SessionRail initial={initial} />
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
  const { viewing, user: viewedUser } = useViewAs();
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

  // While viewing, the footer must resolve to the viewed user's identity — spec §4.4 — not
  // the admin's own `useSession()`, which is what a signed-in admin always is underneath.
  // The view-as grant (ViewAsContextUser) carries no role, so the role line below is hidden
  // rather than guessed while viewing, instead of showing the admin's own role under someone
  // else's name and photo.
  const identity = viewing && viewedUser ? viewedUser : session.user;
  const { name, email, avatarUrl } = identity;
  const role = session.user.role;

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
          {!viewing && (
            <span className="truncate text-[10.5px] text-muted-foreground">
              {ROLE_LABELS[role] ?? role.toLowerCase()}
            </span>
          )}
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
