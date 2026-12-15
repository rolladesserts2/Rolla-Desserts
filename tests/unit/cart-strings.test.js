import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { interpolateMessage } from '../../js/store/i18n.js';

test('a placeholder is filled instead of being left visible', () => {
  assert.equal(
    interpolateMessage('Orders are placed at least a day ahead. The earliest day is {date}.', { date: '17 Dec 2026' }),
    'Orders are placed at least a day ahead. The earliest day is 17 Dec 2026.',
  );
  assert.equal(interpolateMessage('من {amount} ج.م', { amount: 250 }), 'من 250 ج.م');
});

test('an unknown placeholder stays visible rather than turning into nothing', () => {
  assert.equal(interpolateMessage('earliest {date}', {}), 'earliest {date}');
});

test('the cart strings that use a placeholder are the ones that carry one', () => {
  const dict = readFileSync(new URL('../../js/store/i18n.js', import.meta.url), 'utf8');
  assert.match(dict, /orderDateTooSoon: '[^']*\{date\}/);
  assert.match(dict, /orderDateTooSoon: 'الطلب[^']*\{date\}/);
  const page = readFileSync(new URL('../../js/ui/cartPage.js', import.meta.url), 'utf8');
  assert.match(page, /t\('cart\.orderDateTooSoon', \{ date:/);
  assert.match(page, /t\('cart\.minimumOrder', \{ amount:/);
});
