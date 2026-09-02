"use client";

import * as React from "react";
import Link from "next/link";
import { CheckIcon, CopyIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { copyText } from "@/lib/clipboard";
import { useIsMobile } from "@/hooks/use-mobile";
import { routes } from "@/lib/routes";
import type { ProjectDetail } from "@/lib/chat/api";
import { installCommand } from "@/lib/chat/install-command";
import { projectClient } from "@/lib/chat/session-client";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";

type Minted = { token: string; expiresAt: string };

/**
 * The way back in when the original machine is gone.
 *
 * Modelled on `InstallFab`'s sheet — same `theme-nexus` + bottom-on-phone/right-on-desktop
 * split, same lazy-mint-on-open with a cancelled guard — but with one exit, not two: a founder
 * reinstalling already knows what they are doing, so this skips the agent-vs-CLI tabs and goes
 * straight to the command.
 */
export function ReinstallSheet({ project }: { project: ProjectDetail }) {
  const isMobile = useIsMobile();
  const [open, setOpen] = React.useState(false);
  const [minted, setMinted] = React.useState<Minted | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  // Bumped by Retry to re-run the mint effect after a failure, since `minted` staying null is
  // not by itself a signal to try again — it is also the state while the first mint is in flight.
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    if (!open || minted !== null) return;

    let cancelled = false;
    setError(null);
    void (async () => {
      const result = await projectClient.installToken(project.id);
      // A sheet closed mid-flight should not set state on a component the founder has already
      // moved past.
      if (cancelled) return;
      if (result.ok) setMinted(result.data);
      else setError(result.message);
    })();

    return () => {
      cancelled = true;
    };
  }, [open, project.id, minted, attempt]);

  // Closing drops the token: reopening later mints a fresh one rather than risk showing a
  // command built around a token that has since expired or been superseded.
  React.useEffect(() => {
    if (!open) {
      setMinted(null);
      setError(null);
    }
  }, [open]);

  const command = installCommand(project.plan, project.session.id, minted?.token ?? null, {
    name: project.name,
  });

  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<number | null>(null);
  React.useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    await copyText(command);
    setCopied(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className="nexus-btn-3d rounded-full px-5 py-2.5 text-[13.5px] font-semibold text-white">
        Install again
      </SheetTrigger>

      {/* Same side logic and theme re-application as InstallFab — see its comment for why. */}
      <SheetContent
        side={isMobile ? "bottom" : "right"}
        className={cn(
          "theme-nexus flex flex-col gap-0 p-0",
          "data-[side=bottom]:max-h-[88svh] data-[side=right]:sm:max-w-xl",
        )}
      >
        <SheetHeader className="shrink-0 border-b border-border">
          <SheetTitle className="font-heading tracking-tight">Install again</SheetTitle>
          <SheetDescription>
            A new laptop, a lost folder, a second developer. This mints a fresh key.
          </SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-5">
          <section>
            <p className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
              Before you start
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
              Node 20+, git, and an editor. The{" "}
              <Link
                href={routes.docsInstall}
                className="text-primary underline-offset-4 hover:underline"
              >
                installation guide
              </Link>{" "}
              covers all three.
            </p>
          </section>

          <section>
            <p className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
              Run this
            </p>

            {error ? (
              <div className="mt-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-3">
                <p className="text-[12.5px] text-destructive">{error}</p>
                <button
                  type="button"
                  onClick={() => setAttempt((n) => n + 1)}
                  className="nexus-btn-glass mt-2.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium"
                >
                  Retry
                </button>
              </div>
            ) : minted === null ? (
              <div className="mt-2 rounded-xl border border-border bg-background p-3.5">
                <Skeleton className="h-4 w-full" />
              </div>
            ) : (
              <>
                <div className="mt-2 rounded-xl border border-border bg-background p-3.5">
                  <code className="block font-mono text-[12.5px] leading-relaxed break-all">
                    <span className="mr-2 text-primary">$</span>
                    {command}
                  </code>
                </div>

                <button
                  type="button"
                  onClick={() => void copy()}
                  className="nexus-btn-3d mt-3 inline-flex h-10 items-center justify-center gap-2 rounded-full px-5 text-[13px] font-semibold text-white"
                >
                  {copied ? (
                    <CheckIcon className="size-3.5" strokeWidth={3} />
                  ) : (
                    <CopyIcon className="size-3.5" />
                  )}
                  {copied ? "Copied" : "Copy command"}
                </button>

                <p className="mt-2 text-[11.5px] text-muted-foreground">
                  {expiryLine(minted.expiresAt)}
                </p>
              </>
            )}
          </section>

          <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-foreground/85">
            The machine that installed this before will stop reporting progress; this command
            issues a fresh key.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** "Expires in 24 hours" — computed from the token's own `expiresAt` rather than hardcoded. */
function expiryLine(expiresAt: string): string {
  const hours = Math.max(1, Math.round((new Date(expiresAt).getTime() - Date.now()) / 3_600_000));
  return `Expires in ${hours} hour${hours === 1 ? "" : "s"}.`;
}
