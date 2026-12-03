import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../../../js/store/firebase.js';
import { t } from '../i18n-admin.js';
import { emptyState, errorState, esc, icon, openDialog, showToast } from '../components/ui.js';
import { writeAdminActivity } from './activity-log.js';
import { ADMIN_PERMISSIONS, findUserByEmail, normalizePermissions } from './admins-utils.js';

export { findUserByEmail } from './admins-utils.js';

export function mountAdmins(root, { user, access } = {}) {
  let admins = [];
  let loading = true;
  let loadError = null;
  let unsubscribe = null;
  let destroyed = false;
  const busy = new Set();
  const actorId = user?.uid || '';

  function render() {
    if (access?.role !== 'owner' || access?.active !== true) {
      root.innerHTML = emptyState({
        iconName: 'i-lock',
        title: t('admin.adminsPage.notAllowedTitle'),
        text: t('admin.adminsPage.notAllowedText'),
      });
      return;
    }
    if (loading) {
      root.innerHTML = `<div class="admin-skeleton" aria-label="${esc(t('common.loading'))}"></div>`;
      return;
    }
    if (loadError) {
      root.innerHTML = errorState({
        title: t('admin.adminsPage.loadErrorTitle'),
        text: `${t('admin.adminsPage.loadErrorText')}${loadError.code ? ` (${esc(loadError.code)})` : ''}`,
        actions: `<button class="admin-btn admin-btn--ghost" type="button" data-admins-retry>${esc(t('admin.retryLoad'))}</button>`,
      });
      return;
    }
    root.innerHTML = `
      <section class="admin-page-intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-shield')} ${esc(t('admin.navAdmins'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.adminsPage.intro'))}</p>
          <p class="admin-page-intro__meta">${esc(t('admin.adminsPage.emailNote'))}</p>
        </div>
        <button class="admin-btn admin-btn--primary" type="button" data-admin-add>${icon('i-plus')} ${esc(t('admin.adminsPage.add'))}</button>
      </section>
      <section class="admin-section">
        ${
          admins.length
            ? `<div class="admin-table-wrap"><table class="admin-table admin-admins-table">
                <thead><tr>
                  <th>${esc(t('admin.adminsPage.name'))}</th>
                  <th>${esc(t('admin.adminsPage.email'))}</th>
                  <th>${esc(t('admin.adminsPage.role'))}</th>
                  <th>${esc(t('admin.adminsPage.active'))}</th>
                  <th>${esc(t('admin.adminsPage.permissions'))}</th>
                  <th>${esc(t('admin.actions'))}</th>
                </tr></thead>
                <tbody>${admins.map(adminRow).join('')}</tbody>
              </table></div>`
            : emptyState({
                iconName: 'i-shield',
                title: t('admin.adminsPage.emptyTitle'),
                text: t('admin.adminsPage.emptyText'),
                actions: `<button class="admin-btn admin-btn--primary" type="button" data-admin-add>${esc(t('admin.adminsPage.add'))}</button>`,
              })
        }
      </section>`;
  }

  function adminRow(admin) {
    const isOwner = admin.role === 'owner';
    const isSelf = admin.id === actorId;
    const locked = isOwner || isSelf;
    const permissions = normalizePermissions(admin.permissions);
    const summary = ADMIN_PERMISSIONS.filter((permission) => permissions[permission])
      .map((permission) => t(`admin.adminsPage.permissionNames.${permission}`))
      .join('، ');
    const disabled = busy.has(admin.id);
    return `
      <tr>
        <td><strong>${esc(admin.displayName || admin.fullName || admin.id)}</strong>${isSelf ? ` <span class="admin-badge admin-badge--accepted">${esc(t('admin.adminsPage.you'))}</span>` : ''}</td>
        <td dir="ltr">${esc(admin.email || '—')}</td>
        <td>${esc(t(isOwner ? 'admin.adminsPage.owner' : 'admin.adminsPage.admin'))}</td>
        <td><span class="admin-badge admin-badge--${admin.active === true ? 'accepted' : 'unknown'}">${esc(t(admin.active === true ? 'admin.adminsPage.active' : 'admin.adminsPage.inactive'))}</span></td>
        <td>${esc(isOwner ? t('admin.adminsPage.ownerAllPermissions') : summary || t('admin.adminsPage.noPermissions'))}</td>
        <td>
          <div class="admin-admins-table__actions">
            ${
              locked
                ? `<span class="admin-admins-table__locked">${esc(t(isSelf ? 'admin.adminsPage.selfLocked' : 'admin.adminsPage.ownerLocked'))}</span>`
                : `<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-admin-edit="${esc(admin.id)}"${disabled ? ' disabled' : ''}>${esc(t('admin.adminsPage.edit'))}</button>
                   <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-admin-toggle="${esc(admin.id)}"${disabled ? ' disabled' : ''}>${esc(t(admin.active === true ? 'admin.adminsPage.deactivate' : 'admin.adminsPage.activate'))}</button>
                   <button class="admin-btn admin-btn--danger admin-btn--sm" type="button" data-admin-remove="${esc(admin.id)}"${disabled ? ' disabled' : ''}>${esc(t('admin.adminsPage.remove'))}</button>`
            }
          </div>
        </td>
      </tr>`;
  }

  function permissionInputs(value = {}) {
    const permissions = normalizePermissions(value);
    return `<fieldset class="admin-admins-permissions">
      <legend>${esc(t('admin.adminsPage.permissions'))}</legend>
      ${ADMIN_PERMISSIONS.map((permission) => `
        <label class="admin-admins-permissions__item">
          <input type="checkbox" name="permission-${permission}"${permissions[permission] ? ' checked' : ''}>
          <span>${esc(t(`admin.adminsPage.permissionNames.${permission}`))}</span>
        </label>`).join('')}
    </fieldset>`;
  }

  function readPermissions(form) {
    return Object.fromEntries(ADMIN_PERMISSIONS.map((permission) => [
      permission,
      form.elements.namedItem(`permission-${permission}`).checked,
    ]));
  }

  function openAddDialog() {
    const close = openDialog({
      title: t('admin.adminsPage.add'),
      subtitle: t('admin.adminsPage.addIntro'),
      bodyHtml: `
        <form id="admin-add-form" class="admin-form">
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.adminsPage.email'))}</span>
            <input class="admin-input" name="email" type="email" autocomplete="email" required maxlength="254" dir="ltr">
          </label>
          <p class="admin-form__hint">${esc(t('admin.adminsPage.emailLookupHint'))}</p>
          ${permissionInputs()}
          <p class="admin-alert admin-alert--error" data-admin-form-error role="alert" hidden></p>
        </form>`,
      footerHtml: `
        <button class="admin-btn admin-btn--ghost" type="button" data-dialog-close>${esc(t('common.cancel'))}</button>
        <button class="admin-btn admin-btn--primary" type="submit" form="admin-add-form">${esc(t('admin.adminsPage.add'))}</button>`,
    });
    const form = document.getElementById('admin-add-form');
    form?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const email = String(form.elements.email.value || '').trim().toLowerCase();
      const error = form.querySelector('[data-admin-form-error]');
      error.hidden = true;
      if (!email || !actorId) return;
      const submit = form.querySelector('[type="submit"]');
      submit.disabled = true;
      try {
        const usersSnapshot = await getDocs(
          query(collection(db, 'users'), where('email', '==', email)),
        );
        const userProfile = findUserByEmail(
          usersSnapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })),
          email,
        );
        if (!userProfile) {
          error.textContent = t('admin.adminsPage.userNotFound');
          error.hidden = false;
          submit.disabled = false;
          return;
        }
        const existing = admins.find((entry) => entry.id === userProfile.id);
        if (existing) {
          error.textContent = t(existing.role === 'owner' ? 'admin.adminsPage.userIsOwner' : 'admin.adminsPage.alreadyAdmin');
          error.hidden = false;
          submit.disabled = false;
          return;
        }
        if (!window.confirm(t('admin.adminsPage.addConfirm', { email }))) {
          submit.disabled = false;
          return;
        }
        const permissions = readPermissions(form);
        await setDoc(doc(db, 'adminUsers', userProfile.id), {
          email,
          displayName: String(userProfile.fullName || userProfile.displayName || userProfile.username || email),
          role: 'admin',
          active: true,
          permissions,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: actorId,
        });
        await logChange('admin.added', userProfile.id, email);
        close();
        showToast(t('admin.adminsPage.added'));
      } catch (requestError) {
        error.textContent = `${t('admin.adminsPage.saveError')}${requestError?.code ? ` (${requestError.code})` : ''}`;
        error.hidden = false;
        submit.disabled = false;
      }
    });
  }

  function openEditDialog(admin) {
    const close = openDialog({
      title: t('admin.adminsPage.editTitle', { name: admin.displayName || admin.email || admin.id }),
      subtitle: admin.email || admin.id,
      bodyHtml: `<form id="admin-edit-form">${permissionInputs(admin.permissions)}</form>`,
      footerHtml: `
        <button class="admin-btn admin-btn--ghost" type="button" data-dialog-close>${esc(t('common.cancel'))}</button>
        <button class="admin-btn admin-btn--primary" type="submit" form="admin-edit-form">${esc(t('common.save'))}</button>`,
    });
    const form = document.getElementById('admin-edit-form');
    form?.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!window.confirm(t('admin.adminsPage.editConfirm', { name: admin.displayName || admin.email || admin.id }))) return;
      const save = form.querySelector('[type="submit"]');
      save.disabled = true;
      busy.add(admin.id);
      try {
        const permissions = readPermissions(form);
        await updateDoc(doc(db, 'adminUsers', admin.id), {
          permissions,
          updatedAt: serverTimestamp(),
        });
        await logChange('admin.updated', admin.id, admin.email || admin.id);
        close();
        showToast(t('admin.adminsPage.updated'));
      } catch (error) {
        showToast(`${t('admin.adminsPage.saveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
        save.disabled = false;
      } finally {
        busy.delete(admin.id);
      }
    });
  }

  async function logChange(type, targetId, label) {
    try {
      await writeAdminActivity({
        user,
        type,
        targetId,
        description: `${type} — ${label}`,
      });
    } catch (error) {
      showToast(`${t('admin.activityPage.writeError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    }
  }

  async function toggleActive(admin) {
    if (!window.confirm(t(admin.active ? 'admin.adminsPage.deactivateConfirm' : 'admin.adminsPage.activateConfirm', {
      name: admin.displayName || admin.email || admin.id,
    }))) return;
    busy.add(admin.id);
    render();
    try {
      await updateDoc(doc(db, 'adminUsers', admin.id), {
        active: admin.active !== true,
        updatedAt: serverTimestamp(),
      });
      await logChange('admin.updated', admin.id, admin.email || admin.id);
      showToast(t(admin.active ? 'admin.adminsPage.deactivated' : 'admin.adminsPage.activated'));
    } catch (error) {
      showToast(`${t('admin.adminsPage.saveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      busy.delete(admin.id);
    }
  }

  async function removeAdmin(admin) {
    if (admin.role === 'owner' || admin.id === actorId) {
      showToast(t('admin.adminsPage.ownerLocked'), 'error');
      return;
    }
    if (!window.confirm(t('admin.adminsPage.removeConfirm', {
      name: admin.displayName || admin.email || admin.id,
    }))) return;
    busy.add(admin.id);
    render();
    try {
      await deleteDoc(doc(db, 'adminUsers', admin.id));
      await logChange('admin.removed', admin.id, admin.email || admin.id);
      showToast(t('admin.adminsPage.removed'));
    } catch (error) {
      showToast(`${t('admin.adminsPage.removeError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      busy.delete(admin.id);
    }
  }

  function startListener() {
    unsubscribe?.();
    loading = true;
    loadError = null;
    render();
    unsubscribe = onSnapshot(
      query(collection(db, 'adminUsers')),
      (snapshot) => {
        if (destroyed) return;
        admins = snapshot.docs
          .map((entry) => ({ id: entry.id, ...entry.data() }))
          .sort((a, b) => String(a.displayName || a.email || a.id).localeCompare(String(b.displayName || b.email || b.id)));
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

  root.addEventListener('click', (event) => {
    if (event.target.closest('[data-admins-retry]')) {
      startListener();
      return;
    }
    if (event.target.closest('[data-admin-add]')) {
      openAddDialog();
      return;
    }
    const edit = event.target.closest('[data-admin-edit]');
    if (edit) {
      const admin = admins.find((entry) => entry.id === edit.dataset.adminEdit);
      if (admin && admin.role === 'admin' && admin.id !== actorId) openEditDialog(admin);
      return;
    }
    const toggle = event.target.closest('[data-admin-toggle]');
    if (toggle) {
      const admin = admins.find((entry) => entry.id === toggle.dataset.adminToggle);
      if (admin && admin.role === 'admin' && admin.id !== actorId) toggleActive(admin);
      return;
    }
    const remove = event.target.closest('[data-admin-remove]');
    if (remove) {
      const admin = admins.find((entry) => entry.id === remove.dataset.adminRemove);
      if (admin) removeAdmin(admin);
    }
  });

  startListener();
  return {
    destroy() {
      destroyed = true;
      unsubscribe?.();
    },
  };
}
