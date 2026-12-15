import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

import { SIGN_IN_HREF, gateCopy, signInHref, signInRequired } from '../../js/core/sign-in-gate.js';

test('an account is the only way through the gate', () => {
  assert.equal(signInRequired({ signedIn: true }), false);
  assert.equal(signInRequired({ signedIn: false }), true);
  assert.equal(signInRequired({}), true, 'a missing answer is a guest');
  assert.equal(signInRequired(), true);
});

test('a guest is sent to the page that both signs in and creates an account', () => {
  assert.equal(SIGN_IN_HREF, 'account.html');
  assert.equal(signInHref(), 'account.html');
});

test('the notice is Egyptian Arabic on the Arabic page and plain English on the English one', () => {
  assert.deepEqual(gateCopy('ar'), { message: 'سجل دخول الأول', action: 'ادخل أو اعمل حساب' });
  assert.deepEqual(gateCopy('ar-EG'), gateCopy('ar'));
  assert.deepEqual(gateCopy('en'), { message: 'Sign in first', action: 'Sign in or create an account' });
  assert.deepEqual(gateCopy(undefined), gateCopy('en'));
});

test('every surface that writes asks for an account first', () => {
  const surfaces = {
    'js/ui/favourites-ui.js': /askSignIn\(\{ host, root \}\)/,
    'js/pages/menuPage.js': /askSignIn\(\{ host \}\)/,
    'js/ui/product-reviews.js': /askSignIn\(\{ host: form \}\)/,
    'js/ui/customer-photos.js': /askSignIn\(\{ host: form \}\)/,
    'js/ui/public-feedback.js': /askSignIn\(\{ host: contactForm \}\)/,
    'js/ui/accountPage.js': /askSignIn\(/,
    'js/ui/cartPage.js': /askSignIn\(/,
    'js/ui/cakeDesigner.js': /askSignIn\(/,
  };
  for (const [file, pattern] of Object.entries(surfaces)) {
    const source = readFileSync(resolve(file), 'utf8');
    assert.match(source, pattern, `${file} must gate before it writes`);
  }
});

test('WhatsApp is never behind the gate', () => {
  const source = readFileSync(resolve('js/core/product-whatsapp.js'), 'utf8');
  assert.doesNotMatch(source, /askSignIn|sign-in-gate/);
});
