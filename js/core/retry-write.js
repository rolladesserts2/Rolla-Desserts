/**
 * ROLLA DESSERTS - retrying Firestore writes.
 *
 * The first seconds of a fresh session can fail with a Firestore "unavailable"
 * error (the backend is not reachable yet) even though the same write goes
 * through moments later. One short retry saves the customer's action instead of
 * showing them an error. A refusal (permission-denied, invalid-argument) is a
 * real answer, so it is thrown straight away.
 */

const TRANSIENT_CODES = new Set([
  'unavailable',
  'deadline-exceeded',
  'cancelled',
  'internal',
  'aborted',
  'unknown',
]);

/** True when the write failed for a reason that a retry can fix. */
export function isTransientWriteError(error) {
  const code = String((error && error.code) || '').replace('firestore/', '');
  return TRANSIENT_CODES.has(code);
}

/**
 * Run a write, retrying a transient failure once (twice by default) before
 * letting the error reach the caller.
 */
export async function writeWithRetry(task, { attempts = 2, gap = 900 } = {}) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      lastError = error;
      if (attempt === attempts - 1 || !isTransientWriteError(error)) break;
      await new Promise((resolve) => setTimeout(resolve, gap));
    }
  }
  throw lastError;
}
