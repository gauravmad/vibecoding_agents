import type { BuildPlan } from "@/lib/chat/api";

/**
 * Coerce a plan from the API into the shape `BuildPlan` claims.
 *
 * The backend extraction once stored a plan with every value as a string — `p0` a sentence,
 * `techNeededNow` "true", `tier` "stackReason" — and the plan page crashed on `p0.map`: a
 * string has a `.length`, so the guard in front of it passed. The backend now normalises too
 * (chat.plan.normalise.ts, which this mirrors), but the page must not depend on that: a stale
 * backend, an old revision or a future prompt slip should cost a field, not the whole page.
 *
 * Unknown keys pass through; known ones that cannot be coerced are dropped.
 */

type Feature = { feature: string; why: string };

const STRING_FIELDS = [
  "title",
  "businessType",
  "businessSummary",
  "coreOutcome",
  "currentStage",
  "techNeededNowReason",
  "formFactor",
  "stack",
  "stackReason",
  "firstMilestone",
] as const;
const NUMBER_FIELDS = ["buildEstimateDays", "tier"] as const;
const STRING_LIST_FIELDS = ["whatToSortFirst", "modules"] as const;
const FEATURE_FIELDS = ["p0", "p1", "p2"] as const;

export function normalisePlan(value: unknown): BuildPlan | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const plan: Record<string, unknown> = { ...(value as Record<string, unknown>) };

  for (const key of STRING_FIELDS) assign(plan, key, toText(plan[key]));
  for (const key of NUMBER_FIELDS) assign(plan, key, toNumber(plan[key]));
  for (const key of STRING_LIST_FIELDS) assign(plan, key, toStringList(plan[key]));
  for (const key of FEATURE_FIELDS) assign(plan, key, toFeatures(plan[key]));
  assign(plan, "techNeededNow", toBoolean(plan.techNeededNow));

  return plan as BuildPlan;
}

/** Undefined removes the key — `BuildPlan` fields are optional, not nullable. */
function assign(plan: Record<string, unknown>, key: string, value: unknown): void {
  if (!(key in plan)) return;
  if (value === undefined) delete plan[key];
  else plan[key] = value;
}

function toText(value: unknown): string | undefined {
  if (typeof value === "string") return value.trim().length > 0 ? value.trim() : undefined;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return undefined;
}

function toNumber(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "string" && /^\s*-?\d+(\.\d+)?\s*$/.test(value)) return Number(value);
  return undefined;
}

function toBoolean(value: unknown): boolean | undefined {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    if (v === "true" || v === "yes") return true;
    if (v === "false" || v === "no") return false;
  }
  return undefined;
}

/** A bare string becomes its lines, or its semicolon-separated parts — never split on commas. */
function toStringList(value: unknown): string[] | undefined {
  if (Array.isArray(value)) {
    return value.map(toText).filter((item): item is string => item !== undefined);
  }
  if (typeof value === "string") return splitItems(value);
  return undefined;
}

function toFeatures(value: unknown): Feature[] | undefined {
  const items = Array.isArray(value) ? value : typeof value === "string" ? splitItems(value) : null;
  if (!items) return undefined;
  return items.map(toFeature).filter((item): item is Feature => item !== null);
}

function toFeature(item: unknown): Feature | null {
  if (typeof item === "string") return item.trim().length > 0 ? { feature: item.trim(), why: "" } : null;
  if (!item || typeof item !== "object") return null;
  const { feature, why } = item as { feature?: unknown; why?: unknown };
  const name = toText(feature);
  return name ? { feature: name, why: toText(why) ?? "" } : null;
}

function splitItems(text: string): string[] {
  const separator = text.includes("\n") ? /\n+/ : text.includes(";") ? /;/ : null;
  const parts = separator ? text.split(separator) : [text];
  return parts
    .map((part) => part.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter((part) => part.length > 0);
}
