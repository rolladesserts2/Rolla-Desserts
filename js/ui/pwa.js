const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIosSafari =
  (/iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
  /safari/i.test(navigator.userAgent) &&
  !/(?:crios|fxios|edgios)/i.test(navigator.userAgent);

const DISMISS_KEY = 'rolla.installHintDismissed';

/* The redesign preview is a copy of the site under /preview/. It has no service
   worker of its own (the worker lives at the site root, so the preview's URL for
   it 404s) and the install prompt does not belong in a preview the owner is
   clicking through, where its bar floats over the cart. Both are skipped there. */
const isPreview = /\/preview\//.test(window.location.pathname);

let installPrompt = null;

/* The language a page is actually showing. A page opened with ?lang=en still
   carries lang="ar" in its markup until the page script runs, so the query
   string wins until the document language changes for real. */
let explicitLang = '';
const initialLang = (document.documentElement.lang || '').toLowerCase();

function urlLang() {
  try {
    return (new URLSearchParams(window.location.search).get('lang') || '').toLowerCase();
  } catch (error) {
    return '';
  }
}

function resolveLang() {
  if (explicitLang) return explicitLang;
  return urlLang() || (document.documentElement.lang || 'ar').toLowerCase();
}

function isArabic() {
  return resolveLang().startsWith('ar');
}

function refreshInstallLabels() {
  const arabic = isArabic();
  const button = document.getElementById('pwaInstallButton');
  if (button) button.textContent = arabic ? 'تثبيت التطبيق' : 'Install app';
  const hint = document.getElementById('pwaInstallHint');
  if (hint) {
    const text = hint.querySelector('.pwa-install-hint__text');
    if (text) text.textContent = arabic ? 'مشاركة > إضافة إلى الشاشة الرئيسية' : 'Share > Add to Home Screen';
    const close = hint.querySelector('.pwa-install-hint__close');
    if (close) {
      close.setAttribute('aria-label', arabic ? 'إغلاق' : 'Dismiss');
      close.title = arabic ? 'إغلاق' : 'Dismiss';
    }
  }
}

/* Follow the displayed language: the i18n layer writes lang/dir on <html>. */
if (typeof MutationObserver === 'function') {
  new MutationObserver(() => {
    const now = (document.documentElement.lang || '').toLowerCase();
    if (now && now !== initialLang) {
      explicitLang = now;
      refreshInstallLabels();
    }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'dir'] });
}
window.addEventListener('rolla:language', refreshInstallLabels);

function wasDismissed() {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === '1';
  } catch (error) {
    return false;
  }
}

function rememberDismissed() {
  try {
    window.localStorage.setItem(DISMISS_KEY, '1');
  } catch (error) {
    // Private mode: the close still works for this page view.
  }
}

// Keep the floating pill from sitting on top of the last fields or buttons of the page.
function reserveSpace(element) {
  const height = element ? Math.ceil(element.getBoundingClientRect().height) : 0;
  document.body.style.paddingBottom = height ? `${height + 28}px` : '';
}

function hideInstallUi(remember) {
  document.getElementById('pwaInstallButton')?.remove();
  document.getElementById('pwaInstallHint')?.remove();
  document.body.style.paddingBottom = '';
  if (remember) rememberDismissed();
}

function buildCloseButton() {
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'pwa-install-hint__close';
  close.setAttribute('aria-label', isArabic() ? 'إغلاق' : 'Dismiss');
  close.title = isArabic() ? 'إغلاق' : 'Dismiss';
  close.textContent = '\u00d7';
  return close;
}

if (!isPreview && !standalone && !wasDismissed()) {
  if (isIosSafari) {
    const hint = document.createElement('div');
    hint.id = 'pwaInstallHint';
    hint.className = 'pwa-install-hint';
    hint.setAttribute('role', 'note');

    const text = document.createElement('span');
    text.className = 'pwa-install-hint__text';
    text.textContent = isArabic()
      ? 'مشاركة > إضافة إلى الشاشة الرئيسية'
      : 'Share > Add to Home Screen';

    const close = buildCloseButton();
    close.addEventListener('click', () => hideInstallUi(true));

    hint.append(text, close);
    document.body.appendChild(hint);
    refreshInstallLabels();
    window.requestAnimationFrame(() => reserveSpace(hint));
    window.addEventListener('resize', () => reserveSpace(hint));
    window.addEventListener('appinstalled', () => hideInstallUi(true));
  } else {
    const button = document.createElement('button');
    button.id = 'pwaInstallButton';
    button.className = 'pwa-install-button';
    button.type = 'button';
    button.textContent = isArabic() ? 'تثبيت التطبيق' : 'Install app';
    button.hidden = true;
    button.addEventListener('click', async () => {
      if (!installPrompt) return;
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      // Installed or declined: either way the pill has done its job.
      if (choice) hideInstallUi(true);
      installPrompt = null;
    });
    document.body.appendChild(button);
    refreshInstallLabels();

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      installPrompt = event;
      button.hidden = false;
      window.requestAnimationFrame(() => reserveSpace(button));
    });
    window.addEventListener('appinstalled', () => hideInstallUi(true));
  }
}

if (!isPreview && 'serviceWorker' in navigator) {
  /* Registered with the published cache version, so pressing the dashboard's
     cache-clear control installs a new worker and a new cache instead of
     waiting for the browser to notice on its own. */
  let version = 0;
  try {
    version = Number(window.localStorage?.getItem('rolla.siteCacheVersion')) || 0;
  } catch {
    version = 0;
  }
  const worker = version ? `./sw.js?v=${version}` : './sw.js';
  /* A new worker means the page was built from older files. Reload once so the
     HTML and the scripts always come from the same version. */
  let reloading = false;
  if (typeof navigator.serviceWorker.addEventListener === 'function') {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });
  }

  navigator.serviceWorker.register(worker, { scope: './' })
    .then((registration) => registration.update().catch(() => {}))
    .catch((error) => console.error('Service worker registration failed.', error));
}
