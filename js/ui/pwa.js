const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIosSafari =
  (/iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
  /safari/i.test(navigator.userAgent) &&
  !/(?:crios|fxios|edgios)/i.test(navigator.userAgent);
let installPrompt = null;

function hideInstallUi() {
  document.getElementById('pwaInstallButton')?.remove();
  document.getElementById('pwaInstallHint')?.remove();
}

if (!standalone) {
  if (isIosSafari) {
    const hint = document.createElement('p');
    hint.id = 'pwaInstallHint';
    hint.className = 'pwa-install-hint';
    hint.setAttribute('role', 'note');
    hint.textContent = document.documentElement.lang.toLowerCase().startsWith('ar')
      ? 'مشاركة > إضافة إلى الشاشة الرئيسية'
      : 'Share > Add to Home Screen';
    document.body.appendChild(hint);

    window.addEventListener('appinstalled', hideInstallUi);
  } else {
    const button = document.createElement('button');
    button.id = 'pwaInstallButton';
    button.className = 'pwa-install-button';
    button.type = 'button';
    button.textContent = document.documentElement.lang.toLowerCase().startsWith('ar')
      ? 'تثبيت التطبيق'
      : 'Install app';
    button.hidden = true;
    button.addEventListener('click', async () => {
      if (!installPrompt) return;
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice?.outcome === 'accepted') hideInstallUi();
      installPrompt = null;
    });
    document.body.appendChild(button);

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      installPrompt = event;
      button.hidden = false;
    });
    window.addEventListener('appinstalled', hideInstallUi);
  }
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { scope: './' })
    .catch((error) => console.error('Service worker registration failed.', error));
}
