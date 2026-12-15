/**
 * ROLLA DESSERTS — the page-level feel: depth on scroll and the pointer light.
 * Both are decoration only. Neither runs when the visitor asks for less motion,
 * and neither changes a single thing about ordering, prices or content.
 */

import { initPointerLight } from './pointer-light.js';
import { initScrollDepth } from './scroll-depth.js';

/** The install pill is fixed over the page; past the hero it would sit on the
 *  products, so it steps out of the way until the visitor scrolls back up. */
export function initHeroExit({ target = typeof window !== 'undefined' ? window : null, root = typeof document !== 'undefined' ? document : null } = {}) {
  if (!target || !root) return { destroy() {} };
  let frame = 0;
  const paint = () => {
    frame = 0;
    const past = target.scrollY > target.innerHeight * 0.8;
    root.body.classList.toggle('is-past-hero', past);
  };
  const onScroll = () => {
    if (!frame) frame = target.requestAnimationFrame(paint);
  };
  target.addEventListener('scroll', onScroll, { passive: true });
  paint();
  return {
    destroy() {
      target.removeEventListener('scroll', onScroll);
      if (frame) target.cancelAnimationFrame(frame);
      root.body.classList.remove('is-past-hero');
    },
  };
}

export function initExperience() {
  return {
    light: initPointerLight(),
    depth: initScrollDepth(),
    heroExit: initHeroExit(),
  };
}

function start() {
  initExperience();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
