/**
 * ROLLA DESSERTS — photo controls for the dish modal.
 *
 * Two always-visible arrows over the big photo plus a thumbnail strip, hidden
 * when a product has a single photo. The back arrow always sits on the left and
 * the forward arrow on the right, on Arabic and English pages alike, so the
 * icon always matches the side it is drawn on.
 */

import { resolveImageSrc } from '../core/product-gallery.js';

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const CHEVRON = {
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>',
};

function ensureNav(media, labels) {
  let nav = media.querySelector('[data-photo-nav]');
  if (nav) return nav;
  nav = document.createElement('div');
  nav.className = 'modal__nav';
  nav.setAttribute('data-photo-nav', '');
  nav.innerHTML =
    '<button type="button" class="modal-nav-btn" data-photo-step="-1" aria-label="' + escapeHtml(labels.prev) + '">' + CHEVRON.prev + '</button>' +
    '<button type="button" class="modal-nav-btn" data-photo-step="1" aria-label="' + escapeHtml(labels.next) + '">' + CHEVRON.next + '</button>';
  media.appendChild(nav);
  return nav;
}

export function renderModalThumbs(container, images, activeIndex, label = 'Photo', labels = {}) {
  if (!container) return;
  const media = container.parentElement;
  const list = Array.isArray(images) ? images : [];
  const nav = media ? ensureNav(media, { prev: labels.prev || 'Previous photo', next: labels.next || 'Next photo' }) : null;

  if (list.length < 2) {
    container.innerHTML = '';
    container.hidden = true;
    if (nav) nav.hidden = true;
    return;
  }

  container.hidden = false;
  container.innerHTML = list
    .map((src, index) => (
      '<button type="button" class="modal-thumb' + (index === activeIndex ? ' is-active' : '') + '" ' +
        'data-photo="' + index + '" aria-label="' + escapeHtml(label + ' ' + (index + 1)) + '"' +
        (index === activeIndex ? ' aria-current="true"' : '') + '>' +
        '<img src="' + escapeHtml(resolveImageSrc(src)) + '" alt="" loading="lazy" />' +
      '</button>'
    ))
    .join('');

  if (nav) nav.hidden = false;
}

export function stepPhotoIndex(current, step, total) {
  const count = Math.max(0, Number(total) || 0);
  if (count < 2) return 0;
  const from = Math.min(Math.max(0, Number(current) || 0), count - 1);
  return (from + (Number(step) >= 0 ? 1 : -1) + count) % count;
}
