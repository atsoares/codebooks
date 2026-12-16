import { describe, expect, it } from 'vitest';
import { computeFlipDurationMs, enqueueFlipDirection } from './flipQueue';

describe('flipQueue — click-aligned rapid page flipping', () => {
  it('queues exact number of clicks up to the last spread without overflowing bounds', () => {
    let q = enqueueFlipDirection([], 'next', 0, 4);
    q = enqueueFlipDirection(q, 'next', 0, 4);
    q = enqueueFlipDirection(q, 'next', 0, 4);
    // 4th click exceeds totalSpreads (0 -> 1 -> 2 -> 3 is max)
    q = enqueueFlipDirection(q, 'next', 0, 4);

    expect(q).toEqual(['next', 'next', 'next']);
  });

  it('cancels the last queued click when the user clicks the opposite direction', () => {
    let q = enqueueFlipDirection([], 'next', 0, 5);
    q = enqueueFlipDirection(q, 'next', 0, 5);
    q = enqueueFlipDirection(q, 'prev', 0, 5);

    expect(q).toEqual(['next']);
  });

  it('scales flip duration smoothly for rapid clicks and respects reduced motion', () => {
    expect(computeFlipDurationMs(0, false)).toBe(820);
    expect(computeFlipDurationMs(1, false)).toBe(360);
    expect(computeFlipDurationMs(3, false)).toBe(210);
    expect(computeFlipDurationMs(0, true)).toBe(1);
  });
});
