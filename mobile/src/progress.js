// How much of an upload has been sent, from 0 to 1. No React here, so it can be tested alone.

const SMALL = 64 * 1024;

/**
 * React Native 0.88 counts every byte of an upload twice (ProgressRequestBody), so without
 * this an upload looks finished when half of it is sent. Check this when React Native is updated.
 * It can also leave out the last report, so a small upload counts as sent at its first one.
 */
export function uploadedPart({ loaded, total }, countedTwice) {
  if (total < SMALL) return 1;
  return Math.min(1, loaded / total / (countedTwice ? 2 : 1));
}
