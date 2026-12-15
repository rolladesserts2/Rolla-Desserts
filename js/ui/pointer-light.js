/**
 * ROLLA DESSERTS — a soft light that follows the pointer.
 *
 * One composited layer moved with a transform, so the cost per frame is a
 * single style write. On a mouse it trails the cursor with a little easing.
 * On a touch screen it only lights up while a finger is actually down, and it
 * snaps instead of easing, so a phone never pays for a running animation.
 */

export const LIGHT_SIZE = 620;

/** Pure easing step, so the trail can be tested without a browser. */
export function nextLightPosition(current, target, ease = 0.14) {
  const from = Number(current) || 0;
  const to = Number(target) || 0;
  const step = Number.isFinite(ease) ? Math.min(1, Math.max(0.02, ease)) : 0.14;
  const next = from + (to - from) * step;
  return Math.abs(to - next) < 0.5 ? to : next;
}

export function initPointerLight({ root = typeof document !== 'undefined' ? document : null, target = typeof window !== 'undefined' ? window : null } = {}) {
  const idle = { destroy() {} };
  if (!root || !target || typeof target.matchMedia !== 'function') return idle;
  if (target.matchMedia('(prefers-reduced-motion: reduce)').matches) return idle;

  let layer = root.querySelector('.pointer-light');
  if (!layer) {
    layer = root.createElement('div');
    layer.className = 'pointer-light';
    layer.setAttribute('aria-hidden', 'true');
    const body = root.body || root.documentElement;
    body.insertBefore(layer, body.firstChild);
  }

  const fine = target.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduce = target.matchMedia('(prefers-reduced-motion: reduce)');
  let x = target.innerWidth / 2;
  let y = target.innerHeight / 3;
  let aimX = x;
  let aimY = y;
  let frame = 0;
  let on = false;

  function place(px, py) {
    layer.style.transform = `translate3d(${Math.round(px - LIGHT_SIZE / 2)}px, ${Math.round(py - LIGHT_SIZE / 2)}px, 0)`;
  }

  function show() {
    if (on) return;
    on = true;
    layer.classList.add('is-on');
  }

  function hide() {
    if (!on) return;
    on = false;
    layer.classList.remove('is-on');
  }

  function trail() {
    frame = 0;
    x = nextLightPosition(x, aimX);
    y = nextLightPosition(y, aimY);
    place(x, y);
    if (x !== aimX || y !== aimY) frame = target.requestAnimationFrame(trail);
  }

  function schedule() {
    if (frame) return;
    frame = target.requestAnimationFrame(trail);
  }

  function onMove(event) {
    if (event.pointerType === 'touch' && !event.buttons && !event.isPrimary) return;
    aimX = event.clientX;
    aimY = event.clientY;
    show();
    if (fine) {
      schedule();
    } else {
      x = aimX;
      y = aimY;
      place(x, y);
    }
  }

  function onDown(event) {
    aimX = event.clientX;
    aimY = event.clientY;
    x = aimX;
    y = aimY;
    place(x, y);
    show();
  }

  function onLeave() {
    if (fine) hide();
  }

  place(x, y);
  target.addEventListener('pointermove', onMove, { passive: true });
  target.addEventListener('pointerdown', onDown, { passive: true });
  target.addEventListener('pointerup', () => { if (!fine) hide(); }, { passive: true });
  target.addEventListener('pointercancel', () => { if (!fine) hide(); }, { passive: true });
  root.addEventListener('pointerleave', onLeave, { passive: true });
  target.addEventListener('blur', hide);

  return {
    destroy() {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerdown', onDown);
      root.removeEventListener('pointerleave', onLeave);
      if (frame) target.cancelAnimationFrame(frame);
      if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
    },
    hide,
    show,
    reduce,
  };
}
