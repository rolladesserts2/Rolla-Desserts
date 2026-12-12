/**
 * ROLLA DESSERTS — thumbnail strip for the dish modal.
 *
 * Pure DOM helper with no data imports so it can be unit tested in Node.
 */

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderModalThumbs(container, images, activeIndex, label = 'Photo') {
  if (!container) return;
  const list = Array.isArray(images) ? images : [];
  if (list.length < 2) {
    container.innerHTML = '';
    container.hidden = true;
    return;
  }
  container.hidden = false;
  container.innerHTML = list
    .map((src, index) => (
      '<button type="button" class="modal-thumb' + (index === activeIndex ? ' is-active' : '') + '" ' +
        'data-photo="' + index + '" aria-label="' + escapeHtml(label + ' ' + (index + 1)) + '"' +
        (index === activeIndex ? ' aria-current="true"' : '') + '>' +
        '<img src="' + escapeHtml(src) + '" alt="" loading="lazy" />' +
      '</button>'
    ))
    .join('');
}
