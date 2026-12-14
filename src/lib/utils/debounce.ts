/**
 * Trailing-edge debounce with promise coalescing.
 *
 * Rapid calls (`run(a)`, `run(b)`, `run(c)`) collapse into a single
 * invocation with the latest arguments after the quiet period; every
 * pending caller settles with that one result. This is the pipeline the
 * book search service and client hook use to turn keystrokes into at most
 * one upstream query per pause.
 */

/** Raised into pending callers when `cancel()` drops a queued run. */
export class DebouncedCancelledError extends Error {
  constructor(message = "Debounced call was cancelled") {
    super(message);
    this.name = "DebouncedCancelledError";
  }
}

/** Coalesces bursts of calls into one trailing invocation. */
export class DebouncedExecutor<Args extends unknown[], Result> {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pendingArgs: Args | null = null;
  private waiters: {
    resolve: (value: Result) => void;
    reject: (error: unknown) => void;
  }[] = [];

  constructor(
    private readonly fn: (...args: Args) => Promise<Result>,
    private readonly delayMs: number,
  ) {}

  /** Queues a call; resolves with the eventual (latest-args) result. */
  run(...args: Args): Promise<Result> {
    this.pendingArgs = args;
    if (this.timer !== null) {
      clearTimeout(this.timer);
    }

    const promise = new Promise<Result>((resolve, reject) => {
      this.waiters.push({ resolve, reject });
    });

    this.timer = setTimeout(() => {
      void this.flush();
    }, Math.max(0, this.delayMs));

    return promise;
  }

  /** Executes the queued call immediately (if any) and settles waiters. */
  async flush(): Promise<void> {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    const args = this.pendingArgs;
    const waiters = this.waiters;
    this.pendingArgs = null;
    this.waiters = [];

    if (args === null || waiters.length === 0) {
      return;
    }

    try {
      const result = await this.fn(...args);
      for (const waiter of waiters) {
        waiter.resolve(result);
      }
    } catch (error) {
      for (const waiter of waiters) {
        waiter.reject(error);
      }
    }
  }

  /** Drops the queued call, rejecting its waiters as cancelled. */
  cancel(message?: string): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.pendingArgs = null;
    const waiters = this.waiters;
    this.waiters = [];
    const error = new DebouncedCancelledError(message);
    for (const waiter of waiters) {
      waiter.reject(error);
    }
  }

  /** True while a call is queued waiting for the trailing edge. */
  get pending(): boolean {
    return this.timer !== null;
  }
}

/** Convenience wrapper returning a debounced async function. */
export function debounceAsync<Args extends unknown[], Result>(
  fn: (...args: Args) => Promise<Result>,
  delayMs: number,
): { call: (...args: Args) => Promise<Result>; cancel: () => void } {
  const executor = new DebouncedExecutor(fn, delayMs);
  return {
    call: (...args: Args) => executor.run(...args),
    cancel: () => executor.cancel(),
  };
}
