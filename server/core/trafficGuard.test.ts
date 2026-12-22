import { describe, expect, it } from 'vitest';
import { ConcurrencySemaphore, QueueFullError, SingleFlightCoordinator } from './trafficGuard';

describe('Production Traffic-Shielding Primitives', () => {
  it('deduplicates concurrent in-flight requests for the same public repository key', async () => {
    const sf = new SingleFlightCoordinator<string>();
    let executions = 0;

    const task = async () => {
      executions++;
      await new Promise((r) => setTimeout(r, 25));
      return 'book-result';
    };

    const [a, b, c] = await Promise.all([
      sf.run('facebook/react', task),
      sf.run('facebook/react', task),
      sf.run('facebook/react', task),
    ]);

    expect(a).toBe('book-result');
    expect(b).toBe('book-result');
    expect(c).toBe('book-result');
    expect(executions).toBe(1);
    expect(sf.size()).toBe(0);
  });

  it('caps concurrent executions and rejects cleanly when the queue is full', async () => {
    const sem = new ConcurrencySemaphore(1, 1);
    let peakActive = 0;
    let current = 0;

    const slowTask = () =>
      sem.run(async () => {
        current++;
        peakActive = Math.max(peakActive, current);
        await new Promise((r) => setTimeout(r, 25));
        current--;
        return 'ok';
      });

    const p1 = slowTask();
    const p2 = slowTask();
    await expect(slowTask()).rejects.toBeInstanceOf(QueueFullError);

    expect(await Promise.all([p1, p2])).toEqual(['ok', 'ok']);
    expect(peakActive).toBe(1);
  });
});
