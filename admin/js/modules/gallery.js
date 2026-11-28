import {
  doc,
  onSnapshot,
  query,
  updateDoc,
  writeBatch,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../../../js/store/firebase.js';
import { createDocument, deleteDocument, galleryRef, updateDocument } from '../../../js/core/firestore.js';
import { createProductImageDataUrl } from './product-image.js';
import { galleryFitsFirestoreDocument, normalizeVideoUrl, officialVideoEmbedUrl, orderedGallery } from './gallery-utils.js';
import { formatDate, getLocale, t } from '../i18n-admin.js';
import { emptyState, errorState, esc, icon, openDialog, showToast } from '../components/ui.js';
import { writeAdminActivity } from './activity-log.js';

export function mountGallery(root, { user } = {}) {
  let items = [];
  let loading = true;
  let loadError = null;
  let unsubscribe = null;
  let destroyed = false;

  function logChange(type, item, description) {
    return writeAdminActivity({ user, type, targetId: item.id, description });
  }

  function render() {
    if (loading) {
      root.innerHTML = `<div class="admin-skeleton" aria-label="${esc(t('common.loading'))}"></div>`;
      return;
    }
    if (loadError) {
      root.innerHTML = errorState({
        title: t('admin.galleryPage.loadErrorTitle'),
        text: `${t('admin.galleryPage.loadErrorText')}${loadError.code ? ` (${loadError.code})` : ''}`,
        actions: `<button class="admin-btn admin-btn--ghost" type="button" data-gallery-retry>${esc(t('admin.retryLoad'))}</button>`,
      });
      root.querySelector('[data-gallery-retry]')?.addEventListener('click', startListener);
      return;
    }
    root.innerHTML = `
      <section class="admin-page-intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-image')} ${esc(t('admin.navGallery'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.galleryPage.intro'))}</p>
          <p class="admin-page-intro__meta">${esc(t('admin.galleryPage.storedOnly'))}</p>
        </div>
        <button class="admin-btn admin-btn--primary admin-btn--sm" type="button" data-gallery-add>
          ${icon('i-edit')} ${esc(t('admin.galleryPage.add'))}
        </button>
      </section>
      <section class="admin-section admin-gallery__section">
        ${
          items.length
            ? `<div class="admin-gallery__grid">${orderedGallery(items).map(cardMarkup).join('')}</div>`
            : emptyState({
                iconName: 'i-image',
                title: t('admin.galleryPage.emptyTitle'),
                text: t('admin.galleryPage.emptyText'),
                actions: `<button class="admin-btn admin-btn--primary admin-btn--sm" type="button" data-gallery-add>${esc(t('admin.galleryPage.add'))}</button>`,
              })
        }
      </section>`;
    root.querySelectorAll('[data-gallery-add]').forEach((button) => button.addEventListener('click', () => openEditor()));
    root.querySelectorAll('[data-gallery-edit]').forEach((button) => {
      button.addEventListener('click', () => openEditor(items.find((item) => item.id === button.dataset.galleryEdit)));
    });
    root.querySelectorAll('[data-gallery-visible]').forEach((button) => {
      button.addEventListener('click', () => toggleVisibility(button.dataset.galleryVisible));
    });
    root.querySelectorAll('[data-gallery-delete]').forEach((button) => {
      button.addEventListener('click', () => removeItem(button.dataset.galleryDelete));
    });
    root.querySelectorAll('[data-gallery-move]').forEach((button) => {
      button.addEventListener('click', () => moveItem(button.dataset.galleryMove, Number(button.dataset.direction)));
    });
  }

  function cardMarkup(item, index, list) {
    const caption = item.caption?.[getLocale()] || item.caption?.en || '';
    const visible = item.visible !== false;
    const type = item.type === 'video' ? 'video' : 'photo';
    return `
      <article class="admin-gallery-card">
        ${
          type === 'photo'
            ? `<img class="admin-gallery-card__image" src="${esc(item.image || '')}" alt="${esc(caption)}" loading="lazy" />`
            : `<div class="admin-gallery-card__image admin-gallery-card__video" aria-label="${esc(t('admin.galleryPage.video'))}">▶</div>`
        }
        <div class="admin-gallery-card__body">
          <div class="admin-gallery-card__heading">
            <h2>${esc(caption || t('admin.galleryPage.untitled'))}</h2>
            <span class="admin-badge admin-badge--${visible ? 'accepted' : 'unknown'}">${esc(t(visible ? 'admin.galleryPage.visible' : 'admin.galleryPage.hidden'))}</span>
          </div>
          <p class="admin-gallery-card__date">${esc(t(type === 'video' ? 'admin.galleryPage.video' : 'admin.galleryPage.photo'))}</p>
          <p class="admin-gallery-card__caption" dir="auto">${esc(item.caption?.en || '')}<br /><span>${esc(item.caption?.ar || '')}</span></p>
          <p class="admin-gallery-card__date">${esc(formatDate(item.createdAt))}</p>
          <div class="admin-gallery-card__actions">
            <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-gallery-edit="${esc(item.id)}">${esc(t('admin.editProduct'))}</button>
            <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-gallery-visible="${esc(item.id)}">${esc(t(visible ? 'admin.galleryPage.hide' : 'admin.galleryPage.show'))}</button>
            <button class="admin-iconbtn" type="button" data-gallery-move="${esc(item.id)}" data-direction="-1" aria-label="${esc(t('admin.galleryPage.moveUp'))}"${index === 0 ? ' disabled' : ''}>${icon('i-arrow-up')}</button>
            <button class="admin-iconbtn" type="button" data-gallery-move="${esc(item.id)}" data-direction="1" aria-label="${esc(t('admin.galleryPage.moveDown'))}"${index === list.length - 1 ? ' disabled' : ''}>${icon('i-arrow-down')}</button>
            <button class="admin-iconbtn" type="button" data-gallery-delete="${esc(item.id)}" aria-label="${esc(t('admin.galleryPage.delete'))}">${icon('i-trash')}</button>
          </div>
        </div>
      </article>`;
  }

  function startListener() {
    unsubscribe?.();
    loading = true;
    loadError = null;
    render();
    unsubscribe = onSnapshot(
      query(galleryRef),
      (snapshot) => {
        if (destroyed) return;
        items = orderedGallery(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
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

  function openEditor(item = null) {
    const imageAtOpen = item?.image || '';
    let image = imageAtOpen;
    let processing = false;
    let taskId = 0;
    const initialType = item?.type === 'video' ? 'video' : 'photo';
    const formId = 'galleryEditorForm';
    const body = `
      <form id="${formId}" class="admin-gallery-form" novalidate>
        <label class="admin-field"><span class="admin-field__label">${esc(t('admin.galleryPage.type'))}</span><select class="admin-select" name="type" data-gallery-type><option value="photo"${initialType === 'photo' ? ' selected' : ''}>${esc(t('admin.galleryPage.photo'))}</option><option value="video"${initialType === 'video' ? ' selected' : ''}>${esc(t('admin.galleryPage.video'))}</option></select></label>
        <div data-gallery-photo-fields${initialType === 'video' ? ' hidden' : ''}>
        <div class="admin-gallery-upload" data-gallery-drop tabindex="0" role="group" aria-label="${esc(t('admin.galleryPage.uploadHint'))}">
          <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-gallery-upload>${esc(t('admin.catalog.uploadImage'))}</button>
          <span>${esc(t('admin.galleryPage.uploadHint'))}</span>
          <input class="admin-image-upload__input" type="file" accept="image/*" data-gallery-file tabindex="-1" aria-hidden="true" />
        </div>
        <div class="admin-image-preview" data-gallery-preview>${image ? `<img src="${esc(image)}" alt="" />` : `<span>${esc(t('admin.catalog.noImage'))}</span>`}</div>
        </div>
        <label class="admin-field" data-gallery-video-fields${initialType === 'photo' ? ' hidden' : ''}><span class="admin-field__label">${esc(t('admin.galleryPage.videoUrl'))}</span><input class="admin-input" name="videoUrl" type="url" inputmode="url" placeholder="https://www.youtube.com/watch?v=..." value="${esc(item?.videoUrl || '')}" /></label>
        <label class="admin-field"><span class="admin-field__label">${esc(t('admin.catalog.nameEn'))}</span><input class="admin-input" name="captionEn" maxlength="120" required value="${esc(item?.caption?.en || '')}" /></label>
        <label class="admin-field"><span class="admin-field__label">${esc(t('admin.catalog.nameAr'))}</span><input class="admin-input" name="captionAr" maxlength="120" required dir="rtl" value="${esc(item?.caption?.ar || '')}" /></label>
        <p class="admin-alert admin-alert--error" data-gallery-error role="alert" hidden></p>
      </form>`;
    const close = openDialog({
      title: item ? t('admin.galleryPage.edit') : t('admin.galleryPage.add'),
      bodyHtml: body,
      footerHtml: `<button class="admin-btn admin-btn--ghost" type="button" data-dialog-close>${esc(t('admin.cancel'))}</button><button class="admin-btn admin-btn--primary" type="submit" form="${formId}" data-gallery-save>${esc(t('admin.save'))}</button>`,
      className: 'admin-modal--gallery',
    });
    const form = document.getElementById(formId);
    const fileInput = form.querySelector('[data-gallery-file]');
    const drop = form.querySelector('[data-gallery-drop]');
    const preview = form.querySelector('[data-gallery-preview]');
    const errorEl = form.querySelector('[data-gallery-error]');
    const saveButton = document.querySelector('[data-gallery-save]');
    const typeSelect = form.querySelector('[data-gallery-type]');
    const photoFields = form.querySelector('[data-gallery-photo-fields]');
    const videoFields = form.querySelector('[data-gallery-video-fields]');
    const videoInput = form.elements.namedItem('videoUrl');
    typeSelect.addEventListener('change', () => {
      const photoSelected = typeSelect.value === 'photo';
      photoFields.hidden = !photoSelected;
      videoFields.hidden = photoSelected;
      if (photoSelected) image = imageAtOpen || image;
    });
    const paint = () => {
      preview.innerHTML = image ? `<img src="${esc(image)}" alt="" />` : `<span>${esc(t('admin.catalog.noImage'))}</span>`;
    };
    const processImage = async (file) => {
      if (!file) return;
      const currentTask = ++taskId;
      processing = true;
      saveButton.disabled = true;
      errorEl.hidden = true;
      try {
        image = await createProductImageDataUrl(file);
        if (currentTask === taskId) paint();
      } catch {
        if (currentTask === taskId) {
          errorEl.textContent = t('admin.galleryPage.imageError');
          errorEl.hidden = false;
        }
      } finally {
        if (currentTask === taskId) {
          processing = false;
          saveButton.disabled = false;
        }
      }
    };
    form.querySelector('[data-gallery-upload]').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      processImage(fileInput.files?.[0]);
      fileInput.value = '';
    });
    drop.addEventListener('dragover', (event) => {
      event.preventDefault();
      drop.classList.add('is-dragging');
    });
    drop.addEventListener('dragleave', (event) => {
      if (!drop.contains(event.relatedTarget)) drop.classList.remove('is-dragging');
    });
    drop.addEventListener('drop', (event) => {
      event.preventDefault();
      drop.classList.remove('is-dragging');
      processImage(event.dataTransfer?.files?.[0]);
    });
    form.addEventListener('paste', (event) => {
      const itemToPaste = Array.from(event.clipboardData?.items || []).find((entry) => entry.type.startsWith('image/'));
      const file = itemToPaste?.getAsFile();
      if (file) {
        event.preventDefault();
        processImage(file);
      }
    });
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (processing) return;
      const caption = {
        en: String(new FormData(form).get('captionEn') || '').trim(),
        ar: String(new FormData(form).get('captionAr') || '').trim(),
      };
      const type = typeSelect.value === 'video' ? 'video' : 'photo';
      const videoUrl = normalizeVideoUrl(videoInput.value);
      const validVideo = type === 'video' && officialVideoEmbedUrl(videoUrl);
      if ((type === 'photo' && !image) || (type === 'video' && !videoUrl) || !caption.en || !caption.ar) {
        errorEl.textContent = t('admin.galleryPage.required');
        errorEl.hidden = false;
        return;
      }
      if (type === 'video' && !validVideo) {
        errorEl.textContent = t('admin.galleryPage.invalidVideoUrl');
        errorEl.hidden = false;
        return;
      }
      const payload = {
        type,
        image: type === 'photo' ? image : '',
        videoUrl: type === 'video' ? videoUrl : '',
        caption,
        visible: item?.visible !== false,
        sortOrder: item?.sortOrder ?? items.length,
      };
      if (!galleryFitsFirestoreDocument(item, payload, item?.id)) {
        errorEl.textContent = t('admin.galleryPage.imageTooLarge');
        errorEl.hidden = false;
        return;
      }
      saveButton.disabled = true;
      try {
        const id = item
          ? await updateDocument(galleryRef, item.id, payload).then(() => item.id)
          : await createDocument(galleryRef, payload);
        close();
        try {
          await logChange(item ? 'gallery.edited' : 'gallery.created', { id }, caption.en);
          showToast(t('admin.galleryPage.saved'));
        } catch (error) {
          showToast(`${t('admin.galleryPage.savedLogError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
        }
      } catch (error) {
        errorEl.textContent = `${t('admin.galleryPage.saveError')}${error?.code ? ` (${error.code})` : ''}`;
        errorEl.hidden = false;
      } finally {
        saveButton.disabled = false;
      }
    });
  }

  async function toggleVisibility(id) {
    const item = items.find((entry) => entry.id === id);
    if (!item) return;
    const visible = item.visible === false;
    try {
      await updateDocument(galleryRef, id, {
        type: item.type === 'video' ? 'video' : 'photo',
        image: item.type === 'video' ? '' : item.image || '',
        videoUrl: item.type === 'video' ? item.videoUrl || '' : '',
        visible,
      });
      try {
        await logChange('gallery.visibilityChanged', item, visible ? 'visible' : 'hidden');
        showToast(t('admin.galleryPage.saved'));
      } catch (error) {
        showToast(`${t('admin.galleryPage.savedLogError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
      }
    } catch (error) {
      showToast(`${t('admin.galleryPage.saveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    }
  }

  async function moveItem(id, direction) {
    const sorted = orderedGallery(items);
    const index = sorted.findIndex((entry) => entry.id === id);
    const other = sorted[index + direction];
    if (index < 0 || !other) return;
    const batch = writeBatch(db);
    const schema = (item) => ({
      type: item.type === 'video' ? 'video' : 'photo',
      image: item.type === 'video' ? '' : item.image || '',
      videoUrl: item.type === 'video' ? item.videoUrl || '' : '',
    });
    batch.update(doc(galleryRef, id), { ...schema(sorted[index]), sortOrder: index + direction });
    batch.update(doc(galleryRef, other.id), { ...schema(other), sortOrder: index });
    try {
      await batch.commit();
      try {
        await logChange('gallery.reordered', sorted[index], 'reordered');
        showToast(t('admin.galleryPage.saved'));
      } catch (error) {
        showToast(`${t('admin.galleryPage.savedLogError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
      }
    } catch (error) {
      showToast(`${t('admin.galleryPage.saveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    }
  }

  async function removeItem(id) {
    const item = items.find((entry) => entry.id === id);
    if (!item || !window.confirm(t('admin.galleryPage.deleteConfirm'))) return;
    try {
      await deleteDocument(galleryRef, id);
      try {
        await logChange('gallery.deleted', item, item.caption?.en || item.id);
        showToast(t('admin.galleryPage.saved'));
      } catch (error) {
        showToast(`${t('admin.galleryPage.savedLogError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
      }
    } catch (error) {
      showToast(`${t('admin.galleryPage.deleteError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    }
  }

  startListener();
  return {
    destroy() {
      destroyed = true;
      unsubscribe?.();
    },
  };
}
