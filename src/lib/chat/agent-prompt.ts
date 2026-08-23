import type { BuildPlan } from "@/lib/chat/api";
import { installCommand } from "@/lib/chat/install-command";

/**
 * The plan, rewritten as a brief for an AI coding agent.
 *
 * It carries BOTH the scaffold command and the plan itself, and that combination is deliberate
 * rather than lazy. The two halves solve different problems and neither covers the other:
 *
 *   - The command exists because setting up Next.js, Supabase, auth and deploy config from
 *     scratch costs an agent a long, expensive, non-deterministic session — and produces a
 *     different tree every time. `mesa-ai-cto init` copies the same reviewed project in about a
 *     second.
 *   - The plan is inline as a FALLBACK. With an install token the CLI fetches the plan and
 *     writes plan.md, and that file is the source of truth; the prompt says so. Without a token
 *     - a mint that failed, an older pasted command - plan.md never appears, and an agent
 *     pointed at a file that is not there improvises from the product name. Improvising means
 *     rebuilding the features this conversation cut, which is the one outcome worth spending a
 *     duplicated brief to avoid.
 *
 * So the prompt states which copy is authoritative rather than assuming: with a token it tells
 * the agent to prefer plan.md, without one it says there is no plan.md to look for.
 *
 * The important half is not the feature list — an agent will happily invent one of those. It is
 * the NOT-list: everything the founder was talked out of, stated as a decision.
 *
 * Plain text, not markdown or JSON. It gets pasted into a chat box, and fences would either
 * render or be read as content depending on the tool.
 */

/** One "- Feature — why" line per item, or nothing at all if the bucket is empty. */
function features(items: { feature: string; why: string }[] | undefined): string[] {
  if (!items || items.length === 0) return [];
  return items.map((f) => (f.why ? `- ${f.feature} — ${f.why}` : `- ${f.feature}`));
}

/** Drops empty sections rather than emitting a heading with nothing under it. */
function section(heading: string, lines: string[]): string[] {
  return lines.length > 0 ? [heading, ...lines, ""] : [];
}

export function agentPrompt(
  plan: BuildPlan,
  sessionId: string,
  token?: string | null,
): string {
  const out: string[] = [];

  out.push(
    "Build the first version of this product. I am not a developer, so explain anything you need from me in plain language.",
    "",
    "Start by running this in an empty folder. It scaffolds the entire stack, so do not set the project up yourself:",
    "",
    installCommand(plan, sessionId, token),
    "",
    "That gives you a working project with the framework, database wiring, auth and deploy config already in place, plus an INITIALIZE.md explaining how it fits together. Read that first.",
    "",
    /*
     * With a token the CLI writes plan.md, so the brief below is a duplicate the agent should
     * prefer the file over. Without one it is the only copy. Saying which is which stops the
     * agent hunting for a file that may not exist.
     */
    token
      ? "That also writes plan.md into the project from my session. Read it - it is the source of truth, and the brief below is the same thing in case the file is missing."
      : "Then build only what this brief asks for. The scaffold does not include the plan, so this is the plan - there is no plan.md to look for.",
    "",
  );

  const what = [
    plan.title ? `Product: ${plan.title}` : null,
    plan.businessSummary ? `Business: ${plan.businessSummary}` : null,
    plan.coreOutcome ? `The one thing it must do: ${plan.coreOutcome}` : null,
    plan.formFactor ? `Form factor: ${plan.formFactor}` : null,
  ].filter((l): l is string => l !== null);
  out.push(...section("WHAT THIS IS", what));

  const stack = [
    plan.stack ? `Stack: ${plan.stack} (already scaffolded by the command above)` : null,
    plan.tier != null ? `Tier: ${plan.tier}` : null,
    plan.stackReason ? `Why: ${plan.stackReason}` : null,
    plan.buildEstimateDays != null
      ? `Budget: about ${plan.buildEstimateDays} day${plan.buildEstimateDays === 1 ? "" : "s"} of work. If something will not fit, say so rather than cutting quality.`
      : null,
  ].filter((l): l is string => l !== null);
  out.push(...section("STACK", stack));

  out.push(...section("BUILD THIS — AND ONLY THIS", features(plan.p0)));

  /*
   * P1 and P2 under one "do not build" heading rather than as a roadmap. Labelling them "later"
   * invites an agent to helpfully get a head start, which is the failure this plan exists to
   * prevent.
   */
  const notNow = [...features(plan.p1), ...features(plan.p2)];
  out.push(
    ...section(
      "DO NOT BUILD THESE YET — they were deliberately cut, and adding them back is a mistake, not a bonus:",
      notNow,
    ),
  );

  if (plan.firstMilestone) {
    out.push("FIRST MILESTONE", plan.firstMilestone, "");
  }

  out.push(
    "HOW TO WORK",
    "- Show me a short plan in plain English before you write code, and wait for me to agree.",
    "- Build one thing at a time, end to end, and make it work before starting the next.",
    "- If something in the BUILD list looks like it is missing a dependency, ask me — do not add features to compensate.",
    "- I am not a developer. Explain anything you need from me in plain language.",
  );

  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
