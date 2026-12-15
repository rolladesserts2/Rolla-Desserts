import { doc, getDoc, serverTimestamp, setDoc } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../../../js/store/firebase.js';
import {
  DEFAULT_STORE_SETTINGS,
  WEEKDAYS,
  normalizeStoreSettings,
  validateStoreSettings,
} from '../../../js/store/settings-utils.js';
import { t } from '../i18n-admin.js';
import { errorState, esc, icon, showToast } from '../components/ui.js';
import { CACHE_VERSION_KEY, clearSiteCaches } from '../../../js/core/site-cache.js';
import { writeAdminActivity } from './activity-log.js';
import { mountManagerNotes } from './manager-notes.js';

const SETTINGS_REF = doc(db, 'storeSettings', 'site');
const LOCALE_FIELDS = [
  ['business.name', 'admin.settingsPage.shopName'],
  ['business.tagline', 'admin.settingsPage.tagline'],
  ['business.address', 'admin.settingsPage.address'],
  ['delivery.areasNote', 'admin.settingsPage.deliveryAreas'],
];

function field(name, labelKey, value, type = 'text', attrs = '') {
  return `
    <label class="admin-field admin-settings__field">
      <span class="admin-field__label" data-i18n="${labelKey}">${esc(t(labelKey))}</span>
      <input class="admin-input" type="${type}" name="${name}" value="${esc(value)}" ${attrs} />
    </label>`;
}

function localizedFields(settings) {
  return LOCALE_FIELDS.map(([path, label]) => {
    const value = path.split('.').reduce((entry, key) => entry[key], settings);
    return [path, `
      <div class="admin-settings__localized">
        ${field(`${path}.en`, `${label}En`, value.en, 'text', 'dir="ltr"')}
        ${field(`${path}.ar`, `${label}Ar`, value.ar, 'text', 'dir="rtl"')}
      </div>`];
  });
}

function section(titleKey, content, iconName = 'i-settings') {
  return `
    <section class="admin-section admin-settings__section">
      <div class="admin-section__head">
        <h2 class="admin-section__title">
          ${icon(iconName)} <span data-i18n="${titleKey}">${esc(t(titleKey))}</span>
        </h2>
      </div>
      <div class="admin-settings__grid">${content}</div>
    </section>`;
}

function settingsMarkup(settings) {
  const business = settings.business;
  const delivery = settings.delivery;
  const social = settings.social;
  const localized = Object.fromEntries(localizedFields(settings));
  const businessContent = `
    ${localized['business.name']}
    ${localized['business.tagline']}
    ${field('business.phone', 'admin.settingsPage.phone', business.phone, 'tel', 'autocomplete="tel"')}
    ${field('business.whatsapp', 'admin.settingsPage.whatsapp', business.whatsapp, 'text', 'inputmode="url" dir="ltr"')}
    ${field('business.email', 'admin.settingsPage.email', business.email, 'email', 'autocomplete="email"')}
    ${localized['business.address']}
    ${field('business.mapsUrl', 'admin.settingsPage.mapsUrl', business.mapsUrl, 'url', 'inputmode="url"')}`;
  const hoursContent = `<div class="admin-settings__hours-grid">${WEEKDAYS.map((day) => {
    const daySettings = settings.openingHours[day];
    return `
      <div class="admin-settings__hours-row">
        <strong data-i18n="admin.settingsPage.days.${day}">${esc(t(`admin.settingsPage.days.${day}`))}</strong>
        <label class="admin-field">
          <span class="admin-field__label" data-i18n="admin.settingsPage.open">${esc(t('admin.settingsPage.open'))}</span>
          <input class="admin-input" type="time" name="openingHours.${day}.open" value="${esc(daySettings.open)}" ${daySettings.closed ? 'disabled' : ''} />
        </label>
        <label class="admin-field">
          <span class="admin-field__label" data-i18n="admin.settingsPage.close">${esc(t('admin.settingsPage.close'))}</span>
          <input class="admin-input" type="time" name="openingHours.${day}.close" value="${esc(daySettings.close)}" ${daySettings.closed ? 'disabled' : ''} />
        </label>
        <label class="admin-settings__closed">
          <input type="checkbox" name="openingHours.${day}.closed" ${daySettings.closed ? 'checked' : ''} />
          <span data-i18n="admin.settingsPage.closed">${esc(t('admin.settingsPage.closed'))}</span>
        </label>
      </div>`;
  }).join('')}</div>`;
  const deliveryContent = `
    ${field('delivery.fee', 'admin.settingsPage.deliveryFee', delivery.fee, 'number', 'min="0" step="0.01" inputmode="decimal"')}
    ${field('delivery.minimumOrder', 'admin.settingsPage.minimumOrder', delivery.minimumOrder, 'number', 'min="0" step="0.01" inputmode="decimal"')}
    ${localized['delivery.areasNote']}
    <label class="admin-settings__switch">
      <input type="checkbox" name="delivery.acceptingOrders" ${delivery.acceptingOrders ? 'checked' : ''} />
      <span data-i18n="admin.settingsPage.acceptingOrders">${esc(t('admin.settingsPage.acceptingOrders'))}</span>
    </label>`;
  const socialContent = `
    ${field('social.instagram', 'admin.settingsPage.instagram', social.instagram, 'url', 'inputmode="url"')}
    ${field('social.facebook', 'admin.settingsPage.facebook', social.facebook, 'url', 'inputmode="url"')}
    ${field('social.tiktok', 'admin.settingsPage.tiktok', social.tiktok, 'url', 'inputmode="url"')}`;

  return `
    <form class="admin-settings" data-settings-form novalidate>
      ${section('admin.settingsPage.businessInfo', businessContent, 'i-users')}
      ${section('admin.settingsPage.openingHours', hoursContent, 'i-history')}
      ${section('admin.settingsPage.delivery', deliveryContent, 'i-pin')}
      ${section('admin.settingsPage.socialLinks', socialContent, 'i-external')}
      <p class="admin-alert admin-alert--warning" data-settings-unsaved data-i18n="admin.settingsPage.unsavedChanges" hidden role="status">
        ${esc(t('admin.settingsPage.unsavedChanges'))}
      </p>
      <p class="admin-alert admin-alert--error" data-settings-error hidden role="alert"></p>
      <p class="admin-alert admin-settings__success" data-settings-success hidden role="status"></p>
      <div class="admin-settings__actions">
        <button class="admin-btn admin-btn--primary" type="submit" data-settings-save>
          <span data-i18n="admin.settingsPage.saveSettings">${esc(t('admin.settingsPage.saveSettings'))}</span>
        </button>
      </div>
    </form>
    ${cacheSection()}
    <div data-manager-notes></div>`;
}

