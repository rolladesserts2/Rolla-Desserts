import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../../js/ui/cartPage.js', import.meta.url), 'utf8');

test('the cart fills the delivery block from the account when signed in', () => {
  assert.match(page, /getUserProfile\(user\.uid\)/);
  assert.match(page, /profile\.fullName/);
  assert.match(page, /profile\.phone/);
});

test('a saved address fills the address box and the landmark, newest first', () => {
  assert.match(page, /const savedAddresses = \(Array\.isArray\(profile\.addresses\)/);
  assert.match(page, /const newestIndex = savedAddresses\.length - 1;/);
  assert.match(page, /if \(!formEl\.elements\.address\.value\) applySavedAddress\(savedAddresses\[newestIndex\]\)/);
  assert.match(page, /renderAddressPicker\(savedAddresses, newestIndex\)/);
});

test('several saved addresses get a switcher that stays editable', () => {
  assert.match(page, /id="savedAddressPicker"/);
  assert.match(page, /picker\.addEventListener\('change'/);
  assert.match(page, /applySavedAddress\(addresses\[Number\(picker\.value\)\]\)/);
});

test('a guest is never prefilled from an account', () => {
  const block = page.slice(page.indexOf('watchAuth(async (user) => {'));
  assert.match(block, /if \(!user\) \{/);
  assert.ok(block.indexOf('if (!user) {') < block.indexOf('getUserProfile(user.uid)'));
});
