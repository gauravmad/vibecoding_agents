import Link from "next/link";
import { LayersIcon } from "lucide-react";

import { relativeAgo } from "@/lib/time";
import { routes } from "@/lib/routes";
import type { ProjectDetail as ProjectDetailData } from "@/lib/chat/api";
import { ProjectProgress } from "@/components/playbook/project-progress";
import { ProjectGates } from "@/components/playbook/project-gates";
import { PlanCollapsible } from "@/components/playbook/plan-collapsible";
import { ReinstallSheet } from "@/components/playbook/reinstall-sheet";

/**
 * One installed project: how it started, how far it has got, and the one action a founder
 * comes back here for — reinstalling on a machine that is not the one that scaffolded it.
 *
 * A server component. Everything interactive — the plan collapsible, the reinstall sheet — is
 * an island imported directly; there is no local state up here to justify making the whole page
 * a client component.
 */
export function ProjectDetail({ project }: { project: ProjectDetailData }) {
  const { session } = project;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <header>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">{project.name}</h1>
          <div className="flex shrink-0 flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-[color-mix(in_oklab,var(--nexus-accent)_12%,transparent)] px-2.5 py-0.5 font-mono text-[9.5px] tracking-[0.12em] text-primary uppercase">
              <LayersIcon className="size-2.5" />
              Tier {project.tier}
            </span>
            <span className="rounded-full border border-border px-2.5 py-0.5 font-mono text-[9.5px] tracking-[0.12em] text-muted-foreground uppercase">
              {project.stack}
            </span>
          </div>
        </div>

        <p className="mt-1.5 text-[13px] text-muted-foreground">
          from &ldquo;
          <Link
            href={routes.planSession(session.id)}
            className="text-primary underline-offset-4 hover:underline"
          >
            {session.title}
          </Link>
          &rdquo; · created {relativeAgo(project.createdAt)} ·{" "}
          {project.lastSeenAt ? `last seen ${relativeAgo(project.lastSeenAt)}` : "not yet installed"}
        </p>

        <p className="mt-1 font-mono text-[11px] text-muted-foreground">
          key {project.reportKeyPrefix}…
        </p>
      </header>

      <div className="vc-card rounded-2xl border border-border/70 bg-card/70 p-5">
        <p className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
          Journey
        </p>
        <ProjectProgress steps={project.journey} showTimes />
      </div>

      {project.gates.length > 0 && (
        <div className="vc-card rounded-2xl border border-border/70 bg-card/70 p-5">
          <p className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
            Gates
          </p>
          <div className="mt-2">
            <ProjectGates gates={project.gates} />
          </div>
        </div>
      )}

      <div className="vc-card rounded-2xl border border-border/70 bg-card/70 p-5">
        <p className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
          Plan
        </p>
        {project.plan ? (
          <div className="mt-3">
            <PlanCollapsible
              plan={project.plan}
              sessionId={session.id}
              planVersion={session.planVersion}
            />
          </div>
        ) : (
          <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
            This project was installed before its plan was written.{" "}
            <Link
              href={routes.planSession(session.id)}
              className="text-primary underline-offset-4 hover:underline"
            >
              Go to the session
            </Link>
          </p>
        )}
      </div>

      <div className="vc-card rounded-2xl border border-border/70 bg-card/70 p-5">
        <p className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
          Install
        </p>
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
          A new laptop, a lost folder, a second developer. Reinstalling mints a fresh key and
          gives you the command to run.
        </p>
        <div className="mt-3">
          <ReinstallSheet project={project} />
        </div>
      </div>
    </div>
  );
}
