import {
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../../../js/store/firebase.js';
import { messagesRef } from '../../../js/core/firestore.js';
import { formatDate, t } from '../i18n-admin.js';
import { emptyState, errorState, esc, icon, showToast } from '../components/ui.js';
import { filterMessages, isUnreadMessage } from './messages-utils.js';

export function mountMessages(root, { onUnread } = {}) {
  let messages = [];
  let loading = true;
  let loadError = null;
  let filter = 'all';
  let unsubscribe = null;
  let destroyed = false;
  const pending = new Set();

  function render() {
    if (loading) {
      root.innerHTML = `<div class="admin-skeleton" aria-label="${esc(t('common.loading'))}"></div>`;
      return;
    }
    if (loadError) {
      root.innerHTML = errorState({
        title: t('admin.messagesPage.loadErrorTitle'),
        text: `${t('admin.messagesPage.loadErrorText')}${loadError.code ? ` (${loadError.code})` : ''}`,
        actions: `<button class="admin-btn admin-btn--ghost" type="button" data-messages-retry>${esc(t('admin.retryLoad'))}</button>`,
      });
      root.querySelector('[data-messages-retry]')?.addEventListener('click', startListener);
      return;
    }
    const visible = filterMessages(messages, filter);
    root.innerHTML = `
      <section class="admin-page-intro admin-messages__intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-mail')} ${esc(t('admin.messages'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.messagesPage.intro'))}</p>
        </div>
        <label class="admin-field admin-messages__filter">
          <span class="admin-field__label">${esc(t('admin.messagesPage.filterLabel'))}</span>
          <select class="admin-select" data-messages-filter>
            <option value="all"${filter === 'all' ? ' selected' : ''}>${esc(t('admin.messagesPage.filterAll'))}</option>
            <option value="unread"${filter === 'unread' ? ' selected' : ''}>${esc(t('admin.messagesPage.filterUnread'))} (${messages.filter(isUnreadMessage).length})</option>
          </select>
        </label>
      </section>
      <section class="admin-section admin-messages__section">
        ${
          messages.length === 0
            ? emptyState({ iconName: 'i-inbox', title: t('admin.messagesPage.emptyTitle'), text: t('admin.messagesPage.emptyText') })
            : visible.length === 0
              ? emptyState({ iconName: 'i-check', title: t('admin.messagesPage.emptyUnreadTitle'), text: t('admin.messagesPage.emptyUnreadText') })
              : `<div class="admin-messages__list">${visible.map(messageCard).join('')}</div>`
        }
      </section>`;
    root.querySelector('[data-messages-filter]')?.addEventListener('change', (event) => {
      filter = event.currentTarget.value === 'unread' ? 'unread' : 'all';
      render();
    });
    root.querySelectorAll('[data-message-toggle]').forEach((button) => {
      button.addEventListener('click', () => toggleRead(button.dataset.messageToggle));
    });
    root.querySelectorAll('[data-message-delete]').forEach((button) => {
      button.addEventListener('click', () => removeMessage(button.dataset.messageDelete));
    });
  }

  /** One tap to answer on WhatsApp, which is where the shop actually replies. */
  function whatsappLink(phone) {
    const digits = String(phone || '').replace(/[^0-9]/g, '');
    if (digits.length < 8) return '';
    const international = digits.startsWith('0') ? `20${digits.slice(1)}` : digits;
    return `<a class="admin-btn admin-btn--ghost admin-btn--sm" href="https://wa.me/${esc(
      international,
    )}" target="_blank" rel="noopener">${esc(t('admin.messagesPage.whatsapp'))}</a>`;
  }

  function messageCard(message) {
    const unread = isUnreadMessage(message);
    return `
      <article class="admin-message-card${unread ? ' is-unread' : ''}">
        <header class="admin-message-card__head">
          <div class="admin-message-card__identity">
            <h2>${esc(message.name || t('admin.messagesPage.unknownSender'))}</h2>
            <a href="tel:${esc(message.phone || '')}">${esc(message.phone || '—')}</a>
            ${whatsappLink(message.phone)}
          </div>
          <time>${esc(formatDate(message.createdAt))}</time>
        </header>
        <p class="admin-message-card__text" dir="auto">${esc(message.message || '')}</p>
        <div class="admin-message-card__actions">
          <span class="admin-badge admin-badge--${unread ? 'pending' : 'accepted'}">${esc(t(unread ? 'admin.messagesPage.unread' : 'admin.messagesPage.read'))}</span>
          <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-message-toggle="${esc(message.id)}"${pending.has(message.id) ? ' disabled' : ''}>${esc(t(unread ? 'admin.messagesPage.markRead' : 'admin.messagesPage.markUnread'))}</button>
          <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-message-delete="${esc(message.id)}"${pending.has(message.id) ? ' disabled' : ''}>${icon('i-trash')} ${esc(t('admin.messagesPage.delete'))}</button>
        </div>
      </article>`;
  }

  function startListener() {
    unsubscribe?.();
    loading = true;
    loadError = null;
    render();
    unsubscribe = onSnapshot(
      query(messagesRef, orderBy('createdAt', 'desc')),
      (snapshot) => {
        if (destroyed) return;
        messages = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
        loading = false;
        loadError = null;
        onUnread?.(messages.filter(isUnreadMessage).length);
        render();
      },
      (error) => {
        if (destroyed) return;
        loading = false;
        loadError = error;
        onUnread?.(0);
        render();
      },
    );
  }

  async function toggleRead(id) {
    const message = messages.find((entry) => entry.id === id);
    if (!message || pending.has(id)) return;
    pending.add(id);
    render();
    try {
      await updateDoc(doc(db, 'messages', id), {
        isRead: isUnreadMessage(message),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      showToast(`${t('admin.messagesPage.updateError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      pending.delete(id);
    }
  }

  async function removeMessage(id) {
    const message = messages.find((entry) => entry.id === id);
    if (!message || pending.has(id) || !window.confirm(t('admin.messagesPage.deleteConfirm'))) return;
    pending.add(id);
    render();
    try {
      await deleteDoc(doc(db, 'messages', id));
      showToast(t('admin.messagesPage.deleted'));
    } catch (error) {
      showToast(`${t('admin.messagesPage.deleteError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      pending.delete(id);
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
