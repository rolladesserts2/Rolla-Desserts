import { onSnapshot, query, where } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';
import { galleryRef } from '../core/firestore.js';
import { officialVideoEmbedUrl } from '../core/video-embed.js';

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function ordered(items) {
  return [...items].sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0) || a.id.localeCompare(b.id));
}

function localizedCaption(item, lang) {
  return String(item.caption?.[lang] || item.caption?.en || '');
}

function openMediaDialog(item, lang) {
  const dialog = document.getElementById('chefWorkDialog');
  if (!dialog) return;
  const caption = localizedCaption(item, lang);
  const embedUrl = item.type === 'video' ? officialVideoEmbedUrl(item.videoUrl) : '';
  if (item.type === 'video' && !embedUrl) return;
  dialog.innerHTML = `
    <div class="chef-work-dialog__panel">
      <button class="chef-work-dialog__close" type="button" aria-label="${lang === 'ar' ? 'إغلاق' : 'Close'}">×</button>
      ${
        item.type === 'video'
          ? `<iframe src="${escapeHtml(embedUrl)}" title="${escapeHtml(caption)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`
          : `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(caption)}" />`
      }
      ${caption ? `<p dir="auto">${escapeHtml(caption)}</p>` : ''}
    </div>`;
  const closeButton = dialog.querySelector('.chef-work-dialog__close');
  closeButton.addEventListener('click', () => dialog.close());
  dialog.showModal();
  closeButton.focus();
}

function cardMarkup(item, lang) {
  const caption = localizedCaption(item, lang);
  if (item.type === 'video') {
    if (!officialVideoEmbedUrl(item.videoUrl)) return '';
    return `<button class="chef-work-card chef-work-card--video" type="button" data-chef-work-id="${escapeHtml(item.id)}" aria-label="${escapeHtml(caption || (lang === 'ar' ? 'تشغيل الفيديو' : 'Play video'))}">
      <span class="chef-work-card__play" aria-hidden="true">▶</span>
      <span class="chef-work-card__caption" dir="auto">${escapeHtml(caption)}</span>
    </button>`;
  }
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(String(item.image || ''))) return '';
  return `<button class="chef-work-card" type="button" data-chef-work-id="${escapeHtml(item.id)}" aria-label="${escapeHtml(caption || (lang === 'ar' ? 'عرض الصورة' : 'View photo'))}">
    <img src="${escapeHtml(item.image)}" alt="${escapeHtml(caption)}" loading="lazy" />
    ${caption ? `<span class="chef-work-card__caption" dir="auto">${escapeHtml(caption)}</span>` : ''}
  </button>`;
}

export function mountChefWork(section) {
  const grid = section?.querySelector('[data-chef-work-grid]');
  if (!section || !grid) return () => {};
  const lang = document.documentElement.lang.toLowerCase().startsWith('ar') ? 'ar' : 'en';
  const dialog = document.createElement('dialog');
  dialog.id = 'chefWorkDialog';
  dialog.className = 'chef-work-dialog';
  document.body.append(dialog);
  dialog.addEventListener('close', () => {
    dialog.innerHTML = '';
  });
  const closeOnBackdrop = (event) => {
    if (event.target === dialog) dialog.close();
  };
  dialog.addEventListener('click', closeOnBackdrop);

  const unsubscribe = onSnapshot(
    query(galleryRef, where('visible', '==', true)),
    (snapshot) => {
      const items = ordered(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
      grid.innerHTML = items.map((item) => cardMarkup(item, lang)).join('');
      grid.querySelectorAll('[data-chef-work-id]').forEach((button) => {
        button.addEventListener('click', () => {
          const item = items.find((entry) => entry.id === button.dataset.chefWorkId);
          if (item) openMediaDialog(item, lang);
        });
      });
      const hasItems = items.some((item) => cardMarkup(item, lang));
      section.hidden = !hasItems;
      /* The nav entry is on every page, so it is only shown while there is
         something to see: an empty "Chef's Work" link looked like a broken page. */
      document.querySelectorAll('a[href="#chefs-work"]').forEach((link) => {
        link.hidden = !hasItems;
        if (hasItems) link.removeAttribute('aria-hidden');
        else link.setAttribute('aria-hidden', 'true');
      });
    },
    () => {
      grid.innerHTML = `<p class="chef-work-error" role="status">${lang === 'ar' ? 'تعذّر تحميل أعمال الشيف.' : "Chef's Work could not be loaded."}</p>`;
      section.hidden = false;
    },
  );
  return () => {
    unsubscribe();
    dialog.remove();
  };
}

const section = document.querySelector('[data-chef-work]');
if (section) mountChefWork(section);
