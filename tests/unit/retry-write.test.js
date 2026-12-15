import test from 'node:test';
import assert from 'node:assert/strict';

import { isTransientWriteError, writeWithRetry } from '../../js/core/retry-write.js';

const transient = Object.assign(new Error('could not reach the backend'), { code: 'unavailable' });
const refused = Object.assign(new Error('missing permissions'), { code: 'permission-denied' });

test('a transient failure is retried and the second attempt wins', async () => {
  let calls = 0;
  const result = await writeWithRetry(async () => {
    calls += 1;
    if (calls === 1) throw transient;
    return 'saved';
  }, { gap: 1 });
  assert.equal(result, 'saved');
  assert.equal(calls, 2);
});

test('a refused write is not retried', async () => {
  let calls = 0;
  await assert.rejects(
    writeWithRetry(async () => {
      calls += 1;
      throw refused;
    }, { gap: 1 }),
    /missing permissions/,
  );
  assert.equal(calls, 1);
});

test('a write that keeps failing stops after the attempts allowed', async () => {
  let calls = 0;
  await assert.rejects(
    writeWithRetry(async () => {
      calls += 1;
      throw transient;
    }, { gap: 1, attempts: 3 }),
  );
  assert.equal(calls, 3);
});

test('only the transient codes count as retryable', () => {
  assert.equal(isTransientWriteError(transient), true);
  assert.equal(isTransientWriteError({ code: 'firestore/unavailable' }), true);
  assert.equal(isTransientWriteError(refused), false);
  assert.equal(isTransientWriteError(null), false);
});
