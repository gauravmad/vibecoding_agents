"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { routes } from "@/lib/routes";
import { istShortDay } from "@/lib/time";
import type { PlanRevisionView } from "@/lib/chat/api";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const PILL = "font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase";

function label(revision: Pick<PlanRevisionView, "version" | "reason">): string {
  return revision.reason ? `v${revision.version} · ${revision.reason}` : `v${revision.version}`;
}

/**
 * Which version of the plan is on the page, and the way to any other.
 *
 * The URL is the state: choosing a version navigates, so a past version can be linked to, and
 * Back returns to the one before. The current version is the bare document URL, never
 * `?version=n` — the backend renders an explicitly numbered version without its review, and the
 * current plan should always carry it.
 *
 * Mounted with `key={version}` by the toolbar, so the optimistic selection below starts again
 * from the server's answer after every navigation instead of being synced from props.
 */
export function VersionPicker({
  sessionId,
  revisions,
  version,
  currentVersion,
}: {
  sessionId: string;
  /** Newest first, as the API returns them. */
  revisions: PlanRevisionView[];
  /** The version on the page. */
  version: number;
  /** The session's current plan version. */
  currentVersion: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [selected, setSelected] = React.useState(version);

  const older = version !== currentVersion;
  const byVersion = new Map(revisions.map((revision) => [revision.version, revision]));

  const hrefFor = (next: number) =>
    next === currentVersion
      ? routes.planDocument(sessionId)
      : `${routes.planDocument(sessionId)}?version=${next}`;

  const current = older ? (
    <Link
      href={routes.planDocument(sessionId)}
      className="rounded-sm text-[12.5px] font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      View current · v{currentVersion}
    </Link>
  ) : null;

  // History can be missing — a plan older than versioning, or the list call failing on its own.
  // The version is still worth stating; there is just nothing to pick from.
  if (revisions.length === 0) {
    return (
      <>
        <span className={PILL}>Version {version}</span>
        {current}
      </>
    );
  }

  return (
    <>
      <Select<number>
        value={selected}
        onValueChange={(next) => {
          if (next === null || next === selected) return;
          setSelected(next);
          startTransition(() => router.push(hrefFor(next)));
        }}
      >
        <SelectTrigger
          aria-busy={pending || undefined}
          className="nexus-btn-glass max-w-64 rounded-full border-border/70 py-1.5 pr-2.5 pl-3 text-[12.5px] font-medium text-foreground/80 hover:text-foreground data-[size=default]:h-auto"
        >
          <span className="sr-only">Plan version: </span>
          <SelectValue className="min-w-0">
            {(value: number) => (
              <span className="block min-w-0 truncate">
                {label(byVersion.get(value) ?? { version: value, reason: "" })}
              </span>
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent
          align="end"
          alignItemWithTrigger={false}
          className="w-auto max-w-[min(22rem,calc(100vw-2rem))] min-w-(--anchor-width)"
        >
          {revisions.map((revision) => (
            <SelectItem key={revision.version} value={revision.version} className="py-1.5">
              <span className="flex min-w-0 flex-col gap-0.5 whitespace-normal">
                <span className="text-[13px] leading-snug">{label(revision)}</span>
                <span className={PILL}>
                  {istShortDay(revision.createdAt)}
                  {revision.version === currentVersion ? " · current" : ""}
                </span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {current}
    </>
  );
}
