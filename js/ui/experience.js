/**
 * ROLLA DESSERTS — the page-level feel: depth on scroll and the pointer light.
 * Both are decoration only. Neither runs when the visitor asks for less motion,
 * and neither changes a single thing about ordering, prices or content.
 */

import { initPointerLight } from './pointer-light.js';
import { initScrollDepth } from './scroll-depth.js';

export function initExperience() {
  return {
    light: initPointerLight(),
    depth: initScrollDepth(),
  };
}

function start() {
  initExperience();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
