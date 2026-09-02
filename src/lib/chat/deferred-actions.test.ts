import { describe, expect, it, vi } from "vitest";
import { DeferredActions, pendingSessionDeletes } from "@/lib/chat/deferred-actions";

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

describe("pendingSessionDeletes", () => {
  it("is the same instance across every import, not a fresh one per consumer", async () => {
    const reimported = await import("@/lib/chat/deferred-actions");
    expect(reimported.pendingSessionDeletes).toBe(pendingSessionDeletes);
  });

  it("keeps a scheduled delete pending independent of any one consumer's lifecycle", () => {
    vi.useFakeTimers();
    const run = vi.fn();
    // The bug this guards against: a per-hook-instance queue gets flushed when the component
    // that owns it unmounts (e.g. because deleting the session on screen navigates away from
    // it), firing the delete immediately and making the undo toast's button do nothing. This
    // queue has no owning component to unmount, so nothing flushes it early — it only fires on
    // its own timer or an explicit `undo`/`flush` call.
    pendingSessionDeletes.schedule("singleton-test", run);
    vi.advanceTimersByTime(4000);
    expect(run).not.toHaveBeenCalled();
    expect(pendingSessionDeletes.pending()).toContain("singleton-test");

    // Leave the shared queue clean for any other test that touches it.
    pendingSessionDeletes.undo("singleton-test");
    vi.useRealTimers();
  });
});
