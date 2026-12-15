/**
 * ROLLA DESSERTS — the home page's manager note and owner poll.
 *
 * Both read the public `storeSettings/site` document live, so when the owner
 * saves in the dashboard the open home page updates itself: editing or hiding
 * the note and opening or closing the poll never need a deploy.
 *
 * Voting is a write, so it asks for an account first, exactly like saving a
 * dish or leaving a review. The vote lands on the voter's own users document —
 * see js/core/manager-notes.js for why that is what makes it one vote per
 * account.
 */

import {
  doc,
  getDoc,
  onSnapshot,
  setDoc,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../store/firebase.js';
import { normalizeStoreSettings } from '../store/settings-utils.js';
import { currentUser, watchAuth } from '../store/auth.js';
import {
  formatMessageDate,
  messageView,
  pollVotePayload,
  pollView,
  voteOf,
} from '../core/manager-notes.js';
import { askSignIn } from './sign-in-gate.js';
import { writeWithRetry } from '../core/retry-write.js';

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function copy(lang) {
  if (lang === 'ar') {
    return {
      managerEyebrow: 'كلمة من صاحب المكان',
      pollEyebrow: 'رأيك يهمنا',
      voted: 'صوتك اتسجل، شكراً.',
      changed: 'صوتك اتغيّر.',
      voteError: 'الصوت مااتسجّلش، جرّب تاني.',
      saving: 'بنسجّل صوتك…',
      alreadyVoted: 'اختيارك الحالي',
    };
  }
  return {
    managerEyebrow: 'A word from the manager',
    pollEyebrow: 'Your opinion matters',
    voted: 'Your vote is in. Thank you.',
    changed: 'Your vote has been changed.',
    voteError: 'The vote did not save. Please try again.',
    saving: 'Saving your vote…',
    alreadyVoted: 'Your current choice',
  };
}

const lang = String(document.documentElement.lang || 'ar').toLowerCase().startsWith('ar')
  ? 'ar'
  : 'en';
const words = copy(lang);

const messageSection = document.getElementById('managerMessage');
const messageBody = messageSection?.querySelector('[data-manager-note-text]') || null;
const messageAuthor = messageSection?.querySelector('[data-manager-note-author]') || null;
const messageDate = messageSection?.querySelector('[data-manager-note-date]') || null;
const messageEyebrow = messageSection?.querySelector('[data-manager-note-eyebrow]') || null;

const pollSection = document.getElementById('ownerPoll');
const pollQuestion = pollSection?.querySelector('[data-owner-poll-question]') || null;
const pollOptionsHost = pollSection?.querySelector('[data-owner-poll-options]') || null;
const pollNote = pollSection?.querySelector('[data-owner-poll-note]') || null;
const pollEyebrow = pollSection?.querySelector('[data-owner-poll-eyebrow]') || null;

let settings = null;
let profile = null;
let saving = false;

/** This account's answer to the poll that is on the page right now. */
function currentVote() {
  return voteOf(profile, settings?.poll?.id);
}

if (messageEyebrow) messageEyebrow.textContent = words.managerEyebrow;
if (pollEyebrow) pollEyebrow.textContent = words.pollEyebrow;

function paintMessage() {
  if (!messageSection) return;
  const view = messageView(settings?.managerMessage, lang);
  if (!view) {
    messageSection.hidden = true;
    return;
  }
  const fallbackAuthor = settings?.business?.name?.[lang] || '';
  if (messageBody) messageBody.textContent = view.text;
  if (messageAuthor) {
    messageAuthor.textContent = view.author || fallbackAuthor;
    messageAuthor.hidden = !(view.author || fallbackAuthor);
  }
  if (messageDate) {
    messageDate.textContent = formatMessageDate(view.date, lang);
    messageDate.hidden = !view.date;
  }
  messageSection.hidden = false;
}

function say(text) {
  if (!pollNote) return;
  pollNote.textContent = text;
  pollNote.hidden = !text;
}

function paintPoll() {
  if (!pollSection) return;
  const poll = pollView(settings?.poll, lang);
  if (!poll) {
    pollSection.hidden = true;
    if (pollOptionsHost) pollOptionsHost.innerHTML = '';
    return;
  }
  pollSection.hidden = false;
  if (pollQuestion) pollQuestion.textContent = poll.question;
  if (!pollOptionsHost) return;

  const myVote = currentVote();
  pollOptionsHost.innerHTML = poll.options
    .map((option) => {
      const picked = option.id === myVote;
      return `
        <button class="owner-poll__option${picked ? ' is-picked' : ''}" type="button"
          data-poll-option="${escapeHtml(option.id)}"
          aria-pressed="${picked ? 'true' : 'false'}"
          ${saving ? 'disabled' : ''}>
          <span class="owner-poll__tick" aria-hidden="true"></span>
          <span class="owner-poll__label">${escapeHtml(option.label)}</span>
          ${picked ? `<span class="owner-poll__mine">${escapeHtml(words.alreadyVoted)}</span>` : ''}
        </button>`;
    })
    .join('');

  for (const button of pollOptionsHost.querySelectorAll('[data-poll-option]')) {
    button.addEventListener('click', () => {
      vote(button.getAttribute('data-poll-option'), button);
    });
  }
}

async function vote(optionId, host) {
  const poll = pollView(settings?.poll, lang);
  if (!poll || !optionId || saving) return;

  const allowed = await askSignIn({ host: host?.parentElement || pollOptionsHost });
  if (!allowed) return;

  const user = currentUser();
  if (!user) return;

  const payload = pollVotePayload(poll.id, optionId);
  if (!payload) return;

  const previous = currentVote();
  saving = true;
  say(words.saving);
  paintPoll();
  try {
    await writeWithRetry(() => setDoc(doc(db, 'users', user.uid), payload, { merge: true }));
    profile = {
      ...(profile || {}),
      pollVotes: { ...(profile?.pollVotes || {}), ...payload.pollVotes },
    };
    say(previous && previous !== optionId ? words.changed : words.voted);
  } catch (error) {
    console.warn('The vote did not save.', error);
    say(`${words.voteError}${error?.code ? ` (${error.code})` : ''}`);
  } finally {
    saving = false;
    paintPoll();
  }
}

function paintAll() {
  paintMessage();
  paintPoll();
}

if (messageSection || pollSection) {
  onSnapshot(
    doc(db, 'storeSettings', 'site'),
    (snapshot) => {
      settings = normalizeStoreSettings(snapshot.exists() ? snapshot.data()?.settings : {});
      paintAll();
    },
    (error) => {
      console.warn('The manager note and poll could not be loaded.', error);
      if (messageSection) messageSection.hidden = true;
      if (pollSection) pollSection.hidden = true;
    },
  );

  watchAuth((user) => {
    if (!user?.uid) {
      profile = null;
      say('');
      paintPoll();
      return;
    }
    getDoc(doc(db, 'users', user.uid))
      .then((snapshot) => {
        profile = snapshot.exists() ? snapshot.data() : {};
        paintPoll();
      })
      .catch(() => {
        profile = null;
        paintPoll();
      });
  });
}
