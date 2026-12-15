import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { normalizeAddresses, normalizeUserProfile, userProfileWriteData } from '../../js/core/user-profile.js';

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
    photo: '',
    notifications: false,
    addresses: [],
  });
  assert.deepEqual(userProfileWriteData(saved), {
    username: 'sweet-tooth',
    fullName: 'Nadia Ali',
    phone: '01001234567',
    address: 'Alexandria',
    landmark: 'Near the library',
  });
  /* A save that carries nothing must write nothing: writing the five name and
     address fields as empty strings is what blanked real profiles. */
  assert.deepEqual(userProfileWriteData({}), {});

  /* The switch and the photo come back with the profile, or the page always
     showed them off and empty. */
  const stored = { notifications: true, photo: 'data:image/jpeg;base64,AAA', addresses: [{ id: 'a', address: 'x' }] };
  const read = normalizeUserProfile(stored);
  assert.equal(read.notifications, true);
  assert.equal(read.photo, stored.photo);
  assert.equal(read.addresses.length, 1);
});

test('Firestore user profiles stay self-readable and writable, with owner directory reads', () => {
  const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
  const userRules = rules.match(/match \/users\/\{uid\} \{[\s\S]*?\n    \}/)?.[0] || '';

  /* Changed on purpose: the Customers tab reads every customer document, so an
     admin holding the customers permission reads them too; the dashboard masks
     the personal fields for an admin without the personal-data permission. */
  assert.match(userRules, /allow read: if \(signedIn\(\) && request\.auth\.uid == uid\) \|\| activeOwner\(\) \|\| hasPerm\('customers'\);/);
  assert.match(userRules, /allow update: if signedIn\(\) && request\.auth\.uid == uid;/);
  assert.match(userRules, /allow create: if signedIn\(\) && request\.auth\.uid == uid;/);
  /* A customer may remove their own profile; nobody else's, and admins cannot
     delete one either. */
  assert.match(userRules, /allow delete: if signedIn\(\) && request\.auth\.uid == uid;/);
  assert.doesNotMatch(userRules, /allow delete: if hasPerm/);
});

test('admin management rules never allow client-created or client-edited owner documents', () => {
  const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
  const adminRules = rules.match(/match \/adminUsers\/\{uid\} \{[\s\S]*?\n    \}/)?.[0] || '';

  assert.match(adminRules, /allow get, list: if \(signedIn\(\) && request\.auth\.uid == uid\) \|\| activeOwner\(\);/);
  assert.match(adminRules, /allow create: if activeOwner\(\)[\s\S]*?request\.auth\.uid != uid[\s\S]*?validAdminUser\(request\.resource\.data\)/);
  /* Changed on purpose: several admin documents were made by hand in the
     console and carry only role, active and username, so the update validates
     what the dashboard writes (the permissions map, the role and updatedAt)
     instead of demanding the full document shape. */
  assert.match(adminRules, /allow update: if activeOwner\(\)[\s\S]*?request\.resource\.data\.role in \['owner', 'admin'\][\s\S]*?validAdminPermissions\(request\.resource\.data\.permissions\)/);
  /* Changed on purpose: the owner demotes another owner from the dashboard, so
     the admin document of a different owner may be deleted from the client. */
  assert.match(adminRules, /allow delete: if activeOwner\(\)[\s\S]*?request\.auth\.uid != uid/);
  assert.doesNotMatch(adminRules, /allow delete: if activeOwner\(\)[\s\S]*?resource\.data\.role == 'admin'/);
});

test('a saved address keeps the fix it was filled from, and drops a broken one', () => {
  const addresses = normalizeAddresses([
    { id: 'a1', address: 'شارع ٩، سموحة', landmark: 'عمارة ٤', location: { lat: 31.2, lng: 29.9, accuracy: 12 } },
    { id: 'a2', address: 'العجمي', location: { lat: 999, lng: 29.9 } },
    { id: 'a3', address: 'سيدي بشر', location: { lat: 'x', lng: 29.9 } },
    { id: 'a4', address: 'المنتزه' },
  ]);
  assert.deepEqual(addresses[0].location, { lat: 31.2, lng: 29.9, accuracy: 12 });
  assert.equal('location' in addresses[1], false);
  assert.equal('location' in addresses[2], false);
  assert.equal('location' in addresses[3], false);
});

test('the account page offers the location button and fills the address from it', () => {
  const html = readFileSync(new URL('../../account.html', import.meta.url), 'utf8');
  assert.match(html, /id="useMyLocation"/);
  const page = readFileSync(new URL('../../js/ui/accountPage.js', import.meta.url), 'utf8');
  assert.match(page, /reverseGeocode\(\{ location: addressLocation, lang \}\)/);
  assert.match(page, /t\(geolocationErrorKey\(error && error\.code\), lang\)/);
  assert.match(page, /\.\.\.\(addressLocation \? \{ location: addressLocation \} : \{\}\)/);
});

test('saving the details form keeps every field it was given', () => {
  const written = userProfileWriteData({
    username: 'ahmed',
    fullName: 'أحمد عادل',
    phone: '01000000000',
    address: 'شارع ٩، سموحة',
    landmark: 'عمارة ٤، الدور ٢',
  });
  assert.equal(written.username, 'ahmed');
  assert.equal(written.fullName, 'أحمد عادل');
  assert.equal(written.phone, '01000000000');
  assert.equal(written.address, 'شارع ٩، سموحة');
  assert.equal(written.landmark, 'عمارة ٤، الدور ٢');
});
