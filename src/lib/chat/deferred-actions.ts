/**
 * Actions that happen after a grace period unless undone.
 *
 * The undo toast promises "delete in 5 seconds unless you say otherwise", and the only way to
 * keep that promise honestly is to not send the request until the 5 seconds are up. This holds
 * the timers; the UI holds the toast. `flush` exists for the moment the founder leaves the page:
 * a pending delete they did not undo must still happen.
 */
type Run = () => void | Promise<void>;

export class DeferredActions {
  private readonly delayMs: number;
  private readonly timers = new Map<string, { handle: ReturnType<typeof setTimeout>; run: Run }>();

  constructor(options: { delayMs?: number } = {}) {
    this.delayMs = options.delayMs ?? 5000;
  }

  schedule(id: string, run: Run): void {
    this.cancel(id);
    const handle = setTimeout(() => {
      this.timers.delete(id);
      void run();
    }, this.delayMs);
    this.timers.set(id, { handle, run });
  }

  /** True if there was something to undo. */
  undo(id: string): boolean {
    return this.cancel(id);
  }

  has(id: string): boolean {
    return this.timers.has(id);
  }

  pending(): string[] {
    return [...this.timers.keys()];
  }

  async flush(): Promise<void> {
    const entries = [...this.timers.entries()];
    this.timers.clear();
    for (const [, { handle }] of entries) clearTimeout(handle);
    await Promise.all(entries.map(([, { run }]) => run()));
  }

  private cancel(id: string): boolean {
    const entry = this.timers.get(id);
    if (!entry) return false;
    clearTimeout(entry.handle);
    this.timers.delete(id);
    return true;
  }
}

/**
 * The one deferred-delete queue for this tab.
 *
 * A `useSessionActions()` instance lives inside whichever component rendered it — and deleting
 * the session currently on screen navigates away, unmounting that component. If the timer lived
 * on the hook instance, that unmount would flush the delete immediately: the undo toast would
 * still be sitting there, but the DELETE would already be in flight and Undo would do nothing.
 * A module-level singleton outlives every component that schedules against it, so navigating
 * away mid-countdown no longer defeats Undo.
 */
export const pendingSessionDeletes = new DeferredActions({ delayMs: 5000 });

// Registered once, at module scope, rather than once per hook instance — otherwise every
// surface that calls useSessionActions() would add its own listener flushing the same shared
// queue. Guarded because this module can be imported outside a browser (tests, SSR), where
// `window` does not exist.
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    void pendingSessionDeletes.flush();
  });
}
