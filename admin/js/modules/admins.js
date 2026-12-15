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
  /* uid -> users profile, so an admin whose document carries no name or
     username still shows the person rather than a document id. */
  let profiles = new Map();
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

  function profileFor(admin) {
    const direct = profiles.get(admin.id);
    if (direct) return direct;
    const email = String(admin.email || '').toLowerCase();
    if (!email) return null;
    for (const profile of profiles.values()) {
      if (String(profile.email || '').toLowerCase() === email) return profile;
    }
    return null;
  }

  function adminRow(admin) {
    const isOwner = admin.role === 'owner';
    const isSelf = admin.id === actorId;
    /* Only the signed-in owner's own row is protected. Any other owner can be
       demoted from here, which is what the owner asked for. */
    const locked = isSelf;
    const profile = profileFor(admin);
    const username = String(admin.username || profile?.username || '').trim();
    const displayName = String(
      admin.displayName || admin.fullName || profile?.fullName || profile?.displayName || username || admin.id,
    );
    const permissions = normalizePermissions(admin.permissions);
    const summary = ADMIN_PERMISSIONS.filter((permission) => permissions[permission])
      .map((permission) => t(`admin.adminsPage.permissionNames.${permission}`))
      .join('، ');
    const disabled = busy.has(admin.id);
    return `
      <tr>
        <td><strong>${esc(displayName)}</strong>${isSelf ? ` <span class="admin-badge admin-badge--accepted">${esc(t('admin.adminsPage.you'))}</span>` : ''}</td>
        <td dir="ltr">${esc(
          username ? `@${username}` : String(admin.email || profile?.email || '').split('@')[0] || '—',
        )}</td>
        <td>${esc(t(isOwner ? 'admin.adminsPage.owner' : 'admin.adminsPage.admin'))}</td>
        <td><span class="admin-badge admin-badge--${admin.active === true ? 'accepted' : 'unknown'}">${esc(t(admin.active === true ? 'admin.adminsPage.active' : 'admin.adminsPage.inactive'))}</span></td>
        <td>${esc(isOwner ? t('admin.adminsPage.ownerAllPermissions') : summary || t('admin.adminsPage.noPermissions'))}</td>
        <td>
          <div class="admin-admins-table__actions">
            ${
              locked
                ? `<span class="admin-admins-table__locked">${esc(t('admin.adminsPage.selfLocked'))}</span>`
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
            <span class="admin-field__label">${esc(t('admin.adminsPage.username'))}</span>
            <input class="admin-input" name="username" type="text" autocomplete="off" required maxlength="24" dir="ltr">
          </label>
          <p class="admin-form__hint">${esc(t('admin.adminsPage.usernameLookupHint'))}</p>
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
      const username = String(form.elements.username.value || '').trim().toLowerCase();
      const error = form.querySelector('[data-admin-form-error]');
      error.hidden = true;
      if (!username || !actorId) return;
      /* The save button sits in the dialog footer, outside the form element,
         so it has to be looked up from the dialog, not from the form. */
      const submit = form.closest('.admin-modal')?.querySelector('[type="submit"]');
      if (submit) submit.disabled = true;
      try {
        /* The owner types a username, not an email. The account is found by the
           username it stores, and failing that by the internal address that
           username maps to, which is how the older accounts are stored. */
        let userProfile = null;
        const byUsername = await getDocs(
          query(collection(db, 'users'), where('username', '==', username)),
        );
        if (byUsername.docs.length) {
          userProfile = { id: byUsername.docs[0].id, ...byUsername.docs[0].data() };
        } else {
          const internalAddress = `${username}@users.rolla-desserts.app`;
          const byEmail = await getDocs(
            query(collection(db, 'users'), where('email', '==', internalAddress)),
          );
          if (byEmail.docs.length) {
            userProfile = { id: byEmail.docs[0].id, ...byEmail.docs[0].data() };
          }
        }
        const email = String(userProfile?.email || `${username}@users.rolla-desserts.app`).toLowerCase();
        if (!userProfile) {
          error.textContent = t('admin.adminsPage.userNotFound');
          error.hidden = false;
          if (submit) submit.disabled = false;
          return;
        }
        const existing = admins.find((entry) => entry.id === userProfile.id);
        if (existing) {
          error.textContent = t(existing.role === 'owner' ? 'admin.adminsPage.userIsOwner' : 'admin.adminsPage.alreadyAdmin');
          error.hidden = false;
          if (submit) submit.disabled = false;
          return;
        }
        if (!window.confirm(t('admin.adminsPage.addConfirm', { name: `@${username}` }))) {
          if (submit) submit.disabled = false;
          return;
        }
        const permissions = readPermissions(form);
        await setDoc(doc(db, 'adminUsers', userProfile.id), {
          email,
          username,
          displayName: String(userProfile.fullName || userProfile.displayName || username),
          role: 'admin',
          active: true,
          permissions,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: actorId,
        });
        await logChange('admin.added', userProfile.id, `@${username}`);
        close();
        showToast(t('admin.adminsPage.added'));
      } catch (requestError) {
        error.textContent = `${t('admin.adminsPage.saveError')}${requestError?.code ? ` (${requestError.code})` : ''}`;
        error.hidden = false;
        if (submit) submit.disabled = false;
      }
    });
  }

  function openEditDialog(admin) {
    const close = openDialog({
      title: t('admin.adminsPage.editTitle', { name: admin.displayName || admin.email || admin.id }),
      subtitle: admin.email || admin.id,
      bodyHtml: `<form id="admin-edit-form">
        <fieldset class="admin-admins-permissions">
          <legend>${esc(t('admin.adminsPage.roleLabel'))}</legend>
          <label class="admin-admins-permissions__item">
            <input type="radio" name="admin-role" value="owner"${admin.role === 'owner' ? ' checked' : ''}>
            <span>${esc(t('admin.adminsPage.roleOwner'))}</span>
          </label>
          <label class="admin-admins-permissions__item">
            <input type="radio" name="admin-role" value="admin"${admin.role === 'owner' ? '' : ' checked'}>
            <span>${esc(t('admin.adminsPage.roleAdmin'))}</span>
          </label>
        </fieldset>
        ${permissionInputs(admin.permissions)}
      </form>`,
      footerHtml: `
        <button class="admin-btn admin-btn--ghost" type="button" data-dialog-close>${esc(t('common.cancel'))}</button>
        <button class="admin-btn admin-btn--primary" type="submit" form="admin-edit-form">${esc(t('common.save'))}</button>`,
    });
    const form = document.getElementById('admin-edit-form');
    form?.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!window.confirm(t('admin.adminsPage.editConfirm', { name: admin.displayName || admin.email || admin.id }))) return;
      const save = form.closest('.admin-modal')?.querySelector('[type="submit"]');
      if (save) save.disabled = true;
      busy.add(admin.id);
      try {
        const permissions = readPermissions(form);
        const role = form.querySelector('input[name="admin-role"]:checked')?.value === 'owner' ? 'owner' : 'admin';
        /* The shop must never end up with no owner: refuse a demotion that
           would leave nobody able to open the dashboard. */
        if (admin.role === 'owner' && role !== 'owner') {
          const owners = admins.filter((entry) => entry.role === 'owner' && entry.active !== false);
          if (owners.length <= 1) {
            showToast(t('admin.adminsPage.lastOwner'), 'error');
            if (save) save.disabled = false;
            busy.delete(admin.id);
            return;
          }
        }
        await updateDoc(doc(db, 'adminUsers', admin.id), {
          permissions,
          role,
          updatedAt: serverTimestamp(),
        });
        await logChange('admin.updated', admin.id, admin.email || admin.id);
        close();
        showToast(t('admin.adminsPage.updated'));
      } catch (error) {
        showToast(`${t('admin.adminsPage.saveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
        if (save) save.disabled = false;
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
    if (admin.id === actorId) {
      showToast(t('admin.adminsPage.selfLocked'), 'error');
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

  async function loadProfiles() {
    try {
      const snapshot = await getDocs(collection(db, 'users'));
      if (destroyed) return;
      const next = new Map();
      snapshot.docs.forEach((entry) => {
        next.set(entry.id, { id: entry.id, ...entry.data() });
      });
      profiles = next;
      render();
    } catch {
      /* The list still renders from what the admin documents carry. */
    }
  }

  function startListener() {
    unsubscribe?.();
    loading = true;
    loadError = null;
    render();
    loadProfiles();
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
      if (admin && admin.id !== actorId) openEditDialog(admin);
      return;
    }
    const toggle = event.target.closest('[data-admin-toggle]');
    if (toggle) {
      const admin = admins.find((entry) => entry.id === toggle.dataset.adminToggle);
      if (admin && admin.id !== actorId) toggleActive(admin);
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
