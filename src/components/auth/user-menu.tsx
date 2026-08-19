"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { LogOutIcon, PhoneIcon, UserRoundIcon } from "lucide-react";

import { logoutAction } from "@/lib/auth/actions";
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
import { Skeleton } from "@/components/ui/skeleton";

/** Two initials from a full name, so the fallback avatar reads as a person, not a placeholder. */
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

export function UserMenu() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [isSigningOut, setIsSigningOut] = React.useState(false);

  if (status === "loading") {
    return <Skeleton className="size-8 rounded-full" />;
  }
  if (!session?.user) return null;

  const { name, email, avatarUrl, phone } = session.user;

  async function onSignOut() {
    setIsSigningOut(true);
    // Also revokes the refresh token on the backend — see the signOut event in src/auth.ts.
    await logoutAction();
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Account menu"
      >
        <Avatar className="size-8">
          {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
          <AvatarFallback className="text-[11px] font-semibold">
            {initialsOf(name)}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-60">
        {/*
          The <DropdownMenuGroup> wrapper is required, not cosmetic. DropdownMenuLabel renders
          Base UI's Menu.GroupLabel, which throws "MenuGroupContext is missing" the moment the
          menu opens if it is not inside a group — taking the whole menu down with it.
        */}
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5">
            <span className="truncate font-medium">{name}</span>
            <span className="truncate text-xs font-normal text-muted-foreground">{email}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <div className="px-2 py-1.5 text-xs text-muted-foreground">
          <span className="flex items-center gap-2">
            <UserRoundIcon className="size-3.5 shrink-0" />
            {session.user.role === "USER" ? "Founder" : session.user.role}
          </span>
          {phone ? (
            <span className="mt-1 flex items-center gap-2">
              <PhoneIcon className="size-3.5 shrink-0" />
              {phone}
            </span>
          ) : null}
        </div>

        <DropdownMenuSeparator />

        <DropdownMenuItem onClick={onSignOut} disabled={isSigningOut} variant="destructive">
          <LogOutIcon />
          {isSigningOut ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
