/**
 * Production Traffic-Shielding Primitives:
 * 1. ConcurrencySemaphore — caps simultaneous heavy git/GitHub analyses so viral spikes never OOM the container.
 * 2. SingleFlightCoordinator — deduplicates concurrent public repository analyses so 30 simultaneous requests
 *    for the same repo run exactly ONE GitHub fetch + blobless git clone.
 */

export class QueueFullError extends Error {
  constructor(message = 'Server is currently at maximum analysis capacity. Please retry shortly.') {
    super(message);
    this.name = 'QueueFullError';
  }
}

export class ConcurrencySemaphore {
  private active = 0;
  private readonly waiters: Array<() => void> = [];

  constructor(
    private readonly maxConcurrent = 3,
    private readonly maxQueueSize = 12
  ) {}

  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.active >= this.maxConcurrent) {
      if (this.waiters.length >= this.maxQueueSize) {
        throw new QueueFullError();
      }
      await new Promise<void>((resolve) => {
        this.waiters.push(resolve);
      });
    }
    this.active++;
    try {
      return await task();
    } finally {
      this.active--;
      const next = this.waiters.shift();
      if (next) next();
    }
  }

  getStats(): { active: number; queued: number } {
    return { active: this.active, queued: this.waiters.length };
  }
}

export class SingleFlightCoordinator<T> {
  private readonly inFlight = new Map<string, Promise<T>>();

  run(key: string, task: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key);
    if (existing) {
      return existing;
    }
    const promise = task().finally(() => {
      this.inFlight.delete(key);
    });
    this.inFlight.set(key, promise);
    return promise;
  }

  size(): number {
    return this.inFlight.size;
  }
}
