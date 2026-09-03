"use client";

import { AgentActivity } from "@/components/agents/agent-activity";

/**
 * The model's reasoning, shown rather than hidden.
 *
 * Collapsed by default once the answer starts: the founder asked a question, not for an essay
 * on how it was answered, and the reasoning earns its place by being available rather than by
 * being in the way. It stays open while it is the only thing happening.
 *
 * Never rendered for a turn with no thinking text at all — Think mode is a request, not a
 * guarantee, and a turn can come back with zero thought events. The caller (`transcript.tsx`)
 * guards on `turn.thinking` before mounting this; there is deliberately no "Thought for 0s"
 * fallback here for the empty case.
 */
export function ThinkingBlock({
  text,
  streaming,
  seconds,
}: {
  text: string;
  streaming: boolean;
  seconds: number;
}) {
  return (
    <AgentActivity
      items={[{ id: "thought", type: "text", content: text }]}
      contentType="text"
      status={streaming ? "working" : "complete"}
      duration={seconds}
      defaultOpen={streaming}
      collapseOnComplete
      activeLabel="Thinking…"
      summary={`Thought for ${Math.max(1, Math.round(seconds))}s`}
      className="mb-2"
    />
  );
}
