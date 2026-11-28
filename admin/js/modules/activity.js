import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../../../js/store/firebase.js';
import { formatDate, t } from '../i18n-admin.js';
import { emptyState, errorState, esc, icon } from '../components/ui.js';
import { ACTIVITY_TYPES, filterActivityEntries } from './activity-utils.js';

export function mountActivity(root) {
  let entries = [];
  let loading = true;
  let loadError = null;
  let filter = 'all';
  let unsubscribe = null;
  let destroyed = false;

  function render() {
    if (loading) {
      root.innerHTML = `<div class="admin-skeleton" aria-label="${esc(t('common.loading'))}"></div>`;
      return;
    }
    if (loadError) {
      root.innerHTML = errorState({
        title: t('admin.activityPage.loadErrorTitle'),
        text: `${t('admin.activityPage.loadErrorText')}${loadError.code ? ` (${loadError.code})` : ''}`,
        actions: `<button class="admin-btn admin-btn--ghost" type="button" data-activity-retry>${esc(t('admin.retryLoad'))}</button>`,
      });
      root.querySelector('[data-activity-retry]')?.addEventListener('click', startListener);
      return;
    }
    const visible = filterActivityEntries(entries, filter);
    root.innerHTML = `
      <section class="admin-page-intro admin-activity__intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-history')} ${esc(t('admin.activityLogs'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.activityPage.intro'))}</p>
          <p class="admin-page-intro__meta">${esc(t('admin.activityPage.immutableNote'))}</p>
        </div>
        <label class="admin-field admin-activity__filter">
          <span class="admin-field__label">${esc(t('admin.activityPage.filterLabel'))}</span>
          <select class="admin-select" data-activity-filter>
            <option value="all"${filter === 'all' ? ' selected' : ''}>${esc(t('admin.activityPage.filterAll'))}</option>
            ${ACTIVITY_TYPES.map(({ value, label }) => `<option value="${esc(value)}"${filter === value ? ' selected' : ''}>${esc(t(`admin.activityPage.types.${label}`))}</option>`).join('')}
          </select>
        </label>
      </section>
      <section class="admin-section admin-activity__section">
        ${
          visible.length
            ? `<div class="admin-activity__list">${visible.map(entryMarkup).join('')}</div>`
            : emptyState({
                iconName: 'i-history',
                title: entries.length ? t('admin.activityPage.emptyFilterTitle') : t('admin.activityPage.emptyTitle'),
                text: entries.length ? t('admin.activityPage.emptyFilterText') : t('admin.activityPage.emptyText'),
              })
        }
      </section>`;
    root.querySelector('[data-activity-filter]')?.addEventListener('change', (event) => {
      filter = event.currentTarget.value;
      render();
    });
  }

  function entryMarkup(entry) {
    const type = ACTIVITY_TYPES.find((value) => value.value === entry.type);
    const label = type ? t(`admin.activityPage.types.${type.label}`) : t('admin.activityPage.unknownType');
    return `
      <article class="admin-activity-card">
        <div class="admin-activity-card__main">
          <div class="admin-activity-card__title">
            <span class="admin-activity-card__icon">${icon('i-history')}</span>
            <h2>${esc(label)}</h2>
          </div>
          <p class="admin-activity-card__description" dir="auto">${esc(entry.description || '')}</p>
          ${entry.targetId ? `<code class="admin-activity-card__target" dir="ltr">${esc(entry.targetId)}</code>` : ''}
        </div>
        <div class="admin-activity-card__meta">
          <strong>${esc(entry.actorName || t('admin.activityPage.unknownActor'))}</strong>
          <time>${esc(formatDate(entry.createdAt))}</time>
        </div>
      </article>`;
  }

  function startListener() {
    unsubscribe?.();
    loading = true;
    loadError = null;
    render();
    unsubscribe = onSnapshot(
      query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'), limit(200)),
      (snapshot) => {
        if (destroyed) return;
        entries = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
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
