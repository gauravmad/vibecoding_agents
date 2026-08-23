import { ScrollArea } from "@/components/ui/scroll-area";
import { DocsNav } from "@/components/playbook/docs-nav";

/**
 * The documentation shell: a rail of modules beside the page.
 *
 * The rail is its own scroll container rather than part of the page, so moving between
 * modules does not throw away where the reader was in the list — the thing that makes a
 * long index usable is that it stays still.
 *
 * Hidden below `lg`. On a narrow screen the rail would take most of the width to show
 * navigation for a page the reader is already on; the index at /dashboard/docs is the
 * route back.
 */
export default function DocsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-0 flex-1">
      <aside className="hidden w-60 shrink-0 border-r lg:block">
        <ScrollArea className="h-full">
          <div className="px-4 py-6">
            <DocsNav />
          </div>
        </ScrollArea>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
