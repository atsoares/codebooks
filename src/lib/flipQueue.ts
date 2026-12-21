export type FlipDirection = 'next' | 'prev';

/**
 * Enqueues a flip direction while respecting book boundaries and canceling
 * opposite-direction queued clicks cleanly.
 */
export function enqueueFlipDirection(
  queue: FlipDirection[],
  direction: FlipDirection,
  currentSpread: number,
  totalSpreads: number
): FlipDirection[] {
  if (totalSpreads <= 1) return [];

  // If the last queued click is the opposite direction, cancel it instead of zig-zagging
  if (queue.length > 0 && queue[queue.length - 1] !== direction) {
    return queue.slice(0, -1);
  }

  const netQueued = queue.reduce((acc, dir) => acc + (dir === 'next' ? 1 : -1), 0);
  const projectedSpread = currentSpread + netQueued;

  if (direction === 'next' && projectedSpread >= totalSpreads - 1) {
    return queue;
  }
  if (direction === 'prev' && projectedSpread <= 0) {
    return queue;
  }

  return [...queue, direction];
}

/**
 * Computes natural page-flip duration based on how many flips are queued:
 * - Single click: lush 820ms turn
 * - 2 queued clicks: brisk 360ms turn
 * - 3+ queued clicks: rapid rhythmic 210ms thumbing through pages
 */
export function computeFlipDurationMs(
  queuedCountAfterPop: number,
  reducedMotion: boolean
): number {
  if (reducedMotion) return 1;
  if (queuedCountAfterPop >= 2) return 210;
  if (queuedCountAfterPop === 1) return 360;
  return 820;
}

/**
 * Builds a sequential page-by-page flip queue from the current spread to a target spread,
 * so jumping to a distant chapter (e.g., the last chapter) physically thumbs through
 * every intermediate leaf like a real book instead of teleporting.
 */
export function buildFlipSequenceToSpread(
  currentSpread: number,
  targetSpread: number,
  totalSpreads: number
): FlipDirection[] {
  if (totalSpreads <= 1) return [];
  const clampedCurrent = Math.max(0, Math.min(totalSpreads - 1, currentSpread));
  const clampedTarget = Math.max(0, Math.min(totalSpreads - 1, targetSpread));
  const delta = clampedTarget - clampedCurrent;
  if (delta === 0) return [];
  const dir: FlipDirection = delta > 0 ? 'next' : 'prev';
  return Array.from({ length: Math.abs(delta) }, () => dir);
}
