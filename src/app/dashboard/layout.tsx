import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppSidebar } from "@/components/playbook/app-sidebar";
import { Topbar } from "@/components/playbook/topbar";

/**
 * The playbook shell, for signed-in users only.
 *
 * The proxy already redirects an anonymous request, so this check is belt-and-braces — but a
 * proxy matcher is one edit away from no longer covering a route, and the layout that renders
 * the private shell is the right place for the guarantee to also live.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/?auth=signin&next=/dashboard");
  if (!session.user.profileComplete) redirect("/register/complete");

  return (
    <TooltipProvider>
      <SidebarProvider className="h-svh overflow-hidden">
        <AppSidebar />
        <SidebarInset className="min-h-0 overflow-hidden">
          <Topbar />
          <ScrollArea className="min-h-0 flex-1">
            <div className="@container/main mx-auto w-full max-w-350 p-4 md:p-6">
              {children}
            </div>
          </ScrollArea>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
