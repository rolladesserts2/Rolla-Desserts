/**
 * ROLLA DESSERTS — small admin UI helpers.
 *
 * All Firestore text is treated as untrusted and escaped before it is
 * inserted into markup.
 */

import { t, statusMeta } from '../i18n-admin.js';

const ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ESCAPES[character]);
}

/** Inline icon from the sprite in admin/index.html. */
export function icon(name) {
  return `<svg class="admin-icon" aria-hidden="true" focusable="false"><use href="#${name}"></use></svg>`;
}

export function statusBadge(status) {
  const meta = statusMeta(status);
  return `<span class="admin-badge admin-badge--${meta.tone}">${esc(t(meta.key))}</span>`;
}

export function emptyState({ iconName = 'i-inbox', title, text, actions = '' }) {
  return `
    <div class="admin-state">
      <span class="admin-state__icon">${icon(iconName)}</span>
      <p class="admin-state__title">${esc(title)}</p>
      ${text ? `<p class="admin-state__text">${esc(text)}</p>` : ''}
      ${actions ? `<div class="admin-state__actions">${actions}</div>` : ''}
    </div>`;
}

export function errorState({ title, text, actions = '' }) {
  return `
    <div class="admin-state">
      <span class="admin-state__icon admin-state__icon--error">${icon('i-alert')}</span>
      <p class="admin-state__title">${esc(title)}</p>
      ${text ? `<p class="admin-state__text">${esc(text)}</p>` : ''}
      ${actions ? `<div class="admin-state__actions">${actions}</div>` : ''}
    </div>`;
}

let toastTimer = 0;

export function showToast(message, tone = 'info') {
  const element = document.getElementById('adminToast');
  if (!element) return;

  window.clearTimeout(toastTimer);
  element.textContent = message;
  element.classList.toggle('admin-toast--error', tone === 'error');
  element.hidden = false;

  toastTimer = window.setTimeout(() => {
    element.hidden = true;
  }, 3600);
}

let dialogCount = 0;

/**
 * Open an accessible modal. `bodyHtml` and `footerHtml` must be built with
 * escaped values by the caller. Returns a close function.
 */
export function openDialog({
  title,
  subtitle = '',
  bodyHtml,
  footerHtml = '',
  className = '',
  onClose,
}) {
  const previousFocus = document.activeElement;
  const titleId = `admin-dialog-title-${(dialogCount += 1)}`;

  const overlay = document.createElement('div');
  overlay.className = `admin-modal${className ? ` ${className}` : ''}`;
  overlay.innerHTML = `
    <div class="admin-modal__card" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
      <div class="admin-modal__head">
        <div>
          <h2 class="admin-modal__title" id="${titleId}">${esc(title)}</h2>
          ${subtitle ? `<p class="admin-modal__sub">${esc(subtitle)}</p>` : ''}
        </div>
        <button class="admin-modal__close" type="button" aria-label="${esc(t('admin.closeDialog'))}" data-dialog-close>
          ${icon('i-close')}
        </button>
      </div>
      <div class="admin-modal__body">${bodyHtml}</div>
      ${footerHtml ? `<div class="admin-modal__foot">${footerHtml}</div>` : ''}
    </div>`;

  document.body.append(overlay);
  document.body.classList.add('is-modal-open');

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    overlay.remove();
    document.body.classList.remove('is-modal-open');
    document.removeEventListener('keydown', onKeyDown);
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus();
    }
    onClose?.();
  };

  function onKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }

    if (event.key !== 'Tab') return;

    const focusable = overlay.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay || event.target.closest('[data-dialog-close]')) {
      close();
    }
  });

  document.addEventListener('keydown', onKeyDown);
  overlay.querySelector('[data-dialog-close]')?.focus();

  return close;
}
