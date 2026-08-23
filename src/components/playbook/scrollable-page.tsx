import { ScrollArea } from "@/components/ui/scroll-area";

/**
 * The standard padded, scrolling page body.
 *
 * This used to live in the dashboard layout, which meant EVERY route was wrapped in a
 * ScrollArea whether it wanted one or not. The chat does not: it has its own message scroller
 * pinned between a fixed header and a fixed composer, and nesting that inside another scroll
 * container gives you two scrollbars and a composer that drifts off the screen.
 *
 * So the layout now renders children directly and each page opts in. Ordinary pages wrap
 * themselves in this; full-height pages manage their own overflow.
 */
export function ScrollablePage({ children }: { children: React.ReactNode }) {
  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="@container/main mx-auto w-full max-w-350 p-4 md:p-6">
        {children}
      </div>
    </ScrollArea>
  );
}
