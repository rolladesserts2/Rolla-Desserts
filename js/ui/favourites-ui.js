/**
 * ROLLA DESSERTS — the heart next to a dish.
 *
 * One click listener on the page covers every card and the product dialog, so
 * a dish rendered after the page loaded still works. The heart is drawn filled
 * when the dish is saved and outlined when it is not.
 */

import { favourites } from '../core/favourites.js';
import { askSignIn } from './sign-in-gate.js';
import { favouriteCountText } from '../core/favourites-count.js';

const HEART =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<path d="M12 20.5 4.6 13.4a4.9 4.9 0 0 1 0-7 4.9 4.9 0 0 1 7 0l.4.4.4-.4a4.9 4.9 0 0 1 7 0 4.9 4.9 0 0 1 0 7Z" ' +
  'fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

export function heartMarkup(id, label) {
  return (
    `<span class="dish-fav" role="button" tabindex="0" data-fav="${String(id)}"` +
    ` aria-pressed="false" aria-label="${label}">${HEART}</span>`
  );
}

export function initFavouritesUi({ root = typeof document !== 'undefined' ? document : null } = {}) {
  const idle = { refresh() {} };
  if (!root) return idle;
  const store = favourites();
  let lastProductId = '';
  let signedIn = null;

  const lang = () => (String(root.documentElement?.lang || 'ar').toLowerCase().startsWith('ar') ? 'ar' : 'en');
  const loadSync = () => import('../store/favourites-sync.js').catch(() => null);

  async function knownSignedIn() {
    if (signedIn !== null) return signedIn;
    const auth = await import('../store/auth.js').catch(() => null);
    signedIn = Boolean(auth && typeof auth.currentUser === 'function' && auth.currentUser());
    return signedIn;
  }

  function countElement() {
    const heart = root.querySelector('#dishModal [data-fav]');
    if (!heart) return null;
    const panel = heart.parentElement;
    let el = panel ? panel.querySelector('[data-fav-count]') : null;
    if (!el && panel) {
      el = root.createElement('span');
      el.className = 'modal__fav-count';
      el.setAttribute('data-fav-count', '');
      el.setAttribute('aria-hidden', 'true');
      heart.insertAdjacentElement('afterend', el);
    }
    return el;
  }

  /* The public count of accounts that saved the dish, drawn under the heart.
     A guest reads the same number; their own heart stays on their device. */
  async function paintCount(productId) {
    const el = countElement();
    if (!el) return;
    const id = String(productId || '');
    let count = 0;
    if (id) {
      const sync = await loadSync();
      count = sync ? await sync.readFavouriteCount(id) : 0;
    }
    const text = favouriteCountText(count, lang());
    el.textContent = text;
    el.hidden = !text;
  }

  function mirror(productId, saved) {
    loadSync().then(async (sync) => {
      if (!sync || !(await knownSignedIn())) return;
      const result = await sync.mirrorFavourite(productId, saved);
      const heart = root.querySelector('#dishModal [data-fav]');
      if (result.synced && heart && heart.getAttribute('data-fav') === String(productId)) paintCount(productId);
    });
  }

  /* The heart in the product dialog is written into the page as Arabic markup,
     so an English page showed "أضف للمفضلة". Its spoken label follows the page
     language and the saved state, like the hearts drawn on the cards. */
  function heartLabel(saved) {
    const ar = lang() === 'ar';
    if (saved) return ar ? 'شيل من المفضلة' : 'Remove from favourites';
    return ar ? 'أضف للمفضلة' : 'Add to favourites';
  }

  function paint() {
    root.querySelectorAll('[data-fav]').forEach((el) => {
      const id = el.getAttribute('data-fav');
      if (!id) return;
      const saved = store.has(id);
      el.classList.toggle('is-saved', saved);
      el.setAttribute('aria-pressed', saved ? 'true' : 'false');
      if (el.closest('#dishModal')) el.setAttribute('aria-label', heartLabel(saved));
    });
  }

  async function toggle(el) {
    const id = el.getAttribute('data-fav');
    if (!id) return;
    /* A guest heart does nothing at all: no device copy, no Firestore write. */
    const host = el.closest('#dishModal .modal__actions') || el.closest('.dish-card') || el.parentElement || root.body;
    if (!(await askSignIn({ host, root }))) return;
    store.toggle(id);
    paint();
    mirror(id, store.has(id));
    if (el.closest('#dishModal')) paintCount(id);
  }

  /* A browser can be running a copy of this file from its cache beside this
     one, and both copies would toggle the dish on the same tap, so the heart
     never moved. This listener sits on the window in the capture phase, which
     runs before any copy's document listener, and it stops the tap there: the
     dish flips exactly once whatever else is loaded. */
  if (typeof window !== 'undefined') {
    window.addEventListener(
      'click',
      (event) => {
        const target = event.target;
        const heart = target && target.closest ? target.closest('[data-fav]') : null;
        if (!heart) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        toggle(heart);
      },
      true,
    );
  }

  root.addEventListener(
    'click',
    (event) => {
      /* A copy of this file that a browser still holds from before the page
         version bump can be running beside this one. The event object is the
         one thing both copies share, so it carries the "already handled" mark
         and a single tap never toggles the dish twice. */
      if (event.__rollaFavHandled) return;
      const heart = event.target.closest('[data-fav]');
      if (heart || event.target.closest('.dish-card')) event.__rollaFavHandled = true;
      if (heart) {
        event.preventDefault();
        event.stopPropagation();
        toggle(heart);
        return;
      }
      const card = event.target.closest('.dish-card[data-id], .dish-card[data-dish-id]');
      if (card) {
        lastProductId = card.getAttribute('data-id') || card.getAttribute('data-dish-id') || '';
        const modalHeart = root.querySelector('#dishModal [data-fav]');
        if (modalHeart && lastProductId) {
          modalHeart.setAttribute('data-fav', lastProductId);
          modalHeart.setAttribute('aria-pressed', store.has(lastProductId) ? 'true' : 'false');
          modalHeart.classList.toggle('is-saved', store.has(lastProductId));
          paint();
        }
        if (lastProductId) paintCount(lastProductId);
      }
    },
    true,
  );

  root.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (event.__rollaFavHandled) return;
      const heart = event.target.closest('[data-fav]');
      if (!heart) return;
      event.__rollaFavHandled = true;
      event.preventDefault();
      event.stopPropagation();
      toggle(heart);
    },
    true,
  );

  store.subscribe(paint);
  paint();

  /* Cards are drawn after this module starts, so the hearts they carry have to
     be painted when they arrive. Without this a reload showed every heart as
     empty and a tap removed the favourite instead of adding it. */
  if (typeof MutationObserver === 'function' && root.body) {
    let queued = 0;
    const observer = new MutationObserver((records) => {
      const added = records.some((record) =>
        [...record.addedNodes].some(
          (node) => node.nodeType === 1 && (node.matches?.('[data-fav]') || node.querySelector?.('[data-fav]')),
        ),
      );
      if (!added) return;
      clearTimeout(queued);
      queued = setTimeout(paint, 60);
    });
    observer.observe(root.body, { childList: true, subtree: true });
  }

  return { refresh: paint };
}

/* One page, one set of listeners. The module arrives twice: the page includes
   it, and the card renderer imports it for the heart markup. Two copies each
   toggled the dish, so one tap saved and unsaved it in the same breath and the
   heart never moved. */
const STARTED = '__rollaFavouritesUiStarted';
if (typeof document !== 'undefined' && !document[STARTED]) {
  document[STARTED] = true;
  const start = () => initFavouritesUi();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
