/**
 * ROLLA DESSERTS — customer photos (dashboard).
 *
 * The family adds the order photos customers send on WhatsApp, and decides
 * which of them appear on the public "صور العملاء" page. Everything lives in
 * one settings document that the site can already read, so nothing here needs
 * a new Firestore rule.
 */

import {
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { customerPhotosDocRef } from '../../../js/core/firestore.js';
import {
  PHOTO_LIMITS,
  addPhoto,
  canAddPhoto,
  createPhotoDataUrl,
  normalizeCaption,
  photoId,
  photosForStorage,
  photosTotalBytes,
  removePhoto,
  setPhotoVisibility,
  storedPhotos,
  validatePhotoFile,
} from '../../../js/core/customer-photos.js';
import { formatDate, t } from '../i18n-admin.js';
import { emptyState, errorState, esc, icon, showToast } from '../components/ui.js';

const ERROR_KEYS = {
  'photo.unsupported': 'admin.photosPage.errorUnsupported',
  'photo.empty': 'admin.photosPage.errorUnsupported',
  'photo.tooLarge': 'admin.photosPage.errorTooLarge',
  'photo.tooLargeAfterResize': 'admin.photosPage.errorTooLarge',
  'photo.wallFull': 'admin.photosPage.errorWallFull',
  'photo.wallTooBig': 'admin.photosPage.errorWallTooBig',
};

export function mountPhotos(root, { user, canModerate = false } = {}) {
  let photos = [];
  let loading = true;
  let loadError = null;
  let busy = false;
  let unsubscribe = null;
  let destroyed = false;

  function render() {
    if (loading) {
      root.innerHTML = `<div class="admin-skeleton" aria-label="${esc(t('common.loading'))}"></div>`;
      return;
    }
    if (loadError) {
      root.innerHTML = errorState({
        title: t('admin.photosPage.loadErrorTitle'),
        text: `${t('admin.photosPage.loadErrorText')}${loadError.code ? ` (${loadError.code})` : ''}`,
        actions: `<button class="admin-btn admin-btn--ghost" type="button" data-photos-retry>${esc(t('admin.retryLoad'))}</button>`,
      });
      root.querySelector('[data-photos-retry]')?.addEventListener('click', startListener);
      return;
    }

    const totalKb = Math.round(photosTotalBytes(photos) / 1024);
    root.innerHTML = `
      <section class="admin-page-intro admin-photos__intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-image')} ${esc(t('admin.photos'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.photosPage.intro'))}</p>
          <p class="admin-page-intro__meta">${esc(
            t('admin.photosPage.budget', {
              count: photos.length,
              max: PHOTO_LIMITS.maxPhotos,
              kb: totalKb,
            }),
          )}</p>
          ${canModerate ? '' : `<p class="admin-page-intro__meta">${esc(t('admin.photosPage.readOnly'))}</p>`}
        </div>
        ${
          canModerate
            ? `<button class="admin-btn admin-btn--primary" type="button" data-photos-add${busy ? ' disabled' : ''}>${esc(t('admin.photosPage.add'))}</button>
               <input class="admin-image-upload__input" type="file" accept="image/*" multiple data-photos-file tabindex="-1" aria-hidden="true" />`
            : ''
        }
      </section>
      <section class="admin-section admin-photos__section" data-photos-results></section>`;

    root.querySelector('[data-photos-add]')?.addEventListener('click', () => {
      root.querySelector('[data-photos-file]')?.click();
    });
    root.querySelector('[data-photos-file]')?.addEventListener('change', handleFiles);

    renderResults();
  }

  function renderResults() {
    const results = root.querySelector('[data-photos-results]');
    if (!results) return;
    results.innerHTML = photos.length
      ? `<div class="admin-photos__grid">${photos.map(photoCard).join('')}</div>`
      : emptyState({
          iconName: 'i-image',
          title: t('admin.photosPage.emptyTitle'),
          text: t('admin.photosPage.emptyText'),
        });

    results.querySelectorAll('[data-photo-visible]').forEach((button) => {
      button.addEventListener('click', () => toggleVisibility(button.dataset.photoVisible));
    });
    results.querySelectorAll('[data-photo-delete]').forEach((button) => {
      button.addEventListener('click', () => deletePhoto(button.dataset.photoDelete));
    });
    results.querySelectorAll('[data-photo-caption]').forEach((input) => {
      input.addEventListener('change', () => saveCaption(input.dataset.photoCaption, input.value));
    });
  }

  function photoCard(photo) {
    const visible = photo.visible !== false;
    const caption = photo.caption?.ar || photo.caption?.en || '';
    return `
      <article class="admin-photo-card">
        <img class="admin-photo-card__img" src="${photo.image}" alt="${esc(caption || t('admin.photosPage.photoAlt'))}" loading="lazy" />
        <div class="admin-photo-card__body">
          <header class="admin-photo-card__head">
            <span class="admin-badge admin-badge--${visible ? 'accepted' : 'unknown'}">${esc(
              t(visible ? 'admin.photosPage.visible' : 'admin.photosPage.hidden'),
            )}</span>
            <time class="admin-photo-card__date">${esc(formatDate(photo.createdAt))}</time>
          </header>
          ${
            canModerate
              ? `<label class="admin-field">
                   <span class="admin-field__label">${esc(t('admin.photosPage.captionLabel'))}</span>
                   <input class="admin-input" type="text" maxlength="${PHOTO_LIMITS.maxCaptionLength}" value="${esc(caption)}" data-photo-caption="${esc(photo.id)}" />
                 </label>`
              : caption
                ? `<p class="admin-photo-card__caption">${esc(caption)}</p>`
                : ''
          }
          ${
            canModerate
              ? `<div class="admin-photo-card__actions">
                   <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-photo-visible="${esc(photo.id)}">${esc(
                     t(visible ? 'admin.photosPage.hide' : 'admin.photosPage.show'),
                   )}</button>
                   <button class="admin-iconbtn" type="button" data-photo-delete="${esc(photo.id)}" aria-label="${esc(t('admin.photosPage.delete'))}">${icon('i-trash')}</button>
                 </div>`
              : ''
          }
        </div>
      </article>`;
  }

  async function save(next, messageKey) {
    await setDoc(
      customerPhotosDocRef,
      { photos: photosForStorage(next), updatedAt: serverTimestamp() },
      { merge: true },
    );
    showToast(t(messageKey));
  }

  async function handleFiles(event) {
    const input = event.currentTarget;
    const files = Array.from(input.files || []);
    input.value = '';
    if (!files.length || busy) return;

    busy = true;
    let next = photos;
    let added = 0;
    try {
      for (const file of files) {
        const invalid = validatePhotoFile(file);
        if (invalid) {
          showToast(t(ERROR_KEYS[invalid] || 'admin.photosPage.errorUnsupported'), 'error');
          continue;
        }
        let image;
        try {
          image = await createPhotoDataUrl(file);
        } catch (error) {
          showToast(t(ERROR_KEYS[String(error?.message)] || 'admin.photosPage.errorTooLarge'), 'error');
          continue;
        }
        const fit = canAddPhoto(next, image.length);
        if (!fit.ok) {
          showToast(t(ERROR_KEYS[fit.reason] || 'admin.photosPage.errorWallTooBig'), 'error');
          break;
        }
        next = addPhoto(next, {
          id: photoId(Date.now() + added),
          image,
          caption: { en: '', ar: '' },
          visible: true,
          createdAt: new Date().toISOString(),
        });
        added += 1;
      }
      if (added) await save(next, 'admin.photosPage.added');
    } catch (error) {
      showToast(`${t('admin.photosPage.saveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      busy = false;
      render();
    }
  }

  async function toggleVisibility(id) {
    if (!canModerate || busy) return;
    const photo = photos.find((entry) => entry.id === id);
    if (!photo) return;
    busy = true;
    try {
      await save(setPhotoVisibility(photos, id, photo.visible === false), 'admin.photosPage.saved');
    } catch (error) {
      showToast(`${t('admin.photosPage.saveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      busy = false;
      render();
    }
  }

  async function deletePhoto(id) {
    if (!canModerate || busy) return;
    if (!window.confirm(t('admin.photosPage.deleteConfirm'))) return;
    busy = true;
    try {
      await save(removePhoto(photos, id), 'admin.photosPage.deleted');
    } catch (error) {
      showToast(`${t('admin.photosPage.saveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      busy = false;
      render();
    }
  }

  async function saveCaption(id, value) {
    if (!canModerate || busy) return;
    const caption = normalizeCaption(value);
    const current = photos.find((entry) => entry.id === id);
    if (!current) return;
    const next = photos.map((entry) =>
      entry.id === id ? { ...entry, caption: { en: caption, ar: caption } } : entry,
    );
    busy = true;
    try {
      await save(next, 'admin.photosPage.saved');
    } catch (error) {
      showToast(`${t('admin.photosPage.saveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      busy = false;
      render();
    }
  }

  function startListener() {
    unsubscribe?.();
    loading = true;
    loadError = null;
    render();
    unsubscribe = onSnapshot(
      customerPhotosDocRef,
      (snapshot) => {
        if (destroyed) return;
        const stored = snapshot.exists() ? snapshot.data()?.photos : [];
        photos = storedPhotos(stored);
        loading = false;
        loadError = null;
        render();
      },
      (error) => {
        if (destroyed) return;
        loading = false;
        loadError = error;
        render();
      },
    );
  }

  startListener();
  return {
    destroy() {
      destroyed = true;
      unsubscribe?.();
    },
  };
}
