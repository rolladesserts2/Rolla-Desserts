import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const indexesPath = fileURLToPath(new URL('../../firestore.indexes.json', import.meta.url));

test('Firestore defines the bot inbox admin and creation-time composite index', () => {
  const config = JSON.parse(readFileSync(indexesPath, 'utf8'));
  assert.deepEqual(config.indexes, [{
    collectionGroup: 'botInbox',
    queryScope: 'COLLECTION',
    fields: [
      { fieldPath: 'adminUid', order: 'ASCENDING' },
      { fieldPath: 'createdAt', order: 'DESCENDING' },
    ],
  }]);
  assert.deepEqual(config.fieldOverrides, []);
});
