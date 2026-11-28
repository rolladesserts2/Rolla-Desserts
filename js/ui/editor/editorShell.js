/**
 * ROLLA DESSERTS — Editor Shell
 *
 * Entry point for the in-place visual editor. Initializes the sidebar,
 * tab switching, mode toggle, and top-bar actions (Save, Publish, Discard, Undo, Redo).
 */

import { initI18n, t, getLang } from '../../store/i18n.js';
import { loadDraftContent, saveDraft, publishContent } from '../../store/content.js';
import { watchAuth, isOwner, currentUser } from '../../store/auth.js';
import { initBlocksPanel } from './blocksPanel.js';
import { initCustomizePanel } from './customizePanel.js';
import { initThemePanel } from './themePanel.js';
import { initSelectionOverlay } from './selectionOverlay.js';
import { initHistory } from './history.js';
import { initAutosave } from './autosave.js';
import { generateEditId } from './utils.js';

let editMode = false;
let ownerUser = null;
let content = null;
let dirty = false;
let sidebar = null;
let activeTab = 'blocks';

const history = initHistory();
const autosave = initAutosave(() => saveDraftHandler());

function saveDraftHandler() {
  if (!ownerUser || !content) return Promise.resolve();
  return saveDraft(content, ownerUser)
    .then(() => {
      dirty = false;
      showToast(t('editor.autoSaved', getLang()));
    })
    .catch(() => showToast(t('editor.autoSaveFailed', getLang())));
}

function publishHandler() {
  if (!ownerUser || !content) return Promise.resolve();
  return publishContent(content, ownerUser)
    .then(() => {
      dirty = false;
      showToast(t('editor.published', getLang()));
    })
    .catch(() => showToast(t('editor.publishFailed', getLang())));
}

function discardHandler() {
  if (!dirty || confirm(t('editor.discardConfirm', getLang()))) {
    loadContent();
  }
}

function undoHandler() {
  const snapshot = history.undo();
  if (snapshot) applyContent(snapshot);
}

function redoHandler() {
  const snapshot = history.redo();
  if (snapshot) applyContent(snapshot);
}

function applyContent(snapshot) {
  content = JSON.parse(JSON.stringify(snapshot));
  renderPageFromContent(content);
  markDirty();
}

function markDirty() {
  dirty = true;
  history.push(content);
  updateSaveButtonState();
}

function updateSaveButtonState() {
  const saveBtn = sidebar?.querySelector('[data-action="save"]');
  const publishBtn = sidebar?.querySelector('[data-action="publish"]');
  const discardBtn = sidebar?.querySelector('[data-action="discard"]');
  if (saveBtn) saveBtn.disabled = !dirty;
  if (publishBtn) publishBtn.disabled = !dirty;
  if (discardBtn) discardBtn.disabled = !dirty;
}

function showToast(message) {
  const toast = document.getElementById('toast');
  const toastText = document.getElementById('toastText');
  if (toast && toastText) {
    toastText.textContent = message;
    toast.classList.add('is-visible');
    setTimeout(() => toast.classList.remove('is-visible'), 2500);
  }
}

function createSidebar() {
  if (document.getElementById('editorSidebar')) return;

  const lang = getLang();
  const isRTL = lang === 'ar';

  sidebar = document.createElement('aside');
  sidebar.id = 'editorSidebar';
  sidebar.className = 'editor-sidebar';
  sidebar.setAttribute('role', 'complementary');
  sidebar.setAttribute('aria-label', t('editor.sidebarLabel', lang));
  sidebar.innerHTML = `
    <div class="editor-sidebar__header">
      <h2 class="editor-sidebar__title">${t('editor.title', lang)}</h2>
      <div class="editor-sidebar__actions">
        <button type="button" class="editor-btn editor-btn--primary" data-action="save" disabled>
          ${t('editor.save', lang)}
          <svg class="editor-btn__chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        <button type="button" class="editor-btn editor-btn--ghost" data-action="discard" disabled>
          ${t('editor.discard', lang)}
        </button>
        <button type="button" class="editor-btn editor-btn--icon" data-action="undo" disabled title="${t('editor.undo', lang)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 10h10a5 5 0 0 1 5 5v2M3 10l5 5M3 10l5-5" />
          </svg>
        </button>
        <button type="button" class="editor-btn editor-btn--icon" data-action="redo" disabled title="${t('editor.redo', lang)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 10H11a5 5 0 0 0-5 5v2M21 10l-5 5M21 10l-5-5" />
          </svg>
        </button>
        <button type="button" class="editor-btn editor-btn--icon" data-action="preview" title="${t('editor.preview', lang)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="2" y="3" width="20" height="14" rx="2" />
            <path d="M8 21h8M12 17v4" />
          </svg>
        </button>
        <button type="button" class="editor-btn editor-btn--icon" data-action="close" title="${t('editor.close', lang)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>

    <div class="editor-tabs" role="tablist">
      <button type="button" class="editor-tab is-active" data-tab="blocks" role="tab" aria-selected="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
        ${t('editor.blocksTab', lang)}
      </button>
      <button type="button" class="editor-tab" data-tab="customize" role="tab" aria-selected="false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>
        ${t('editor.customizeTab', lang)}
      </button>
      <button type="button" class="editor-tab" data-tab="theme" role="tab" aria-selected="false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
        ${t('editor.themeTab', lang)}
      </button>
    </div>

    <div class="editor-panels">
      <div class="editor-panel is-active" data-panel="blocks" role="tabpanel">
        <div id="blocksPanel"></div>
      </div>
      <div class="editor-panel" data-panel="customize" role="tabpanel">
        <div id="customizePanel"></div>
      </div>
      <div class="editor-panel" data-panel="theme" role="tabpanel">
        <div id="themePanel"></div>
      </div>
    </div>
  `;

  document.body.appendChild(sidebar);

  // Tab switching
  sidebar.querySelectorAll('.editor-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const tabName = tab.dataset.tab;
      sidebar.querySelectorAll('.editor-tab').forEach((t) => {
        t.classList.toggle('is-active', t === tab);
        t.setAttribute('aria-selected', t === tab);
      });
      sidebar.querySelectorAll('.editor-panel').forEach((p) => {
        p.classList.toggle('is-active', p.dataset.panel === tabName);
      });
      activeTab = tabName;
      if (tabName === 'customize') refreshCustomizePanel();
    });
  });

  // Top bar actions
  sidebar.querySelector('[data-action="save"]').addEventListener('click', saveDraftHandler);
  sidebar.querySelector('[data-action="publish"]').addEventListener('click', publishHandler);
  sidebar.querySelector('[data-action="discard"]').addEventListener('click', discardHandler);
  sidebar.querySelector('[data-action="undo"]').addEventListener('click', undoHandler);
  sidebar.querySelector('[data-action="redo"]').addEventListener('click', redoHandler);
  sidebar.querySelector('[data-action="close"]').addEventListener('click', () => toggleEditMode(false));

  // Initialize sub-panels
  initBlocksPanel(sidebar.querySelector('#blocksPanel'), { content, markDirty, generateEditId });
  initCustomizePanel(sidebar.querySelector('#customizePanel'), { content, markDirty });
  initThemePanel(sidebar.querySelector('#themePanel'), { content, markDirty });
  initSelectionOverlay({ content, markDirty, sidebar });
}

