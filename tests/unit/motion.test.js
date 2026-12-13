import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  SHAKE_ACCELERATION,
  TILT_DEGREES,
  canShakeAgain,
  isShake,
  nextPhotoIndex,
  tiltDirection,
} from '../../js/core/motion.js';

test('a tilt only steps once it is a real turn', () => {
  assert.equal(tiltDirection(20, 0), 1);
  assert.equal(tiltDirection(-20, 0), -1);
  assert.equal(tiltDirection(5, 0), 0, 'a small wobble does nothing');
  assert.equal(tiltDirection(0, 10), 0);
  assert.equal(tiltDirection(NaN, 0), 0);
  assert.equal(TILT_DEGREES > 0, true);
});

test('the photo index wraps both ways', () => {
  assert.equal(nextPhotoIndex(0, 1, 3), 1);
  assert.equal(nextPhotoIndex(2, 1, 3), 0);
  assert.equal(nextPhotoIndex(0, -1, 3), 2);
  assert.equal(nextPhotoIndex(1, 0, 3), 1);
  assert.equal(nextPhotoIndex(0, 1, 0), 0);
});

test('only a hard change counts as a shake, and not twice in a row', () => {
  const still = { x: 0, y: 0, z: 9.8 };
  assert.equal(isShake({ x: 0, y: 0, z: 9.9 }, still), false);
  assert.equal(isShake({ x: 20, y: 20, z: 9.8 }, still), true);
  assert.equal(isShake(null, still), false);
  assert.equal(isShake({ x: SHAKE_ACCELERATION * 3, y: 0, z: 0 }, still), true);
  assert.equal(canShakeAgain(0, 1000), true);
  assert.equal(canShakeAgain(1000, 1500), false);
  assert.equal(canShakeAgain(1000, 4000), true);
});

const read = (file) => readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), 'utf8');

test('the menu wires tilt and shake without touching the swipe', () => {
  const page = read('js/pages/menuPage.js');
  assert.match(page, /initProductMotion\(\{/);
  assert.match(page, /switchPhoto\(nextPhotoIndex/);
  assert.match(page, /dish\.available !== false/);
  assert.match(page, /stepPhotoIndex\(state\.modalPhoto, step/);
  const ui = read('js/ui/productMotion.js');
  assert.match(ui, /requestPermission/);
  assert.match(ui, /DeviceMotionEvent/);
  for (const file of ['menu.html', 'menu-ar.html']) {
    assert.match(read(file), /data-motion-hint hidden/, `${file} keeps the hint silent by default`);
  }
});
