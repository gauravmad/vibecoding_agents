import { describe, expect, it } from "vitest";

import { createSmoothStream } from "@/lib/chat/smooth";

/**
 * The reveal smoother, driven by a fake clock.
 *
 * `requestAnimationFrame` is injected so these run without a browser and without waiting on
 * real frames — the schedule is a queue this test drains by hand.
 */
function harness() {
  const frames: (() => void)[] = [];
  const revealed: string[] = [];

  const stream = createSmoothStream(
    (text) => revealed.push(text),
    (cb) => frames.push(cb) as unknown as number,
    () => frames.pop(),
  );

  /** Run queued frames until the stream stops asking for more (or the cap trips). */
  const drain = (max = 200) => {
    let n = 0;
    while (frames.length > 0 && n++ < max) frames.shift()!();
  };

  return { stream, revealed, frames, drain };
}

describe("createSmoothStream", () => {
  it("reveals text progressively rather than in one jump", () => {
    const { stream, revealed, drain } = harness();
    stream.push("a".repeat(400));
    drain();

    expect(revealed.length).toBeGreaterThan(3);
    expect(revealed.at(-1)).toBe("a".repeat(400));
  });

  it("only ever reveals a prefix of what was received", () => {
    const { stream, revealed, drain } = harness();
    const full = "the founder needs to validate demand first";
    stream.push(full);
    drain();

    for (const step of revealed) {
      expect(full.startsWith(step)).toBe(true);
    }
  });

  it("never goes backwards", () => {
    const { stream, revealed, drain } = harness();
    stream.push("first chunk of the reply ");
    drain(3);
    stream.push("and the second chunk arrives later");
    drain();

    const lengths = revealed.map((r) => r.length);
    expect([...lengths].sort((a, b) => a - b)).toEqual(lengths);
  });

  /**
   * The regression. `finish()` must settle SYNCHRONOUSLY, because the caller renames the turn
   * to its persisted id the moment this returns. A callback arriving after that rename cannot
   * find the turn it was updating and appends the whole reply a second time — which is exactly
   * what happened on screen: the same answer twice, the copy still carrying a caret.
   */
  it("settles synchronously on finish, leaving no frame queued", () => {
    const { stream, revealed, frames } = harness();
    stream.push("partial");

    const before = revealed.length;
    stream.finish("the complete and authoritative reply");

    expect(revealed.length).toBe(before + 1);
    expect(revealed.at(-1)).toBe("the complete and authoritative reply");
    expect(frames).toHaveLength(0);
  });

  it("prefers the authoritative text over the concatenated deltas", () => {
    const { stream, revealed, drain } = harness();
    stream.push("dropped a chunk");
    drain(1);
    stream.finish("the full server-side text");

    expect(revealed.at(-1)).toBe("the full server-side text");
  });

  it("emits nothing further after cancel", () => {
    const { stream, revealed, drain } = harness();
    stream.push("a".repeat(500));
    drain(1);

    const after = revealed.length;
    stream.cancel();
    drain();

    expect(revealed.length).toBe(after);
  });

  it("handles finish with no deltas at all", () => {
    const { stream, revealed, frames } = harness();
    stream.finish("a reply that arrived in one piece");

    expect(revealed).toEqual(["a reply that arrived in one piece"]);
    expect(frames).toHaveLength(0);
  });
});
