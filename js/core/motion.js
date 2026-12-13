/**
 * ROLLA DESSERTS — phone motion helpers.
 *
 * Pure functions over device-orientation and acceleration readings, so the
 * behaviour can be tested without a sensor. A device without the sensor simply
 * never calls them.
 */

export const TILT_DEGREES = 18;
export const SHAKE_ACCELERATION = 26;
export const SHAKE_COOLDOWN_MS = 1500;

/** Which way a tilt should step: 1 forward, -1 back, 0 for nothing. */
export function tiltDirection(gamma, previousGamma, threshold = TILT_DEGREES) {
  if (!Number.isFinite(gamma) || !Number.isFinite(previousGamma)) return 0;
  const delta = gamma - previousGamma;
  if (Math.abs(delta) < threshold) return 0;
  return delta > 0 ? 1 : -1;
}

export function nextPhotoIndex(index, direction, count) {
  if (!Number.isFinite(index) || !Number.isFinite(count) || count <= 0) return 0;
  const step = direction > 0 ? 1 : direction < 0 ? -1 : 0;
  return ((index + step) % count + count) % count;
}

/** A shake is a hard acceleration change, not the gentle wobble of walking. */
export function isShake(acceleration, previous, threshold = SHAKE_ACCELERATION) {
  if (!acceleration || !previous) return false;
  const delta =
    Math.abs(Number(acceleration.x) - Number(previous.x)) +
    Math.abs(Number(acceleration.y) - Number(previous.y)) +
    Math.abs(Number(acceleration.z) - Number(previous.z));
  return Number.isFinite(delta) && delta > threshold;
}

export function canShakeAgain(lastShakeAt, now = Date.now(), cooldown = SHAKE_COOLDOWN_MS) {
  return !lastShakeAt || now - lastShakeAt > cooldown;
}
