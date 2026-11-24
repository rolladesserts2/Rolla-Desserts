/**
 * ROLLA DESSERTS — shared header behaviour.
 *
 * The mobile navigation is progressively enhanced: without JavaScript the
 * navigation remains visible, and the toggle stays hidden. With JavaScript the
 * nav becomes a dismissible panel with focus management and scroll locking.
 */

import { t } from '../core/i18n.js';

const DESKTOP_MEDIA_QUERY = '(min-width: 48em)';

function setInert(element, inert) {
  if (!element) {
    return;
  }

  if (inert) {
    element.setAttribute('inert', '');
  } else {
    element.removeAttribute('inert');
  }
}

export function initHeader() {
  const header = document.querySelector('[data-site-header]');
  const nav = document.querySelector('[data-site-nav]');
  const toggle = document.querySelector('[data-nav-toggle]');
  const main = document.querySelector('main');
  const footer = document.querySelector('.site-footer');

  if (!header || !nav || !toggle) {
    return;
  }

  const desktop = window.matchMedia(DESKTOP_MEDIA_QUERY);
  let isOpen = false;
  let lastFocused = null;

  function getNavLinks() {
    return Array.from(nav.querySelectorAll('a[href]'));
  }

  function focusFirstLink() {
    // Force style calculation so the panel is no longer visibility:hidden
    // before focus is moved into it.
    nav.getBoundingClientRect();
    getNavLinks()[0]?.focus();
  }

  function updateToggleLabel() {
    toggle.setAttribute('aria-label', t(isOpen ? 'nav.closeMenu' : 'nav.openMenu'));
  }

  function setPageInert(inert) {
    setInert(main, inert);
    setInert(footer, inert);
  }

  function setOpen(nextOpen, { restoreFocus = false } = {}) {
    if (desktop.matches && nextOpen) {
      return;
    }

    isOpen = nextOpen;
    nav.classList.toggle('is-open', isOpen);
    toggle.setAttribute('aria-expanded', String(isOpen));
    document.body.classList.toggle('nav-open', isOpen);
    setInert(nav, !isOpen && !desktop.matches);
    setPageInert(isOpen);
    updateToggleLabel();

    if (isOpen) {
      lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : toggle;
      focusFirstLink();
    } else if (restoreFocus) {
      const focusTarget = lastFocused instanceof HTMLElement ? lastFocused : toggle;
      focusTarget.focus();
    }
  }

  function syncViewport() {
    if (desktop.matches) {
      if (isOpen) {
        setOpen(false);
      }
      setInert(nav, false);
      setPageInert(false);
      document.body.classList.remove('nav-open');
      toggle.setAttribute('aria-expanded', 'false');
      nav.classList.remove('is-open');
      isOpen = false;
      updateToggleLabel();
      return;
    }

    setInert(nav, !isOpen);
  }

  toggle.addEventListener('click', () => {
    setOpen(!isOpen, { restoreFocus: isOpen });
  });

  nav.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a[href]')) {
      setOpen(false);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (!isOpen || event.key !== 'Escape') {
      return;
    }

    event.preventDefault();
    setOpen(false, { restoreFocus: true });
  });

  document.addEventListener('click', (event) => {
    if (!isOpen || !(event.target instanceof Node)) {
      return;
    }

    if (!header.contains(event.target)) {
      setOpen(false);
    }
  });

  if (typeof desktop.addEventListener === 'function') {
    desktop.addEventListener('change', syncViewport);
  } else {
    desktop.addListener(syncViewport);
  }

  document.addEventListener('localechange', updateToggleLabel);

  let scrollFrame = 0;
  function syncScrolledState() {
    scrollFrame = 0;
    header.classList.toggle('is-scrolled', window.scrollY > 4);
  }

  window.addEventListener(
    'scroll',
    () => {
      if (scrollFrame) {
        return;
      }
      scrollFrame = window.requestAnimationFrame(syncScrolledState);
    },
    { passive: true },
  );

  updateToggleLabel();
  syncScrolledState();
  syncViewport();
}
