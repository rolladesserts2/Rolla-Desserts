/**
 * ROLLA DESSERTS — the dashboard side of the manager's note and the owner's poll.
 *
 * Both live on the public `storeSettings/site` document next to the rest of the
 * shop settings, which the owner already writes from this page. The home page
 * reads that document live, so saving here changes or hides either one on the
 * shop without a deploy.
 *
 * The tally is read from the account documents, one vote per account under
 * `users/{uid}.pollVotes[<poll id>]`. Only the owner can read every account, so
 * a staff account with settings permission sees the editor and an honest "the
 * tally needs the owner account" note instead of a broken panel.
 */

import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../../../js/store/firebase.js';
import { normalizeStoreSettings } from '../../../js/store/settings-utils.js';
import {
  MAX_POLL_OPTIONS,
  MIN_POLL_OPTIONS,
  localizedText,
  pollPercent,
  tallyVotes,
  todayIsoDate,
} from '../../../js/core/manager-notes.js';
import { getLocale, t } from '../i18n-admin.js';
import { esc, icon, showToast } from '../components/ui.js';
import { writeAdminActivity } from './activity-log.js';

const SETTINGS_REF = doc(db, 'storeSettings', 'site');
const USERS_REF = collection(db, 'users');

function label(key) {
  return esc(t(`admin.managerNotes.${key}`));
}

function textField(name, labelKey, value, lang) {
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  return `
    <label class="admin-field admin-notes__field">
      <span class="admin-field__label">${label(labelKey, lang)}</span>
      <input class="admin-input" type="text" name="${name}" dir="${dir}" value="${esc(value)}" />
    </label>`;
}

function areaField(name, labelKey, value, lang, rows = 3) {
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  return `
    <label class="admin-field admin-notes__field admin-notes__field--wide">
      <span class="admin-field__label">${label(labelKey, lang)}</span>
      <textarea class="admin-input admin-notes__textarea" name="${name}" dir="${dir}" rows="${rows}">${esc(value)}</textarea>
    </label>`;
}

function switchField(name, labelKey, checked) {
  return `
    <label class="admin-settings__switch">
      <input type="checkbox" name="${name}" ${checked ? 'checked' : ''} />
      <span>${label(labelKey)}</span>
    </label>`;
}

function optionRow(option, index) {
  return `
    <div class="admin-notes__option" data-option-row data-option-id="${esc(option.id)}">
      <label class="admin-field admin-notes__field">
        <span class="admin-field__label">${label('optionAr')} ${index + 1}</span>
        <input class="admin-input" type="text" dir="rtl" data-option-lang="ar" value="${esc(option.text?.ar || '')}" />
      </label>
      <label class="admin-field admin-notes__field">
        <span class="admin-field__label">${label('optionEn')} ${index + 1}</span>
        <input class="admin-input" type="text" dir="ltr" data-option-lang="en" value="${esc(option.text?.en || '')}" />
      </label>
      <button class="admin-btn admin-btn--ghost admin-notes__remove" type="button" data-remove-option>
        ${esc(t('admin.managerNotes.removeOption'))}
      </button>
    </div>`;
}

function tallyMarkup(poll, profiles, error) {
  if (error) {
    return `<p class="admin-alert admin-alert--warning">${esc(error)}</p>`;
  }
  if (!poll.id || !poll.options.length) {
    return `<p class="admin-notes__hint">${label('tallyNoPoll')}</p>`;
  }
  const view = {
    id: poll.id,
    options: poll.options.map((option) => ({
      id: option.id,
      label: localizedText(option.text, getLocale()),
    })),
  };
  const tally = tallyVotes(profiles, view);
  const rows = view.options
    .map((option) => {
      const count = tally.counts[option.id] || 0;
      const percent = pollPercent(count, tally.total);
      return `
        <div class="admin-notes__tally-row">
          <span class="admin-notes__tally-label">${esc(option.label || option.id)}</span>
          <span class="admin-notes__tally-count">${count}</span>
          <span class="admin-notes__tally-bar"><span style="width:${percent}%"></span></span>
          <span class="admin-notes__tally-pct">${percent}%</span>
        </div>`;
    })
    .join('');
  const empty = tally.total ? '' : `<p class="admin-notes__hint">${label('tallyEmpty')}</p>`;
  return `
    <p class="admin-notes__total">${label('tallyTotal')}: <strong>${tally.total}</strong></p>
    ${rows}
    ${empty}`;
}

