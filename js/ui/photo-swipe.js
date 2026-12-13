/**
 * ROLLA DESSERTS — swipe and drag navigation for the product photo.
 *
 * The dish modal already steps between photos with the arrows, the thumbnail
 * strip and the keyboard. This adds a horizontal drag: the photo follows the
 * finger or the mouse, and letting go past the threshold steps to the next or
 * previous photo, which slides in from the opposite edge.
 *
 * The step follows the reading direction. In English the strip runs left to
 * right, so dragging left moves forward. In Arabic the strip runs right to
 * left, so dragging right moves forward and the gesture feels the same.
 */

const MIN_SWIPE_PX = 40;
const SWIPE_RATIO = 0.12;
const AXIS_LOCK_PX = 8;
const SETTLE_MS = 420;

/**
 * Which way a horizontal drag steps the gallery.
 *
 * @param {number} deltaX how far the pointer moved, negative to the left.
 * @param {number} width the width of the photo box in pixels.
 * @param {{rtl?: boolean}} [options]
 * @returns {number} 1 forward, -1 back, 0 below the threshold.
 */
export function swipeStep(deltaX, width, options = {}) {
  const distance = Number(deltaX);
  if (!Number.isFinite(distance)) return 0;
  const box = Number(width);
  const limit = Math.max(MIN_SWIPE_PX, (Number.isFinite(box) && box > 0 ? box : 0) * SWIPE_RATIO);
  if (Math.abs(distance) < limit) return 0;
  const forward = options.rtl ? distance > 0 : distance < 0;
  return forward ? 1 : -1;
}

/**
 * Wire horizontal drags on a photo box.
 *
 * @param {HTMLElement} media the box that holds the photo.
 * @param {object} [options]
 * @param {() => boolean} [options.isEnabled] false while a single photo is shown.
 * @param {() => boolean} [options.isRtl] reading direction at gesture time.
 * @param {() => HTMLImageElement} [options.getImage] the photo being stepped.
 * @param {(step: number) => void} [options.onStep] called with 1 or -1.
 * @returns {() => void} detaches every listener again.
 */
export function enablePhotoSwipe(media, options = {}) {
  if (!media) return () => {};
  const isEnabled = typeof options.isEnabled === 'function' ? options.isEnabled : () => true;
  const isRtl = typeof options.isRtl === 'function' ? options.isRtl : () => false;
  const onStep = typeof options.onStep === 'function' ? options.onStep : () => {};
  const getImage = typeof options.getImage === 'function' ? options.getImage : () => media.querySelector('img');

  let activeId = null;
  let startX = 0;
  let startY = 0;
  let width = 0;
  let axis = '';
  let dragging = false;
  let settleTimer = 0;

  function clearImage(img) {
    window.clearTimeout(settleTimer);
    img.style.transition = '';
    img.style.transform = '';
    img.style.opacity = '';
  }

  function settle(img) {
    window.clearTimeout(settleTimer);
    img.style.transition = 'transform 0.24s cubic-bezier(0.22, 0.61, 0.36, 1), opacity 0.24s ease';
    img.style.transform = 'translate3d(0, 0, 0)';
    img.style.opacity = '1';
    const done = () => {
      img.removeEventListener('transitionend', done);
      img.style.transition = '';
      img.style.transform = '';
      img.style.opacity = '';
    };
    img.addEventListener('transitionend', done);
    settleTimer = window.setTimeout(done, SETTLE_MS);
  }

  function onDown(event) {
    if (activeId !== null || !isEnabled()) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target && target.closest('[data-photo-step], .modal__thumbs, .modal__close, a, button')) return;
    const img = getImage();
    if (!img) return;
    activeId = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    width = media.clientWidth || 320;
    axis = '';
    dragging = false;
    window.clearTimeout(settleTimer);
    img.style.transition = 'none';
    img.style.transform = '';
    img.style.opacity = '';
    try {
      media.setPointerCapture(event.pointerId);
    } catch (error) {
      // Capturing is only a convenience for drags that leave the box.
    }
  }

  function onMove(event) {
    if (event.pointerId !== activeId) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (!axis) {
      if (Math.abs(dx) < AXIS_LOCK_PX && Math.abs(dy) < AXIS_LOCK_PX) return;
      if (Math.abs(dx) <= Math.abs(dy)) {
        axis = 'y';
        return;
      }
      axis = 'x';
      dragging = true;
      media.classList.add('is-dragging');
    }
    if (axis !== 'x') return;
    const img = getImage();
    if (!img) return;
    const shift = Math.max(-width, Math.min(width, dx));
    img.style.transform = 'translate3d(' + shift + 'px, 0, 0)';
    img.style.opacity = String(Math.max(0.6, 1 - Math.abs(shift) / (width * 1.8)));
  }

  function finish(event) {
    const img = getImage();
    const dx = event.clientX - startX;
    const step = dragging ? swipeStep(dx, width, { rtl: isRtl() }) : 0;
    const wasDragging = dragging;
    try {
      media.releasePointerCapture(activeId);
    } catch (error) {
      // Nothing was captured.
    }
    activeId = null;
    axis = '';
    dragging = false;
    media.classList.remove('is-dragging');
    if (!img) return;
    if (!wasDragging) {
      clearImage(img);
      return;
    }
    if (step) {
      onStep(step);
      // The photo that arrives slides in from the edge the old one left.
      img.style.transition = 'none';
      img.style.transform = 'translate3d(' + (-Math.sign(dx) * width * 0.55) + 'px, 0, 0)';
      img.style.opacity = '0.6';
      void img.offsetWidth;
    }
    settle(img);
  }

  function onUp(event) {
    if (event.pointerId !== activeId) return;
    finish(event);
  }

  function onCancel(event) {
    if (event.pointerId !== activeId) return;
    const img = getImage();
    try {
      media.releasePointerCapture(activeId);
    } catch (error) {
      // Nothing was captured.
    }
    activeId = null;
    axis = '';
    dragging = false;
    media.classList.remove('is-dragging');
    if (img) settle(img);
  }

  function onDragStart(event) {
    event.preventDefault();
  }

  media.addEventListener('pointerdown', onDown);
  media.addEventListener('pointermove', onMove);
  media.addEventListener('pointerup', onUp);
  media.addEventListener('pointercancel', onCancel);
  media.addEventListener('dragstart', onDragStart);

  return function detach() {
    window.clearTimeout(settleTimer);
    media.removeEventListener('pointerdown', onDown);
    media.removeEventListener('pointermove', onMove);
    media.removeEventListener('pointerup', onUp);
    media.removeEventListener('pointercancel', onCancel);
    media.removeEventListener('dragstart', onDragStart);
  };
}
