/**
 * ROLLA DESSERTS — the manager's note and the owner's poll.
 *
 * Both are written by the owner in the dashboard and live on the public
 * `storeSettings/site` document, so the home page shows them with no deploy and
 * an edit reaches an open page without a refresh (the home page listens live).
 *
 * A vote is one field on the voter's own document:
 *
 *   users/{uid}.pollVotes[<poll id>] = <option id>
 *
 * One account owns one document, so it holds one answer per poll. That is what
 * makes "one vote per signed-in account" true without a new collection and
 * without a new Firestore rule: `users/{uid}` is already writable by its owner
 * and readable by the owner of the shop, which is also where the tally comes
 * from.
 *
 * This module is the reading side only — no DOM, no Firestore — so the rules for
 * "what the customer sees" can be tested on their own.
 */

export const MAX_POLL_OPTIONS = 6;
export const MIN_POLL_OPTIONS = 2;

function text(value) {
  return String(value == null ? '' : value).trim();
}

/**
 * The text for `lang`, or the other language when this one is empty. A shop with
 * one language written is still readable in the other; an empty block is not.
 */
export function localizedText(value, lang) {
  const source = value && typeof value === 'object' ? value : {};
  const wanted = lang === 'ar' ? 'ar' : 'en';
  const other = wanted === 'ar' ? 'en' : 'ar';
  return text(source[wanted]) || text(source[other]);
}

/** A calendar date as the dashboard stores it: `YYYY-MM-DD`, nothing else. */
export function isDateString(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(text(value));
}

/** Today where the owner is, as the dashboard writes it. */
export function todayIsoDate(now = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * The manager's note as the home page shows it, or null when it is hidden or
 * empty. Hiding it is the owner's switch, and an empty note is never shown even
 * with the switch on.
 */
export function messageView(raw, lang) {
  if (!raw || raw.active !== true) return null;
  const body = localizedText(raw.text, lang);
  if (!body) return null;
  return {
    text: body,
    author: localizedText(raw.author, lang),
    date: isDateString(raw.date) ? text(raw.date) : '',
  };
}

/** The date under the note, in the page's language. Empty when there is none. */
export function formatMessageDate(value, lang) {
  if (!isDateString(value)) return '';
  const [year, month, day] = text(value).split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const tag = lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
  try {
    return new Intl.DateTimeFormat(tag, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return text(value);
  }
}

/** One option as the storefront and the tally both read it. */
function normalizeOption(option, index) {
  const source = option && typeof option === 'object' ? option : {};
  const id = text(source.id) || `o${index + 1}`;
  return { id, text: source.text && typeof source.text === 'object' ? source.text : {} };
}

/** Every option the owner wrote, in order, capped at the number the page can show. */
export function pollOptions(raw) {
  const list = Array.isArray(raw?.options) ? raw.options : [];
  return list.slice(0, MAX_POLL_OPTIONS).map(normalizeOption);
}

/**
 * The poll as the home page shows it, or null when it is off or not yet
 * answerable (no question, or fewer than two options with words in them).
 */
export function pollView(raw, lang) {
  if (!raw || raw.active !== true) return null;
  const id = text(raw.id);
  const question = localizedText(raw.question, lang);
  const options = pollOptions(raw)
    .map((option) => ({ id: option.id, label: localizedText(option.text, lang) }))
    .filter((option) => option.label);
  if (!id || !question || options.length < MIN_POLL_OPTIONS) return null;
  return { id, question, options };
}

/** The option this account picked for this poll, or '' when it has not voted. */
export function voteOf(profile, pollId) {
  const votes = profile && typeof profile === 'object' ? profile.pollVotes : null;
  const id = text(pollId);
  if (!id || !votes || typeof votes !== 'object') return '';
  return text(votes[id]);
}

/** The write a vote makes: one field, merged into the voter's own document. */
export function pollVotePayload(pollId, optionId) {
  const id = text(pollId);
  const choice = text(optionId);
  if (!id || !choice) return null;
  return { pollVotes: { [id]: choice } };
}

/**
 * Count one poll across the account documents.
 *
 * Only the current poll is counted, and only answers that name an option the
 * poll still offers, so a vote from an earlier poll or from an option the owner
 * has since removed cannot appear in the tally.
 */
export function tallyVotes(profiles, poll) {
  const id = text(poll?.id);
  const options = Array.isArray(poll?.options) ? poll.options : [];
  const counts = {};
  for (const option of options) counts[text(option.id)] = 0;
  if (!id) return { total: 0, counts, leaders: [] };

  let total = 0;
  for (const profile of Array.isArray(profiles) ? profiles : []) {
    const choice = voteOf(profile, id);
    if (!choice || !(choice in counts)) continue;
    counts[choice] += 1;
    total += 1;
  }
  const leaders = Object.keys(counts)
    .filter((optionId) => counts[optionId] > 0)
    .sort((a, b) => counts[b] - counts[a]);
  return { total, counts, leaders };
}

/** A share of the vote, 0–100, rounded for display. Zero votes means zero. */
export function pollPercent(count, total) {
  const votes = Number(total);
  const share = Number(count);
  if (!Number.isFinite(votes) || votes <= 0 || !Number.isFinite(share) || share <= 0) return 0;
  return Math.round((share / votes) * 100);
}