export function mountManagerNotes(root, { user } = {}) {
  if (!root) return { destroy() {} };

  let saved = normalizeStoreSettings({});
  let draft = null;
  let profiles = [];
  let tallyError = '';
  let saving = false;
  let destroyed = false;

  function readOptions() {
    return Array.from(root.querySelectorAll('[data-option-row]')).map((row, index) => ({
      id: row.getAttribute('data-option-id') || `o${index + 1}`,
      text: {
        ar: row.querySelector('[data-option-lang="ar"]')?.value || '',
        en: row.querySelector('[data-option-lang="en"]')?.value || '',
      },
    }));
  }

  function draftFromDom() {
    const value = (name) => root.querySelector(`[name="${name}"]`)?.value || '';
    return {
      managerMessage: {
        active: Boolean(root.querySelector('[name="managerMessage.active"]')?.checked),
        text: { ar: value('managerMessage.text.ar'), en: value('managerMessage.text.en') },
        author: { ar: value('managerMessage.author.ar'), en: value('managerMessage.author.en') },
        date: saved.managerMessage.date,
      },
      poll: {
        active: Boolean(root.querySelector('[name="poll.active"]')?.checked),
        id: draft?.poll?.id || saved.poll.id,
        question: { ar: value('poll.question.ar'), en: value('poll.question.en') },
        options: readOptions(),
      },
    };
  }

  function render() {
    if (destroyed) return;
    const message = draft.managerMessage;
    const poll = draft.poll;
    const options = poll.options.length ? poll.options : [{ id: 'o1', text: { ar: '', en: '' } }, { id: 'o2', text: { ar: '', en: '' } }];
    const savedDate = saved.managerMessage.date
      ? `<p class="admin-notes__hint">${label('dateNote')} ${esc(saved.managerMessage.date)}</p>`
      : `<p class="admin-notes__hint">${label('dateNote')}</p>`;

    root.innerHTML = `
      <section class="admin-section admin-settings__section admin-notes">
        <div class="admin-section__head">
          <h2 class="admin-section__title">
            ${icon('i-mail')} <span>${label('messageTitle')}</span>
          </h2>
        </div>
        <p class="admin-notes__hint">${label('messageIntro')}</p>
        <div class="admin-settings__grid">
          ${switchField('managerMessage.active', 'messageActive', message.active)}
          ${areaField('managerMessage.text.ar', 'messageAr', message.text.ar, 'ar')}
          ${areaField('managerMessage.text.en', 'messageEn', message.text.en, 'en')}
          ${textField('managerMessage.author.ar', 'authorAr', message.author.ar, 'ar')}
          ${textField('managerMessage.author.en', 'authorEn', message.author.en, 'en')}
          ${savedDate}
        </div>
      </section>

      <section class="admin-section admin-settings__section admin-notes">
        <div class="admin-section__head">
          <h2 class="admin-section__title">
            ${icon('i-star')} <span>${label('pollTitle')}</span>
          </h2>
        </div>
        <p class="admin-notes__hint">${label('pollIntro')}</p>
        <div class="admin-settings__grid">
          ${switchField('poll.active', 'pollActive', poll.active)}
          ${textField('poll.question.ar', 'questionAr', poll.question.ar, 'ar')}
          ${textField('poll.question.en', 'questionEn', poll.question.en, 'en')}
          <div class="admin-notes__options" data-option-list>
            ${options.map((option, index) => optionRow(option, index)).join('')}
          </div>
          <div class="admin-notes__option-actions">
            <button class="admin-btn admin-btn--ghost" type="button" data-add-option>
              ${esc(t('admin.managerNotes.addOption'))}
            </button>
            <button class="admin-btn admin-btn--ghost" type="button" data-new-poll>
              ${esc(t('admin.managerNotes.newPoll'))}
            </button>
          </div>
        </div>
        <p class="admin-alert admin-alert--error" data-notes-error hidden role="alert"></p>
        <p class="admin-alert admin-settings__success" data-notes-success hidden role="status"></p>
        <div class="admin-settings__actions">
          <button class="admin-btn admin-btn--primary" type="button" data-notes-save>
            <span>${esc(t('admin.managerNotes.save'))}</span>
          </button>
        </div>
      </section>

      <section class="admin-section admin-settings__section admin-notes">
        <div class="admin-section__head">
          <h2 class="admin-section__title">
            ${icon('i-grid')} <span>${label('tallyTitle')}</span>
          </h2>
        </div>
        <div class="admin-notes__tally" data-notes-tally>
          ${tallyMarkup(saved.poll, profiles, tallyError)}
        </div>
      </section>`;

    bind();
  }

  function paintTally() {
    const host = root.querySelector('[data-notes-tally]');
    if (host) host.innerHTML = tallyMarkup(saved.poll, profiles, tallyError);
  }

  function sync() {
    draft = draftFromDom();
    return draft;
  }

  function bind() {
    root.querySelector('[data-add-option]')?.addEventListener('click', () => {
      const next = sync();
      if (next.poll.options.length >= MAX_POLL_OPTIONS) {
        showToast(t('admin.managerNotes.optionLimit'), 'error');
        return;
      }
      next.poll.options.push({ id: `o${next.poll.options.length + 1}`, text: { ar: '', en: '' } });
      draft = next;
      render();
    });

    root.querySelectorAll('[data-remove-option]').forEach((button) => {
      button.addEventListener('click', () => {
        const next = sync();
        if (next.poll.options.length <= MIN_POLL_OPTIONS) {
          showToast(t('admin.managerNotes.optionMinimum'), 'error');
          return;
        }
        const row = button.closest('[data-option-row]');
        const index = Array.from(root.querySelectorAll('[data-option-row]')).indexOf(row);
        next.poll.options.splice(index, 1);
        draft = next;
        render();
      });
    });

    root.querySelector('[data-new-poll]')?.addEventListener('click', () => {
      if (!window.confirm(t('admin.managerNotes.newPollConfirm'))) return;
      const next = sync();
      next.poll.id = '';
      next.poll.options = [
        { id: 'o1', text: { ar: '', en: '' } },
        { id: 'o2', text: { ar: '', en: '' } },
      ];
      draft = next;
      render();
      root.querySelector('[name="poll.question.ar"]')?.focus();
    });

    root.querySelector('[data-notes-save]')?.addEventListener('click', save);
  }

  function validate(next) {
    const message = next.managerMessage;
    const messageText = localizedText(message.text, getLocale());
    if (message.active && !messageText) return 'needMessage';

    const poll = next.poll;
    const question = localizedText(poll.question, getLocale());
    const options = poll.options
      .map((option) => ({ id: option.id, label: localizedText(option.text, getLocale()) }))
      .filter((option) => option.label);
    if (poll.active && (!question || options.length < MIN_POLL_OPTIONS)) return 'needPoll';
    return '';
  }

  async function save() {
    if (saving) return;
    const next = sync();
    const errorKey = validate(next);
    const errorEl = root.querySelector('[data-notes-error]');
    const successEl = root.querySelector('[data-notes-success]');
    if (errorEl) errorEl.hidden = true;
    if (successEl) successEl.hidden = true;
    if (errorKey) {
      if (errorEl) {
        errorEl.textContent = t(`admin.managerNotes.${errorKey}`);
        errorEl.hidden = false;
      }
      return;
    }

    /* A poll is counted per poll id, so the first save that carries a question
       gives it an id. Changing the words later keeps the same id and the same
       votes; "new poll" is what starts a clean count. A poll with nothing left
       in it keeps no id either, so the next question it is filled with starts a
       clean count instead of inheriting votes cast for the old one. */
    const usableOptions = next.poll.options.filter(
      (option) => option.text.ar.trim() || option.text.en.trim(),
    );
    let pollId = usableOptions.length >= MIN_POLL_OPTIONS ? next.poll.id : '';
    if (!pollId && usableOptions.length >= MIN_POLL_OPTIONS) {
      pollId = `p-${Date.now()}`;
    }

    const messageText = {
      ar: next.managerMessage.text.ar.trim(),
      en: next.managerMessage.text.en.trim(),
    };
    const messageAuthor = {
      ar: next.managerMessage.author.ar.trim(),
      en: next.managerMessage.author.en.trim(),
    };
    /* The date under the note is the day the words last changed, not the day
       any setting was saved: editing the poll alone leaves it alone. */
    const wordsChanged =
      messageText.ar !== saved.managerMessage.text.ar ||
      messageText.en !== saved.managerMessage.text.en ||
      messageAuthor.ar !== saved.managerMessage.author.ar ||
      messageAuthor.en !== saved.managerMessage.author.en;
    const hasWords = Boolean(messageText.ar || messageText.en);
    const managerMessage = {
      active: next.managerMessage.active,
      text: messageText,
      author: messageAuthor,
      date: hasWords ? (wordsChanged || !saved.managerMessage.date ? todayIsoDate() : saved.managerMessage.date) : '',
    };
    const poll = {
      active: next.poll.active,
      id: pollId,
      question: { ar: next.poll.question.ar.trim(), en: next.poll.question.en.trim() },
      options: next.poll.options
        .map((option, index) => ({
          id: option.id || `o${index + 1}`,
          text: { ar: option.text.ar.trim(), en: option.text.en.trim() },
        }))
        .filter((option) => option.text.ar || option.text.en),
    };

    saving = true;
    const button = root.querySelector('[data-notes-save]');
    if (button) button.disabled = true;
    try {
      const payload = {
        'settings.managerMessage': managerMessage,
        'settings.poll': poll,
        updatedBy: user?.uid || null,
        updatedAt: serverTimestamp(),
      };
      try {
        await updateDoc(SETTINGS_REF, payload);
      } catch (error) {
        /* A shop with no settings document yet: create it with just these two. */
        if (error?.code !== 'not-found') throw error;
        await setDoc(SETTINGS_REF, { settings: { managerMessage, poll } }, { merge: true });
      }
      saved = {
        ...saved,
        managerMessage: normalizeStoreSettings({ managerMessage }).managerMessage,
        poll: normalizeStoreSettings({ poll }).poll,
      };
      draft = { managerMessage, poll };
      render();
      paintTally();
      if (successEl) successEl.hidden = true;
      showToast(t('admin.managerNotes.saved'), 'success');
      const success = root.querySelector('[data-notes-success]');
      if (success) {
        success.textContent = t('admin.managerNotes.saved');
        success.hidden = false;
      }
      try {
        await writeAdminActivity({
          user,
          type: 'settings.saved',
          targetId: 'site',
          description: t('admin.managerNotes.activityDescription'),
        });
      } catch {
        /* the settings write already went through */
      }
    } catch (error) {
      const target = root.querySelector('[data-notes-error]');
      if (target) {
        target.textContent = `${t('admin.managerNotes.saveError')}${error?.code ? ` (${error.code})` : ''}`;
        target.hidden = false;
      }
    } finally {
      saving = false;
      const saveButton = root.querySelector('[data-notes-save]');
      if (saveButton) saveButton.disabled = false;
    }
  }

  async function load() {
    root.innerHTML = `<div class="admin-skeleton" aria-label="${esc(t('common.loading'))}"></div>`;
    try {
      const snapshot = await getDoc(SETTINGS_REF);
      if (destroyed) return;
      saved = normalizeStoreSettings(snapshot.exists() ? snapshot.data()?.settings : {});
      draft = {
        managerMessage: { ...saved.managerMessage },
        poll: {
          ...saved.poll,
          options: saved.poll.options.length
            ? saved.poll.options
            : [
              { id: 'o1', text: { ar: '', en: '' } },
              { id: 'o2', text: { ar: '', en: '' } },
            ],
        },
      };
      render();

      /* The tally is live: a vote on the shop shows up here without a reload. */
      const stopUsers = onSnapshot(
        USERS_REF,
        (value) => {
          profiles = value.docs.map((entry) => entry.data());
          paintTally();
        },
        (error) => {
          tallyError = `${t('admin.managerNotes.tallyUnavailable')}${error?.code ? ` (${error.code})` : ''}`;
          paintTally();
        },
      );
      listeners.push(stopUsers);
    } catch (error) {
      if (destroyed) return;
      root.innerHTML = `<p class="admin-alert admin-alert--error">${esc(t('admin.managerNotes.loadError'))}${error?.code ? ` (${esc(error.code)})` : ''}</p>`;
    }
  }

  const listeners = [];
  load();

  return {
    relabel() {
      if (destroyed) return;
      draft = draftFromDom();
      render();
    },
    destroy() {
      destroyed = true;
      listeners.forEach((stop) => {
        try {
          stop();
        } catch {
          /* already stopped */
        }
      });
    },
  };
}
