"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircleIcon } from "lucide-react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeSwitch } from "@/components/shared/theme-switch";
import { UserMenu } from "@/components/auth/user-menu";
import { cn } from "@/lib/utils";

const SECTION_LABELS: [string, string][] = [
  ["/dashboard/tiers", "Choose your tier"],
  ["/dashboard/modules", "Modules"],
  ["/dashboard/gates", "Launch gates"],
  ["/dashboard/chat", "Chat playground"],
];

function sectionLabel(pathname: string) {
  const match = SECTION_LABELS.find(([prefix]) => pathname.startsWith(prefix));
  return match ? match[1] : "Build path";
}

export function Topbar() {
  const pathname = usePathname();

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3 md:px-4">
      <SidebarTrigger />
      <Separator orientation="vertical" className="mr-1 data-vertical:h-4" />
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem className="hidden sm:inline-flex">
            <span className="text-muted-foreground">Playbook</span>
          </BreadcrumbItem>
          <BreadcrumbSeparator className="hidden sm:block" />
          <BreadcrumbItem>
            <BreadcrumbPage className="font-medium">
              {sectionLabel(pathname)}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="ml-auto flex items-center gap-1.5">
        {!pathname.startsWith("/dashboard/chat") && (
          <Link
            href="/dashboard/chat"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "hidden md:inline-flex"
            )}
          >
            <MessageCircleIcon data-icon="inline-start" />
            Ask the playbook
          </Link>
        )}
        <ThemeSwitch />
        <UserMenu />
      </div>
    </header>
  );
}
