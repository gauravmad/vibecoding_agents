import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { listSessions } from "@/lib/chat/api";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toast";
import { AppSidebar } from "@/components/playbook/app-sidebar";
import { CommandPalette } from "@/components/playbook/command-palette";
import { Topbar } from "@/components/playbook/topbar";
import { WorkspaceTheme } from "@/components/chat/workspace-theme";
import { ViewAsBanner } from "@/components/playbook/view-as-banner";
import { ViewAsProvider } from "@/components/playbook/view-as-provider";
import { readViewAs } from "@/lib/auth/view-as";

/**
 * The playbook shell, for signed-in users only.
 *
 * The proxy already redirects an anonymous request, so this check is belt-and-braces — but a
 * proxy matcher is one edit away from no longer covering a route, and the layout that renders
 * the private shell is the right place for the guarantee to also live.
 *
 * NOTE: children are rendered directly, without a scroll container. Pages opt into one with
 * `<ScrollablePage>`; the chat deliberately does not, because it pins its own scroller between
 * a fixed stage header and a fixed composer.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/?auth=signin&next=/dashboard");
  if (!session.user.profileComplete) redirect("/register/complete");

  const viewAs = await readViewAs();

  // Fetched here so the sidebar's session list is present on first paint on every route.
  // A failure must not take the whole shell down — an empty page is a survivable degradation,
  // an error boundary over the entire dashboard is not.
  // The default limit, deliberately: the page inside this layout asks for the same url, and
  // Next collapses the pair into one backend request. A narrower limit here would be a second
  // round trip for a subset of the same rows.
  const sessions = await listSessions().catch(() => ({
    items: [],
    nextCursor: null,
    total: 0,
  }));

  return (
    <TooltipProvider>
      {/* Applies the workspace palette to <html> for as long as this shell is mounted, so
          portalled popovers inherit it too. Removed on unmount, restoring the landing page. */}
      <WorkspaceTheme />
      {/*
        Wraps CommandPalette too, not just the sidebar — the command palette reads `useViewAs()`
        to hide the admin-only "Users" entry while an admin is viewing someone else's dashboard,
        so it needs the same context the sidebar's nav does.
      */}
      <ViewAsProvider viewing={viewAs !== null} name={viewAs?.user.name ?? null} user={viewAs?.user ?? null}>
        <CommandPalette />
        <Toaster>
          <SidebarProvider className="h-svh overflow-hidden">
            <AppSidebar initial={sessions} />
            {/* bg-app-canvas, not bg-background: cards are `bg-card`, so the content ground has
                to be a shade darker for them to read as raised objects rather than as outlined
                regions of the same paper. The sidebar is darker again — three surfaces, each
                lighter than the one beneath. */}
            <SidebarInset className="min-h-0 overflow-hidden bg-app-canvas">
              {viewAs && <ViewAsBanner name={viewAs.user.name} />}
              <Topbar />
              {children}
            </SidebarInset>
          </SidebarProvider>
        </Toaster>
      </ViewAsProvider>
    </TooltipProvider>
  );
}
