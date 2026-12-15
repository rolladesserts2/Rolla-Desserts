import test from 'node:test';
import assert from 'node:assert/strict';

import { ADMIN_PERMISSIONS, hasPermission, normalizePermissions } from '../../admin/js/modules/admins-utils.js';
import { maskPersonal } from '../../admin/js/modules/customer-utils.js';

test('personal data is a permission an admin either has or does not', () => {
  assert.ok(ADMIN_PERMISSIONS.includes('personal-data'));
  const without = { active: true, role: 'admin', permissions: normalizePermissions({ customers: true }) };
  assert.equal(hasPermission(without, 'customers'), true);
  assert.equal(hasPermission(without, 'personal-data'), false);
  const withIt = { active: true, role: 'admin', permissions: normalizePermissions({ 'personal-data': true }) };
  assert.equal(hasPermission(withIt, 'personal-data'), true);
});

test('the owner always sees personal data', () => {
  assert.equal(hasPermission({ active: true, role: 'owner', permissions: {} }, 'personal-data'), true);
});

test('a phone number is masked without the permission and whole with it', () => {
  assert.equal(maskPersonal('01000000120', { allowed: true }), '01000000120');
  assert.equal(maskPersonal('01000000120'), '010••••••20');
  assert.equal(maskPersonal('', { allowed: false }), '');
  assert.equal(maskPersonal('12'), '••••');
});
