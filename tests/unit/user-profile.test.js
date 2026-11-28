import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { normalizeUserProfile, userProfileWriteData } from '../../js/core/user-profile.js';

test('user profile fields map from a Firestore document and write back consistently', () => {
  const saved = {
    username: 'sweet-tooth',
    fullName: 'Nadia Ali',
    phone: '01001234567',
    address: 'Alexandria',
    landmark: 'Near the library',
    privateMetadata: 'not a profile field',
  };

  assert.deepEqual(normalizeUserProfile(saved), {
    username: 'sweet-tooth',
    fullName: 'Nadia Ali',
    phone: '01001234567',
    address: 'Alexandria',
    landmark: 'Near the library',
  });
  assert.deepEqual(userProfileWriteData(saved), normalizeUserProfile(saved));
  assert.deepEqual(userProfileWriteData({}), {
    username: '',
    fullName: '',
    phone: '',
    address: '',
    landmark: '',
  });
});

test('Firestore user profiles can only be read and written by their account owner', () => {
  const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
  const userRules = rules.match(/match \/users\/\{uid\} \{[\s\S]*?\n    \}/)?.[0] || '';

  assert.match(userRules, /allow read, update: if signedIn\(\) && request\.auth\.uid == uid;/);
  assert.match(userRules, /allow create: if signedIn\(\) && request\.auth\.uid == uid;/);
  assert.match(userRules, /allow delete: if false;/);
});