/**
 * One press clears the cached copy of the whole site on every device. The
 * version number is written to storeSettings/site, which the storefront already
 * reads, so no rules change is needed.
 */
function cacheSection() {
  return `
    <div class="admin-settings admin-cache">
      <section class="admin-settings__section">
        <div class="admin-section__head">
          <h2 class="admin-section__title">
            ${icon('i-history')} <span data-i18n="admin.settingsPage.cacheTitle">${esc(t('admin.settingsPage.cacheTitle'))}</span>
          </h2>
        </div>
        <div class="admin-settings__grid">
          <p class="admin-cache__body" data-i18n="admin.settingsPage.cacheBody">${esc(t('admin.settingsPage.cacheBody'))}</p>
          <button class="admin-btn admin-btn--primary admin-cache__button" type="button" data-cache-clear>
            <span data-i18n="admin.settingsPage.cacheButton">${esc(t('admin.settingsPage.cacheButton'))}</span>
          </button>
          <div class="admin-cache__confirm" data-cache-confirm hidden>
            <p class="admin-cache__body" data-i18n="admin.settingsPage.cacheConfirm">${esc(t('admin.settingsPage.cacheConfirm'))}</p>
            <button class="admin-btn admin-btn--primary" type="button" data-cache-yes>
              <span data-i18n="admin.settingsPage.cacheButton">${esc(t('admin.settingsPage.cacheButton'))}</span>
            </button>
            <button class="admin-btn admin-btn--ghost" type="button" data-cache-no data-i18n="common.cancel">${esc(t('common.cancel'))}</button>
          </div>
          <p class="admin-alert admin-settings__success admin-cache__status" data-cache-status hidden role="status"></p>
        </div>
      </section>
    </div>`;
}

function inputValue(form, name) {
  return String(new FormData(form).get(name) || '').trim();
}

