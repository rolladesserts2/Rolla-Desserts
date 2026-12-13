const toggle = document.getElementById('navToggle');
const mobileNav = document.getElementById('mobileNav') || document.getElementById('storeNav');
const storeNav = mobileNav?.id === 'storeNav';

function isNavClosed() {
  return storeNav ? !mobileNav.classList.contains('is-open') : mobileNav.classList.contains('hidden');
}

function closeMobileNav({ restoreFocus = false } = {}) {
  if (!toggle || !mobileNav || isNavClosed()) return;
  if (storeNav) mobileNav.classList.remove('is-open');
  else mobileNav.classList.add('hidden');
  toggle.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('nav-open');
  if (restoreFocus) toggle.focus();
}

if (toggle && mobileNav) {
  toggle.addEventListener('click', () => {
    const opening = isNavClosed();
    if (storeNav) mobileNav.classList.toggle('is-open', opening);
    else mobileNav.classList.toggle('hidden', !opening);
    toggle.setAttribute('aria-expanded', String(opening));
    document.body.classList.toggle('nav-open', opening);
  });

  mobileNav.addEventListener('click', (event) => {
    if (event.target.closest('a[href]')) closeMobileNav();
  });

  mobileNav.querySelectorAll('[data-nav-close]').forEach((button) => {
    button.addEventListener('click', () => closeMobileNav({ restoreFocus: true }));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMobileNav({ restoreFocus: true });
  });

  window.addEventListener('resize', () => {
    const breakpoint = storeNav ? '(min-width: 48em)' : '(min-width: 64em)';
    if (window.matchMedia(breakpoint).matches) closeMobileNav();
  });
}

const currentPage = location.pathname.split('/').pop() || 'index.html';
document.querySelectorAll('a[href]').forEach((link) => {
  const href = link.getAttribute('href');
  if (!href || /^(?:https?:|mailto:|tel:|#)/i.test(href)) return;
  const linkedPage = href.split('#')[0].split('/').pop();
  if (linkedPage === currentPage) link.classList.add('is-active');
});

function updateCartBadge() {
  const badge = document.getElementById('cartBadge');
  if (!badge) return;
  try {
    const cart = JSON.parse(localStorage.getItem('rolla.cart') || '{"items":[]}');
    const count = Array.isArray(cart.items)
      ? cart.items.reduce((total, item) => total + (Number(item.quantity) || 0), 0)
      : 0;
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.hidden = count === 0;
  } catch (error) {
    badge.textContent = '0';
    badge.hidden = true;
  }
}

document.getElementById('cartPill')?.addEventListener('click', () => {
  window.location.href = 'cart.html';
});
window.addEventListener('storage', (event) => {
  if (event.key === 'rolla.cart') updateCartBadge();
});
window.addEventListener('rolla:cart-updated', updateCartBadge);
updateCartBadge();
