/**
 * The shape of a plan card.
 *
 * All that remains of the canned chat demo. The fake transcripts and the `getSession` lookup
 * went with the playground they fed — sessions are real rows in the database now. These two
 * types survive because `chat-cards.tsx` renders them, and that card is the intended surface
 * for a real generated plan once plan generation lands.
 */

export type PlanAttachment = {
  kind: "plan";
  title: string;
  tier: string;
  timeline: string;
  cost: string;
  buildNow: { module: string; note: string }[];
  notInV1: { item: string; instead: string }[];
  command?: string;
};

export type CompareAttachment = {
  kind: "compare";
  title: string;
  leftLabel: string;
  rightLabel: string;
  rows: { label: string; traditional: string; playbook: string }[];
  verdict?: string;
};

export type ChatAttachment = PlanAttachment | CompareAttachment;
