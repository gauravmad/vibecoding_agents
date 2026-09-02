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
