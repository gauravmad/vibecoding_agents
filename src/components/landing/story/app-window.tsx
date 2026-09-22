import { cn } from "@/lib/utils";

/**
 * A window on the founder's screen: the workspace, a terminal, a coding agent.
 *
 * Deliberately not a macOS frame with three coloured dots — that chrome says "screenshot of an
 * app", and these are meant to read as the app. The title bar carries what that window would
 * really show in its title: the product, the folder, the session.
 */
export function AppWindow({
  title,
  meta,
  icon,
  className,
  bodyClassName,
  children,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-[1.35rem] border border-[oklch(1_0_0/10%)] bg-card",
        "shadow-[0_40px_90px_-30px_oklch(0_0_0/85%),0_0_0_1px_oklch(1_0_0/3%)_inset]",
        className
      )}
    >
      <div className="flex h-11 shrink-0 items-center gap-2.5 border-b border-border bg-[color-mix(in_oklch,var(--card)_70%,var(--background))] px-4">
        {icon}
        <span className="min-w-0 truncate text-[12.5px] font-medium text-foreground/85">{title}</span>
        {meta ? <span className="ml-auto shrink-0 text-[11.5px] text-muted-foreground">{meta}</span> : null}
      </div>
      <div className={cn("relative min-h-0 flex-1", bodyClassName)}>{children}</div>
    </div>
  );
}
