"use client";

import { AgentActivity } from "@/components/agents/agent-activity";
import type { AgentActivityItem } from "@/components/agents/agent-activity";
import type { ActiveResearch } from "@/lib/chat/turns";
import type { ResearchSummary } from "@/lib/chat/api";

/**
 * What the research actually did.
 *
 * One row per planned query, each carrying the reason it was worth running — which is the part
 * that turns a progress bar into an argument. Renders live from the run's events (`ActiveResearch`,
 * still tracking per-query `pending` status) and, after a reload, from the summary stored on the
 * message (`ResearchSummary`, where every query already settled to `done` or `failed`).
 *
 * Rendered as `step` items rather than `search` items. `AgentActivitySearch` has no per-item
 * status — every row looks identical whether its query has run or not — so it cannot "tick off"
 * a query as it completes. `AgentActivityStep` can: a pending query shows the neutral circle,
 * a settled one (done or failed) shows the check. The reason and the source count both fit in
 * `label`/`meta`, which are free-form `ReactNode`.
 *
 * There is no per-query source LIST to show, only a count — `sourceCount` is all either type
 * carries at the query level, so `moreCount`/`results` on a `search` item would have nothing to
 * point at beyond what `meta` already says here.
 */
export function ResearchCard({ research }: { research: ActiveResearch | ResearchSummary }) {
  const done = "done" in research ? research.done : true;

  const items: AgentActivityItem[] = research.queries.map((query, i) => ({
    id: `q-${i}`,
    type: "step",
    status: query.status === "pending" ? "pending" : "complete",
    label: (
      <span className="flex min-w-0 flex-col gap-0.5 py-0.5">
        <span className="truncate text-foreground/90">{query.q}</span>
        <span className="truncate text-[11px] text-muted-foreground/60">{query.why}</span>
      </span>
    ),
    meta:
      query.status === "failed"
        ? "No results"
        : query.sourceCount > 0
          ? `${query.sourceCount} source${query.sourceCount === 1 ? "" : "s"}`
          : undefined,
  }));

  const found = research.queries.reduce((total, q) => total + q.sourceCount, 0);

  return (
    <AgentActivity
      items={items}
      contentType="step"
      status={done ? "complete" : "working"}
      defaultOpen={!done}
      collapseOnComplete
      activeLabel={research.goal ? `Researching: ${research.goal}` : "Researching…"}
      summary={`Researched ${research.queries.length} question${research.queries.length === 1 ? "" : "s"} · ${found} source${found === 1 ? "" : "s"}`}
      className="mb-2"
    />
  );
}