function collectSettings(form) {
  const settings = normalizeStoreSettings(DEFAULT_STORE_SETTINGS);
  for (const [path] of LOCALE_FIELDS) {
    const value = settings;
    const keys = path.split('.');
    const target = keys.slice(0, -1).reduce((entry, key) => entry[key], value);
    target[keys[keys.length - 1]] = {
      en: inputValue(form, `${path}.en`),
      ar: inputValue(form, `${path}.ar`),
    };
  }
  for (const name of ['phone', 'whatsapp', 'email', 'mapsUrl']) {
    settings.business[name] = inputValue(form, `business.${name}`);
  }
  for (const name of ['instagram', 'facebook', 'tiktok']) {
    settings.social[name] = inputValue(form, `social.${name}`);
  }
  for (const name of ['fee', 'minimumOrder']) {
    const value = inputValue(form, `delivery.${name}`);
    settings.delivery[name] = value === '' ? 0 : Number(value);
  }
  settings.delivery.areasNote = {
    en: inputValue(form, 'delivery.areasNote.en'),
    ar: inputValue(form, 'delivery.areasNote.ar'),
  };
  settings.delivery.acceptingOrders = form.elements['delivery.acceptingOrders'].checked;
  for (const day of WEEKDAYS) {
    settings.openingHours[day] = {
      open: inputValue(form, `openingHours.${day}.open`),
      close: inputValue(form, `openingHours.${day}.close`),
      closed: form.elements[`openingHours.${day}.closed`].checked,
    };
  }
  return settings;
}

function validationMessage(errors) {
  if (Object.values(errors).includes('phone')) return t('admin.settingsPage.validationPhone');
  if (Object.values(errors).includes('email')) return t('admin.settingsPage.validationEmail');
  if (Object.values(errors).includes('url')) return t('admin.settingsPage.validationUrl');
  if (Object.values(errors).includes('hours')) return t('admin.settingsPage.validationHours');
  return t('admin.settingsPage.validationNumber');
}

