/**
 * ROLLA DESSERTS — depth on scroll.
 *
 * Photographs and the hero glow drift a little slower than the page, so the
 * page reads as layers instead of one flat sheet. The rule is cheap on
 * purpose: a handful of elements, one rAF per scroll burst, transform only
 * (no filters, no layout reads while idle), and nothing at all when the
 * visitor asked for reduced motion.
 */

const DEFAULT_FACTOR = 0.05;
const DEFAULT_MAX = 10;

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

/**
 * How far a layer should sit from its resting place, given how far the layer's
 * centre is from the middle of the viewport. Pure, so it can be tested.
 */
export function depthOffset(viewportHeight, rect, factor = DEFAULT_FACTOR, max = DEFAULT_MAX) {
  if (!Number.isFinite(viewportHeight) || !rect || !Number.isFinite(factor) || factor === 0) return 0;
  const height = Number(rect.height) || 0;
  const top = Number(rect.top) || 0;
  const centre = top + height / 2;
  const distance = viewportHeight / 2 - centre;
  const limit = Number.isFinite(max) && max > 0 ? max : DEFAULT_MAX;
  return Math.max(-limit, Math.min(limit, distance * factor));
}

export function initScrollDepth({
  selector = '[data-depth]',
  extras = ['.dish-media img'],
  root = typeof document !== 'undefined' ? document : null,
  target = typeof window !== 'undefined' ? window : null,
} = {}) {
  const idle = { refresh() {}, destroy() {} };
  if (!root || !target || prefersReducedMotion()) return idle;

  const layers = new Set();
  const visible = new Set();
  let frame = 0;
  let lastY = new Map();
  let observer = null;
  let mutations = null;
  let debounce = 0;

  function observe(el) {
    if (!el || layers.has(el)) return;
    if (!el.getBoundingClientRect().height) return;
    layers.add(el);
    observer.observe(el);
  }

  function refresh() {
    if (!observer) return;
    const nodes = root.querySelectorAll([selector, ...extras].join(','));
    nodes.forEach(observe);
  }

  function paint() {
    frame = 0;
    const vh = target.innerHeight;
    visible.forEach((el) => {
      const factor = Number(el.dataset.depth) || DEFAULT_FACTOR;
      const max = Number(el.dataset.depthMax) || (el.dataset.depth ? 90 : DEFAULT_MAX);
      const y = Math.round(depthOffset(vh, el.getBoundingClientRect(), factor, max) * 10) / 10;
      if (lastY.get(el) === y) return;
      lastY.set(el, y);
      el.style.setProperty('--depth-y', y + 'px');
    });
  }

  function schedule() {
    if (frame) return;
    frame = target.requestAnimationFrame(paint);
  }

  if (typeof IntersectionObserver === 'function') {
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) visible.add(entry.target);
          else visible.delete(entry.target);
        });
        schedule();
      },
      { rootMargin: '20% 0px' },
    );
  } else {
    observer = { observe(el) { visible.add(el); }, unobserve() {}, disconnect() {} };
  }

  refresh();

  target.addEventListener('scroll', schedule, { passive: true });
  target.addEventListener('resize', schedule, { passive: true });

  if (typeof MutationObserver === 'function') {
    mutations = new MutationObserver(() => {
      clearTimeout(debounce);
      debounce = setTimeout(refresh, 250);
    });
    mutations.observe(root.body || root, { childList: true, subtree: true });
  }

  schedule();

  return {
    refresh,
    destroy() {
      target.removeEventListener('scroll', schedule);
      target.removeEventListener('resize', schedule);
      if (mutations) mutations.disconnect();
      if (observer) observer.disconnect();
      clearTimeout(debounce);
      if (frame) target.cancelAnimationFrame(frame);
      layers.clear();
      visible.clear();
    },
  };
}
