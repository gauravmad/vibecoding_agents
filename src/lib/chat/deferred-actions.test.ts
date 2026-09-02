import { describe, expect, it, vi } from "vitest";
import { DeferredActions } from "@/lib/chat/deferred-actions";

describe("DeferredActions", () => {
  it("runs the action after the delay", () => {
    vi.useFakeTimers();
    const run = vi.fn();
    const d = new DeferredActions({ delayMs: 5000 });
    d.schedule("a", run);
    vi.advanceTimersByTime(4999);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(1);
    expect(d.pending()).toEqual([]);
    vi.useRealTimers();
  });

  it("undo cancels the action", () => {
    vi.useFakeTimers();
    const run = vi.fn();
    const d = new DeferredActions({ delayMs: 5000 });
    d.schedule("a", run);
    expect(d.undo("a")).toBe(true);
    expect(d.undo("a")).toBe(false);
    vi.advanceTimersByTime(6000);
    expect(run).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("rescheduling the same id replaces the earlier action", () => {
    vi.useFakeTimers();
    const first = vi.fn();
    const second = vi.fn();
    const d = new DeferredActions({ delayMs: 1000 });
    d.schedule("a", first);
    d.schedule("a", second);
    vi.advanceTimersByTime(1000);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("flush runs everything pending at once", async () => {
    vi.useFakeTimers();
    const a = vi.fn();
    const b = vi.fn(async () => {});
    const d = new DeferredActions({ delayMs: 5000 });
    d.schedule("a", a);
    d.schedule("b", b);
    await d.flush();
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
    expect(d.pending()).toEqual([]);
    vi.advanceTimersByTime(6000);
    expect(a).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
