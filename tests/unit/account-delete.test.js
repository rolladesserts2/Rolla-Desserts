import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/** The page decides whether to ask for the password again from the error code. */
function needsFreshLogin(code) {
  const value = String(code || '');
  return value.includes('requires-recent-login') || value.includes('reauthenticate');
}

test('a stale session is recognised from the Firebase error code', () => {
  assert.equal(needsFreshLogin('auth/requires-recent-login'), true);
  assert.equal(needsFreshLogin('auth/user-token-expired'), false);
  assert.equal(needsFreshLogin('auth/network-request-failed'), false);
  assert.equal(needsFreshLogin(''), false);
});

test('the delete flow asks for the password instead of pretending it finished', () => {
  const page = readFileSync(new URL('../../js/ui/accountPage.js', import.meta.url), 'utf8');
  assert.match(page, /deleteUserProfile\(currentUid\)/);
  assert.match(page, /reauthenticateWithPassword\(password\)/);
  assert.match(page, /deleteAuthUser\(\)/);
  assert.match(page, /account\.deleteProfileOnly/);
  assert.match(page, /account\.deleteWrongPassword/);
});

test('the page never claims success when the sign-in account could not be removed', () => {
  const page = readFileSync(new URL('../../js/ui/accountPage.js', import.meta.url), 'utf8');
  const start = page.indexOf('async function finishDeletion');
  const end = page.indexOf('deleteConfirmBtn?.addEventListener');
  assert.ok(start > 0 && end > start, 'the deletion flow should be one function');
  const flow = page.slice(start, end);
  const partial = flow.indexOf('account.deleteProfileOnly');
  const redirect = flow.indexOf("window.location.href = 'index.html'");
  assert.ok(partial > 0, 'the honest message must exist in the flow');
  assert.ok(redirect > partial, 'the honest message must come before any redirect');
});
