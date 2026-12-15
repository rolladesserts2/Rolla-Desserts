/**
 * ROLLA DESSERTS — the shared "who am I posting as" field.
 *
 * Every form that writes something public (a customer photo, a product rating,
 * a review) uses this. On a device that has posted before, the name input is
 * out of the way and a line reads "posting as <name>" with a small change
 * button; on a new device the input shows once.
 */

import { NAME_STORAGE_KEY, normalizeCustomerName, readSavedName, saveName } from '../core/customer-name.js';

const COPY = {
  ar: { postingAs: 'بتنشر باسم', change: 'تغيير' },
  en: { postingAs: 'Posting as', change: 'Change' },
};

function identityRow(copy) {
  const row = document.createElement('div');
  row.className = 'customer-name';
  row.setAttribute('data-name-identity', '');
  row.hidden = true;
  row.innerHTML = `<span>${copy.postingAs} <strong data-name-identity-name></strong></span>
    <button type="button" class="customer-name__change" data-name-change>${copy.change}</button>`;
  return row;
}

/** Wires the name field of one form. Returns { get, remember, repaint }. */
export function bindNameField(form, { lang = 'ar' } = {}) {
  if (!form) return { get: () => readSavedName(), remember: () => '', repaint: () => {} };
  const copy = COPY[lang] || COPY.ar;
  const input = form.querySelector('[data-name-input]') || form.querySelector('[name="name"]');
  const field = form.querySelector('[data-name-field]') || input?.closest('label, .customer-photo-form__field') || input;
  let identity = form.querySelector('[data-name-identity]');
  if (!identity && field && field.parentElement) {
    identity = identityRow(copy);
    field.parentElement.insertBefore(identity, field);
  }
  const identityName = identity ? identity.querySelector('[data-name-identity-name]') : null;
  const changeButton = identity ? identity.querySelector('[data-name-change]') : null;

  let saved = readSavedName();

  function repaint({ editing = false } = {}) {
    const showField = !saved || editing;
    if (field) field.hidden = !showField;
    if (identity) identity.hidden = showField || !saved;
    if (identityName) identityName.textContent = saved;
    if (showField && saved && input && !input.value) input.value = saved;
    if (input) input.required = showField;
  }

  changeButton?.addEventListener('click', () => {
    repaint({ editing: true });
    input?.focus();
  });

  repaint();

  return {
    get() {
      return normalizeCustomerName(input?.value || saved);
    },
    remember(name) {
      saved = saveName(name);
      repaint();
      return saved;
    },
    repaint,
    key: NAME_STORAGE_KEY,
  };
}