export function mountSettings(root, { user } = {}) {
  let savedSettings = null;
  let loading = false;
  let destroyed = false;
  let form = null;
  let notes = null;
  let changed = false;
  let feedbackKey = '';
  let feedbackCode = '';
  let validationErrors = null;

  function setDirty(value) {
    changed = value;
    root.querySelector('[data-settings-unsaved]')?.toggleAttribute('hidden', !value);
  }

  function renderError(error) {
    root.innerHTML = errorState({
      iconName: 'i-alert',
      title: t('admin.settingsPage.loadErrorTitle'),
      text: `${t('admin.settingsPage.loadErrorText')}${error?.code ? ` (${error.code})` : ''}`,
      actions: `<button class="admin-btn admin-btn--ghost" type="button" data-settings-retry>${esc(t('admin.settingsPage.retry'))}</button>`,
    });
    root.querySelector('[data-settings-retry]')?.addEventListener('click', load);
  }

  async function load() {
    if (loading) return;
    loading = true;
    root.innerHTML = `<div class="admin-skeleton" aria-label="${esc(t('common.loading'))}"></div>`;
    try {
      const snapshot = await getDoc(SETTINGS_REF);
      if (destroyed) return;
      savedSettings = normalizeStoreSettings(snapshot.exists() ? snapshot.data()?.settings : {});
      root.innerHTML = settingsMarkup(savedSettings);
      form = root.querySelector('[data-settings-form]');
      bindForm();
      bindCache();
      notes?.destroy?.();
      notes = mountManagerNotes(root.querySelector('[data-manager-notes]'), { user });
    } catch (error) {
      if (!destroyed) renderError(error);
    } finally {
      loading = false;
    }
  }

  function bindForm() {
    form.addEventListener('input', () => {
      setDirty(JSON.stringify(collectSettings(form)) !== JSON.stringify(savedSettings));
      feedbackKey = '';
      feedbackCode = '';
      validationErrors = null;
      root.querySelector('[data-settings-error]').hidden = true;
      root.querySelector('[data-settings-success]').hidden = true;
    });
    form.addEventListener('change', (event) => {
      const closed = event.target.name?.match(/^openingHours\.(\w+)\.closed$/);
      if (closed) {
        const disabled = event.target.checked;
        for (const type of ['open', 'close']) {
          form.elements[`openingHours.${closed[1]}.${type}`].disabled = disabled;
        }
      }
      setDirty(JSON.stringify(collectSettings(form)) !== JSON.stringify(savedSettings));
    });
    form.addEventListener('submit', save);
  }

  function bindCache() {
    const button = root.querySelector('[data-cache-clear]');
    const status = root.querySelector('[data-cache-status]');
    if (!button) return;

    const confirmBox = root.querySelector('[data-cache-confirm]');
    const yes = root.querySelector('[data-cache-yes]');
    const no = root.querySelector('[data-cache-no]');

    /* The confirmation is in the page, not a browser dialog: a native confirm is
       suppressed in some installed and embedded browsers, which made the button
       look like it did nothing at all. */
    button.addEventListener('click', () => {
      if (!confirmBox) return;
      confirmBox.hidden = false;
      button.hidden = true;
      yes?.focus();
    });
    no?.addEventListener('click', () => {
      if (confirmBox) confirmBox.hidden = true;
      button.hidden = false;
    });

    async function clearCache() {
      if (confirmBox) confirmBox.hidden = true;
      button.hidden = false;
      button.disabled = true;
      try {
        const version = Date.now();
        await setDoc(
          SETTINGS_REF,
          {
            cacheVersion: version,
            cacheClearedAt: serverTimestamp(),
            cacheClearedBy: user?.uid || null,
          },
          { merge: true },
        );
        try {
          localStorage.setItem(CACHE_VERSION_KEY, String(version));
        } catch {
          /* a private-mode browser can refuse storage; the write above still counts */
        }
        await clearSiteCaches();
        if (status) {
          status.textContent = t('admin.settingsPage.cacheDone');
          status.hidden = false;
        }
        showToast(t('admin.settingsPage.cacheDone'), 'success');
        try {
          await writeAdminActivity({
            user,
            type: 'settings.saved',
            targetId: 'site',
            description: t('admin.activityPage.cacheClearedDescription'),
          });
        } catch {
          /* the purge already went through */
        }
      } catch (error) {
        if (status) {
          status.textContent = `${t('admin.settingsPage.cacheError')}${error?.code ? ` (${error.code})` : ''}`;
          status.hidden = false;
        }
      } finally {
        button.disabled = false;
      }
    }

    yes?.addEventListener('click', clearCache);
  }

  async function save(event) {
    event.preventDefault();
    if (!form) return;

    const next = collectSettings(form);
    const errors = validateStoreSettings(next);
    const errorEl = root.querySelector('[data-settings-error]');
    if (Object.keys(errors).length) {
      validationErrors = errors;
      errorEl.textContent = validationMessage(errors);
      errorEl.hidden = false;
      form.querySelector(`[name="${CSS.escape(Object.keys(errors)[0])}"]`)?.focus();
      return;
    }

    const saveButton = root.querySelector('[data-settings-save]');
    const controls = Array.from(form.elements);
    const disabledStates = controls.map((control) => control.disabled);
    controls.forEach((control) => {
      control.disabled = true;
    });
    saveButton.disabled = true;
    try {
      await setDoc(
        SETTINGS_REF,
        {
          settings: next,
          updatedBy: user?.uid || null,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      try {
        await writeAdminActivity({
          user,
          type: 'settings.saved',
          targetId: 'site',
          description: t('admin.activityPage.settingsDescription'),
        });
      } catch (activityError) {
        showToast(`${t('admin.activityPage.writeError')}${activityError?.code ? ` (${activityError.code})` : ''}`, 'error');
      }
      savedSettings = next;
      setDirty(false);
      const success = root.querySelector('[data-settings-success]');
      success.textContent = t('admin.settingsPage.saved');
      success.hidden = false;
      feedbackKey = '';
      feedbackCode = '';
      validationErrors = null;
    } catch (error) {
      feedbackKey = 'admin.settingsPage.saveError';
      feedbackCode = error?.code || '';
      errorEl.textContent = `${t(feedbackKey)}${feedbackCode ? ` (${feedbackCode})` : ''}`;
      errorEl.hidden = false;
    } finally {
      controls.forEach((control, index) => {
        control.disabled = disabledStates[index];
      });
    }
  }

  function relabel() {
    const errorEl = root.querySelector('[data-settings-error]');
    if (errorEl && !errorEl.hidden) {
      errorEl.textContent = validationErrors
        ? validationMessage(validationErrors)
        : `${t(feedbackKey)}${feedbackCode ? ` (${feedbackCode})` : ''}`;
    }
    const success = root.querySelector('[data-settings-success]');
    if (success && !success.hidden) success.textContent = t('admin.settingsPage.saved');
    notes?.relabel?.();
  }

  function canLeave() {
    return !changed || window.confirm(t('admin.settingsPage.unsavedConfirm'));
  }

  function beforeUnload(event) {
    if (!changed) return;
    event.preventDefault();
    event.returnValue = '';
  }

  window.addEventListener('beforeunload', beforeUnload);
  load();

  return {
    canLeave,
    relabel,
    destroy() {
      destroyed = true;
      notes?.destroy?.();
      notes = null;
      window.removeEventListener('beforeunload', beforeUnload);
    },
  };
}