function refreshCustomizePanel() {
  // Will be implemented in customizePanel.js
  if (window.__refreshCustomizePanel) window.__refreshCustomizePanel();
}

function renderPageFromContent(newContent) {
  // Re-render the page from content (simplified - in practice, update only changed parts)
  window.dispatchEvent(new CustomEvent('editor:contentchange', { detail: { content: newContent } }));
}

async function loadContent() {
  const draft = await loadDraftContent();
  const published = await loadPublishedContent();
  const base = getDefaultContent();

  if (draft && draft.content) {
    content = normalizeContent(draft.content, base);
  } else if (published) {
    content = normalizeContent(published, base);
  } else {
    content = base;
  }

  dirty = false;
  history.clear();
  history.push(content);
  updateSaveButtonState();
  renderPageFromContent(content);
}

function getDefaultContent() {
  const data = window.ROLLA_DATA || { categories: [], dishes: [], heroSlides: [], ui: { en: {}, ar: {} } };
  return {
    categories: JSON.parse(JSON.stringify(data.categories || [])),
    dishes: JSON.parse(JSON.stringify(data.dishes || [])),
    heroSlides: JSON.parse(JSON.stringify(data.heroSlides || [])),
    ui: JSON.parse(JSON.stringify(data.ui || { en: {}, ar: {} })),
    featuredProductIds: [],
  };
}

function normalizeContent(raw, fallback) {
  const base = fallback || getDefaultContent();
  if (!raw || typeof raw !== 'object') return base;
  return {
    categories: Array.isArray(raw.categories) ? raw.categories : base.categories,
    dishes: Array.isArray(raw.dishes) ? raw.dishes : base.dishes,
    heroSlides: Array.isArray(raw.heroSlides) ? raw.heroSlides : base.heroSlides,
    ui: raw.ui && typeof raw.ui === 'object' ? { ...base.ui, ...raw.ui } : base.ui,
    featuredProductIds: Array.isArray(raw.featuredProductIds) ? raw.featuredProductIds : base.featuredProductIds,
  };
}

export function toggleEditMode(force) {
  const next = force !== undefined ? force : !editMode;
  if (next === editMode) return;

  editMode = next;
  document.body.classList.toggle('edit-mode', editMode);

  if (editMode) {
    createSidebar();
    initSelectionOverlay({ content, markDirty, sidebar });
    autosave.start();
  } else {
    autosave.stop();
    if (sidebar) {
      sidebar.remove();
      sidebar = null;
    }
    document.body.classList.remove('edit-mode');
    // Clear selection
    document.querySelectorAll('[data-selected]').forEach((el) => el.removeAttribute('data-selected'));
  }
}

export function initEditor() {
  initI18n();

  watchAuth(async (user) => {
    if (!user) return;
    let owner = false;
    try {
      owner = await isOwner(user);
    } catch {
      return;
    }
    if (!owner) return;

    ownerUser = user;
    // Edit button already shown by owner-button.js; repurpose it
    const editBtn = document.getElementById('ownerEditButton');
    if (editBtn) {
      editBtn.href = '#';
      editBtn.removeAttribute('hidden');
      editBtn.addEventListener('click', (e) => {
        e.preventDefault();
        toggleEditMode();
      });
    }

    await loadContent();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initEditor);
} else {
  initEditor();
}