/**
 * ROLLA DESSERTS — tilt to spin, shake for a surprise.
 *
 * Both are opt-in and silent: nothing happens until the visitor taps the hint,
 * and on a device without the sensors the hint never appears. Tilt only moves
 * the photo strip inside the product window; it never touches the swipe.
 */

import { canShakeAgain, isShake, tiltDirection } from '../core/motion.js';

const OPT_IN_KEY = 'rolla.motionOptIn';

export function motionSupported() {
  return typeof window !== 'undefined' && typeof window.DeviceMotionEvent !== 'undefined';
}

export function initProductMotion({ lang = 'ar', onTilt, onShake } = {}) {
  const ar = lang === 'ar';
  const host = document.querySelector('[data-motion-hint]');
  if (!host || !motionSupported()) return { enabled: false, enable: async () => false, destroy() {} };

  let enabled = false;
  let previousGamma = null;
  let previousAccel = null;
  let lastShakeAt = 0;

  function render() {
    host.hidden = false;
    host.innerHTML = enabled
      ? `<span class="motion-hint__text">${
          ar ? 'هزّ الموبايل وهنجهزلك اقتراح، ولفّه تشوف الصور' : 'Shake for a suggestion, tilt to spin the photos'
        }</span>`
      : `<button type="button" class="motion-hint__btn">${
          ar ? 'فعّل الميل والهز' : 'Turn on tilt & shake'
        }</button>
         <span class="motion-hint__text">${
           ar ? 'اختياري — بيلفّ صور المنتج وبيختارلك حاجة عشوائية' : 'Optional — spins product photos and picks something at random'
         }</span>`;
  }

  async function enable() {
    try {
      const orientation = window.DeviceOrientationEvent;
      const motion = window.DeviceMotionEvent;
      if (orientation && typeof orientation.requestPermission === 'function') {
        const answer = await orientation.requestPermission();
        if (answer !== 'granted') return false;
      }
      if (motion && typeof motion.requestPermission === 'function') {
        const answer = await motion.requestPermission();
        if (answer !== 'granted') return false;
      }
    } catch {
      return false;
    }
    try {
      localStorage.setItem(OPT_IN_KEY, '1');
    } catch {
      /* remembering is a convenience */
    }
    enabled = true;
    render();
    listen();
    return true;
  }

  function onOrientation(event) {
    const gamma = Number(event.gamma);
    const direction = tiltDirection(gamma, previousGamma);
    previousGamma = gamma;
    if (direction) onTilt?.(direction);
  }

  function onAcceleration(event) {
    const accel = event.accelerationIncludingGravity || event.acceleration;
    if (!accel) return;
    if (isShake(accel, previousAccel) && canShakeAgain(lastShakeAt)) {
      lastShakeAt = Date.now();
      onShake?.();
    }
    previousAccel = { x: accel.x, y: accel.y, z: accel.z };
  }

  function listen() {
    window.addEventListener('deviceorientation', onOrientation);
    window.addEventListener('devicemotion', onAcceleration);
  }

  host.addEventListener('click', async (event) => {
    if (!event.target.closest('.motion-hint__btn')) return;
    await enable();
  });

  render();
  try {
    if (localStorage.getItem(OPT_IN_KEY) === '1') {
      enabled = true;
      render();
      listen();
    }
  } catch {
    /* private mode: the hint still works, it just will not be remembered */
  }

  return {
    get enabled() {
      return enabled;
    },
    enable,
    listen,
    destroy() {
      window.removeEventListener('deviceorientation', onOrientation);
      window.removeEventListener('devicemotion', onAcceleration);
    },
  };
}
