import type { BuildPlan, ChatSession, Modes, PlannedQuery, ResearchSummary, Source } from "@/lib/chat/api";

/**
 * Reading the reply stream.
 *
 * A hand-rolled reader rather than the browser's `EventSource`, for one decisive reason:
 * `EventSource` can only issue GET requests, and sending a message is a POST with a body. The
 * wire format is still SSE, so this parses it: frames separated by a blank line, each carrying
 * one `data:` line of JSON.
 */

export type ChatEvent =
  | { type: "user-message"; message: { id: string; content: string; createdAt: string } }
  | { type: "delta"; text: string }
  /** The model's own reasoning, streamed ahead of the answer. Only present under `think`. */
  | { type: "thought"; text: string }
  /** Grounded sources for the reply in progress. Only present under `search`/`research`. */
  | { type: "sources"; sources: Source[]; queries: string[] }
  | {
      type: "message-complete";
      id: string;
      content: string;
      thinking: string | null;
      sources: Source[] | null;
      research: ResearchSummary | null;
      modes: Modes;
    }
  | { type: "plan"; plan: BuildPlan }
  /** Enough has been established to write a plan. An offer — the founder still has to ask. */
  | { type: "plan-offer" }
  /** The conversation changed the plan, and a new revision was written. */
  | { type: "plan-updated"; plan: BuildPlan; version: number; reason: string }
  | { type: "session"; session: ChatSession }
  /** A research run has been planned; every query starts pending. */
  | { type: "research-plan"; runId: string; goal: string; queries: PlannedQuery[] }
  /** One planned query has settled, by index into the plan's `queries`. */
  | { type: "research-step"; runId: string; index: number; status: "done" | "failed"; sourceCount: number }
  /** The run is complete; these are every source it gathered. */
  | { type: "research-done"; runId: string; sources: Source[] }
  | { type: "error"; message: string };

/**
 * Yield each event as it arrives.
 *
 * The buffering matters: a network chunk boundary lands wherever TCP decides, routinely in the
 * middle of a frame — and, since the payload is JSON, routinely mid-token. Parsing per chunk
 * would throw on perfectly valid data. So chunks accumulate and only whole frames (terminated
 * by a blank line) are parsed; the trailing partial frame stays in the buffer for the next one.
 */
export async function* readSseStream(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<ChatEvent, void, unknown> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      // `stream: true` keeps a multi-byte character split across chunks intact.
      buffer += decoder.decode(value, { stream: true });

      const frames = buffer.split("\n\n");
      // The last element is either an empty string (clean boundary) or a partial frame.
      buffer = frames.pop() ?? "";

      for (const frame of frames) {
        const event = parseFrame(frame);
        if (event) yield event;
      }
    }
  } finally {
    // Releasing matters on the abort path: an unreleased reader keeps the underlying
    // connection alive after the component has already moved on.
    reader.releaseLock();
  }
}

function parseFrame(frame: string): ChatEvent | null {
  const line = frame.split("\n").find((l) => l.startsWith("data: "));
  if (!line) return null;

  const payload = line.slice(6);
  if (payload.length === 0 || payload === "{}") return null;

  try {
    return JSON.parse(payload) as ChatEvent;
  } catch {
    // A malformed frame is not worth tearing the stream down for — the next one is usually
    // fine, and the alternative is losing a whole reply to one bad chunk.
    return null;
  }
}
