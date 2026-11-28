import { subscribeToCart } from '../core/cart.js';

export function initHomepage() {
  const revealElements = document.querySelectorAll('.reveal');

  // If IntersectionObserver is unavailable, make all content visible immediately.
  if (!('IntersectionObserver' in window)) {
    revealElements.forEach((el) => el.classList.add('is-visible'));
  } else {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    const observerOptions = {
      root: null,
      rootMargin: '0px 0px -10% 0px',
      threshold: 0.1,
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          if (prefersReducedMotion) {
            entry.target.style.opacity = '1';
            entry.target.style.transform = 'none';
          } else {
            entry.target.classList.add('is-visible');
          }
          observer.unobserve(entry.target);
        }
      });
    }, observerOptions);

    revealElements.forEach((el) => {
      observer.observe(el);
    });
  }

    // Fallback: ensure all reveal elements become visible after 1.5s
    // in case the observer doesn't fire (e.g., element already in view)
    setTimeout(() => {
      revealElements.forEach((el) => {
        if (!el.classList.contains('is-visible')) {
          el.classList.add('is-visible');
          el.style.opacity = '1';
          el.style.transform = 'none';
        }
      });
    }, 1500);
  const badge = document.getElementById('cartBadge');
  if (badge) {
    subscribeToCart((cart) => {
      const count = cart.items.reduce((sum, item) => sum + item.quantity, 0);
      badge.textContent = count;
      badge.hidden = count === 0;
    });
  }

  // Cinematic intro (progressive enhancement, session-scoped)
  const intro = document.getElementById('introOverlay');
  if (intro && !sessionStorage.getItem('rolla.introShown')) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reducedMotion) {
      intro.hidden = false;
      intro.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';

      const closeIntro = () => {
        intro.hidden = true;
        intro.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        sessionStorage.setItem('rolla.introShown', '1');
      };

      document.getElementById('introEnter')?.addEventListener('click', closeIntro);
      document.getElementById('introSkip')?.addEventListener('click', closeIntro);
      // Auto-close after 2 seconds
      setTimeout(closeIntro, 2000);
    }
  }
}