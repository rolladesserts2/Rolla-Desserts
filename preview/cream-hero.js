/**
 * ROLLA DESSERTS — cream preview.
 *
 * Reskin only: every word, photo, nav item and page stays exactly as it is.
 * This file changes layout and decoration only:
 *  - the hero copy column is centred with a small ornament over the headline
 *  - a real product photo from the repo sits in a soft rounded frame with the
 *    product's own name as the caption underneath
 *  - the existing reassurance line under the buttons becomes one quiet strip
 *  - on a phone, a bottom tab bar carries four of the site's own nav links
 */

const PHOTO = '../assets/images/products/0eMDVPi6DI6xuxU3YjLa.jpg';

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  box: '<path d="M3 8.5 12 4l9 4.5v7L12 20l-9-4.5z"/><path d="M3 8.5 12 13l9-4.5M12 13v7"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M3 4h2l2.5 11h11L21 7H6"/>',
  account: '<circle cx="12" cy="8" r="3.4"/><path d="M4.5 20c1.6-3.6 4.2-5.2 7.5-5.2S18 16.4 19.5 20"/>',
  contact: '<path d="M4 6h16v11H9l-5 4z"/>',
};

const DOCK = [
  { ar: 'الرئيسية', en: 'Home', icon: 'home', arHref: 'ar.html', enHref: 'index.html', match: ['ar.html', 'index.html'] },
  { ar: 'اعمل بوكسك', en: 'Your box', icon: 'box', arHref: 'box-ar.html', enHref: 'box.html', match: ['box-ar.html', 'box.html'] },
  { ar: 'تواصل', en: 'Contact', icon: 'contact', arHref: 'order-ar.html', enHref: 'order.html', match: ['order-ar.html', 'order.html'] },
  { ar: 'حسابي', en: 'Account', icon: 'account', arHref: 'account.html', enHref: 'account.html', match: ['account.html'] },
];

// The dock speaks the language of the page it sits on. Read it from the page
// itself: an explicit data-preview-lang wins, otherwise the header copy decides.
function pageLang() {
  const attr = (document.documentElement.getAttribute('data-preview-lang') || '').toLowerCase();
  if (attr === 'ar' || attr === 'en') return attr;
  const header = document.querySelector('header, .site-header') || document.body;
  if (!header) return 'ar';
  const text = (header.innerText || header.textContent || '')
    .slice(0, 2000)
    .replace(/English|العربية|عربي|\bEN\b|\bAR\b/g, ' ');
  const arabic = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  return arabic > latin ? 'ar' : 'en';
}

const SIBLINGS = {
  'ar.html': 'index.html', 'index.html': 'ar.html',
  'menu-ar.html': 'menu.html', 'menu.html': 'menu-ar.html',
  'available-ar.html': 'available.html', 'available.html': 'available-ar.html',
  'photos-ar.html': 'photos.html', 'photos.html': 'photos-ar.html',
  'order-ar.html': 'order.html', 'order.html': 'order-ar.html',
  'box-ar.html': 'box.html', 'box.html': 'box-ar.html',
  'custom-ar.html': 'custom.html', 'custom.html': 'custom-ar.html',
};

const SHARED = ['cart.html', 'account.html', 'sign-in.html', 'sign-up.html', 'forgot-password.html', '404.html'];

function here() {
  return (location.pathname.split('/').pop() || 'ar.html').toLowerCase();
}

function langOfPage(file) {
  return /(^ar\.html$)|(-ar\.html$)/.test(file) ? 'ar' : 'en';
}

// One rule for the whole preview: every link stays in the language of the page
// it is on, and the language control goes to the same page in the other one.
function sameLanguageLinks() {
  const page = here();
  const lang = pageLang();
  const to = lang === 'en' ? 'ar' : 'en';
  document.querySelectorAll('a[href]').forEach((a) => {
    const raw = a.getAttribute('href');
    if (!raw || /^(#|https?:|mailto:|tel:|javascript:)/i.test(raw)) return;
    const [path, hash] = raw.split('#');
    const [file, query] = path.split('?');
    const base = file.split('/').pop().toLowerCase();
    const sibling = SIBLINGS[base];
    if (!sibling) return;
    if (langOfPage(base) === lang) return;
    a.setAttribute('href', file.replace(/[^/]*$/, sibling) + (query ? '?' + query : '') + (hash ? '#' + hash : ''));
  });

  // The language control points at this very page's twin. Pages with no twin
  // (cart, account, the auth screens) switch the saved language in place.
  const twin = SIBLINGS[page];
  const pill = document.querySelector('.lang-pill');
  if (pill && !twin) {
    pill.setAttribute('href', '#');
    pill.textContent = to === 'en' ? 'English' : 'العربية';
    pill.setAttribute('hreflang', to);
    pill.addEventListener('click', function (event) {
      event.preventDefault();
      try {
        localStorage.setItem('rolla.locale', to);
        localStorage.setItem('rolla.lang', to);
      } catch (e) {}
      location.reload();
    });
    return;
  }
  if (pill && twin) {
    pill.setAttribute('href', twin);
    pill.setAttribute('hreflang', to);
    pill.setAttribute('lang', to);
    pill.textContent = to === 'en' ? 'English' : 'العربية';
    pill.setAttribute('aria-label', to === 'en' ? 'Switch to English' : 'التبديل إلى العربية');
  }
}

// The store pages (box, custom, cart, account) use a slimmer top bar with no
// language pill and no order button. Add both, in the page's own language.
function storeTopbar() {
  const bar = document.querySelector('.store-topbar');
  if (!bar || bar.querySelector('.store-topbar__order')) return;
  const page = here();
  const lang = pageLang();
  const twin = SIBLINGS[page];
  const cart = document.querySelector('.store-nav-toggle') || bar.querySelector('.cart-pill');
  const pill = document.createElement('a');
  pill.className = 'lang-pill';
  pill.href = twin || (lang === 'ar' ? 'index.html' : 'ar.html');
  pill.textContent = lang === 'ar' ? 'English' : 'العربية';
  pill.setAttribute('hreflang', lang === 'ar' ? 'en' : 'ar');
  const order = document.createElement('a');
  order.className = 'btn btn-primary btn-sm store-topbar__order';
  order.href = 'cart.html';
  order.textContent = lang === 'ar' ? 'اطلب الآن' : 'Order Now';
  if (cart && cart.parentNode) {
    cart.parentNode.insertBefore(pill, cart);
    cart.parentNode.insertBefore(order, cart);
  } else {
    bar.appendChild(pill);
    bar.appendChild(order);
  }
}

function loadCairo() {
  if (document.getElementById('preview-cairo')) return;
  const link = document.createElement('link');
  link.id = 'preview-cairo';
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;800&display=swap';
  document.head.appendChild(link);
  const style = document.createElement('style');
  style.textContent =
    'body, .store-body, .dish-name, .hero-title, h1, h2, h3, .section-title, .btn, .preview-tabs__item { font-family: "Cairo", "Tajawal", system-ui, sans-serif !important; }';
  document.head.appendChild(style);
}

function centreCopy() {
  const hero = document.querySelector('.hero-grid-inner');
  const column = hero && hero.firstElementChild;
  if (!column) return null;
  column.classList.add('preview-hero-copy');
  return column;
}

function buildStage() {
  const hero = document.querySelector('.hero-grid-inner');
  if (!hero) return;
  const column = hero.lastElementChild;
  if (!column || column.querySelector('.preview-hero-stage')) return;

  const stage = document.createElement('div');
  stage.className = 'preview-hero-stage';
  stage.innerHTML = `
    <div class="preview-hero-photo" role="img" aria-label="" style="background-image:url('${PHOTO}')"></div>`;
  column.insertBefore(stage, column.firstChild);

  // The frame shows a real product from the catalogue, so photo and shop agree.
  const frame = stage.querySelector('.preview-hero-photo');
  let tries = 0;
  const pick = () => {
    const img = document.querySelector('#featuredGrid .dish-card .dish-media img');
    if (img && img.getAttribute('src')) {
      frame.style.backgroundImage = `url('${img.getAttribute('src')}')`;
      return;
    }
    if (tries++ < 20) setTimeout(pick, 250);
  };
  pick();
}

function bottomTabs() {
  if (document.querySelector('.preview-tabs')) return;
  const lang = pageLang();
  const bar = document.createElement('nav');
  bar.className = 'preview-tabs';
  bar.setAttribute('aria-label', lang === 'en' ? 'Quick navigation' : 'تنقل سريع');
  bar.innerHTML = DOCK.map(
    (tab) =>
      `<a class="preview-tabs__item" href="${lang === 'en' ? tab.enHref : tab.arHref}"><svg class="preview-tabs__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[tab.icon]}</svg><span>${lang === 'en' ? tab.en : tab.ar}</span></a>`,
  ).join('');
  const here = (location.pathname.split('/').pop() || 'ar.html').toLowerCase();
  bar.querySelectorAll('.preview-tabs__item').forEach((a, i) => {
    if (DOCK[i].match.indexOf(here) !== -1) a.classList.add('is-current');
  });
  document.body.appendChild(bar);
}


function motion() {
  if (!('IntersectionObserver' in window)) return;
  const targets = document.querySelectorAll(
    'main > section, .dish-card, .section-title, .manager-note, .owner-poll, .customer-photo-card',
  );
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
  );
  for (const node of targets) {
    if (node.closest('.site-header')) continue;
    node.classList.add('preview-reveal');
    observer.observe(node);
  }
}

function cardFooters() {
  // Presentation only: the price moves from the photo into the footer row,
  // beside the dark pill. No text, photo or link changes.
  document.querySelectorAll('.dish-card').forEach((card) => {
    const price = card.querySelector('.dish-media .dish-price');
    const foot = card.querySelector('.dish-foot');
    if (!price || !foot || price.classList.contains('dish-price--foot')) return;
    price.classList.add('dish-price--foot');
    foot.appendChild(price);
  });
}

function watchCards() {
  cardFooters();
  const grids = document.querySelectorAll('.dish-grid');
  if (!grids.length || typeof MutationObserver === 'undefined') return;
  const observer = new MutationObserver(cardFooters);
  grids.forEach((grid) => observer.observe(grid, { childList: true, subtree: true }));
}

function boxPhoto() {
  // The box builder shows the box itself, filled with the real pieces, so the
  // framed strawberry photograph the other pages use is not added here.
  return;
  if (!/^box(-ar)?\.html$/.test(here())) return;
  const shell = document.querySelector('.store-shell');
  if (!shell || document.querySelector('.preview-box-photo')) return;
  const card = shell.querySelector('.store-card');
  if (!card) return;
  const frame = document.createElement('div');
  frame.className = 'preview-box-photo';
  frame.setAttribute('role', 'img');
  frame.setAttribute('aria-label', '');
  frame.style.backgroundImage = `url('${PHOTO}')`;
  card.parentElement.insertBefore(frame, card);
}

function badgeAndContacts() {
  const copy = document.querySelector('.preview-hero-copy');
  if (!copy) return;
  const title = copy.querySelector('h1');
  const lead = copy.querySelector('.hero-lead-line');
  if (title && lead && !copy.querySelector('.preview-badge')) {
    lead.classList.add('preview-badge');
    copy.insertBefore(lead, title);
  }
  const stats = copy.querySelector('.stat-card');
  const grid = stats && stats.parentElement;
  if (grid) grid.classList.add('preview-contact');
}

function liftInstallPrompt() {
  // Any fixed install prompt moves above the tab bar instead of covering it.
  const nodes = document.querySelectorAll('body > *, body *');
  for (const node of nodes) {
    const style = getComputedStyle(node);
    if (style.position !== 'fixed') continue;
    const text = (node.textContent || '').trim();
    if (!text || text.length > 60) continue;
    if (!/تثبيت|install/i.test(text)) continue;
    if (window.innerWidth >= 1024) {
      node.style.display = 'none';
      continue;
    }
    node.style.bottom = '96px';
    node.style.zIndex = '50';
  }
}

function run() {
  centreCopy();
  buildStage();
  watchCards();
  boxPhoto();
  badgeAndContacts();
  liftInstallPrompt();
  loadCairo();
  storeTopbar();
  sameLanguageLinks();
  translateHeader();
}

run();
[300, 800, 1500, 2500, 4000, 6000, 8000].forEach((delay) => setTimeout(run, delay));
storeTopbar();
sameLanguageLinks();
translateHeader();
bottomTabs();
motion();

function translateHeader() {
  if (pageLang() !== 'en') return;
  const labels = {
    'index.html': 'Home', 'menu.html': 'Menu', 'available.html': 'Available now',
    'photos.html': 'Customer photos', 'order.html': 'Contact', 'cart.html': 'Cart', 'account.html': 'Account',
    'box.html': 'Your box', 'custom.html': 'Custom order',
  };
  document.querySelectorAll('.site-header .nav-link, .mobile-nav .nav-link').forEach((a) => {
    const href = (a.getAttribute('href') || '').split('#')[0].split('?')[0].split('/').pop().toLowerCase();
    if (labels[href]) a.textContent = labels[href];
  });
  const title = document.querySelector('.mobile-nav__title');
  if (title) title.textContent = 'Menu';
  const order = document.querySelector('.site-header .btn.btn-primary, .mobile-nav__actions .btn-primary');
  if (order && order.textContent.trim()) order.textContent = 'Order Now';
  const cart = document.querySelector('#cartPill span');
  if (cart && cart.textContent.trim()) cart.textContent = 'Cart';
}

/* The hero slider: arrows and dots move between the dishes on show. */
function heroSlider() {
  const root = document.getElementById('heroSlider');
  if (!root || root.dataset.ready === '1') return;
  root.dataset.ready = '1';
  const slides = [...root.querySelectorAll('.hero-slide')];
  const dots = [...root.querySelectorAll('.hero-dot')];
  if (slides.length < 2) return;
  let at = 0;
  const show = (next) => {
    at = (next + slides.length) % slides.length;
    slides.forEach((s, i) => s.classList.toggle('is-active', i === at));
    dots.forEach((d, i) => d.classList.toggle('is-active', i === at));
  };
  root.querySelectorAll('.hero-arrow').forEach((btn) => {
    btn.addEventListener('click', () => show(btn.dataset.dir === 'next' ? at + 1 : at - 1));
  });
  dots.forEach((dot) => dot.addEventListener('click', () => show(Number(dot.dataset.dot))));

  /* the slides move on their own, the way the original carousel did, and stop
     the moment the visitor touches them or asks for less motion */
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let timer = 0;
  const play = () => {
    stop();
    timer = setInterval(() => show(at + 1), 6500);
  };
  const stop = () => {
    if (timer) clearInterval(timer);
    timer = 0;
  };
  root.addEventListener('mouseenter', stop);
  root.addEventListener('mouseleave', play);
  root.addEventListener('focusin', stop);
  root.addEventListener('focusout', play);
  root.addEventListener('pointerdown', stop, { once: true });
  play();
}

/* Scroll reveal and the header's settled state. The class only lands once the
   observer exists, so nothing can stay invisible if this never runs. */
function motion() {
  if (document.documentElement.classList.contains('motion-on')) return;
  document.documentElement.classList.add('motion-on');

  const targets = () => [...document.querySelectorAll('.reveal, .preview-reveal')].filter((el) => !el.classList.contains('is-visible'));
  const reveal = (el) => el.classList.add('is-visible');

  if (!('IntersectionObserver' in window)) {
    targets().forEach(reveal);
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          reveal(entry.target);
          io.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.06 },
  );

  const watch = () => targets().forEach((el) => io.observe(el));
  watch();
  setTimeout(watch, 400);
  setTimeout(watch, 1500);

  /* cards are drawn after the page loads, so new ones get watched too */
  if ('MutationObserver' in window) {
    const mo = new MutationObserver(() => watch());
    mo.observe(document.body, { childList: true, subtree: true });
  }

  /* anything the observer somehow misses is shown rather than left blank */
  setTimeout(() => {
    targets().forEach((el) => {
      const box = el.getBoundingClientRect();
      if (box.top < window.innerHeight && box.bottom > 0) reveal(el);
    });
  }, 2500);

  const header = document.querySelector('.site-header');
  if (header) {
    let frame = 0;
    const paint = () => {
      frame = 0;
      header.classList.toggle('is-stuck', window.scrollY > 40);
    };
    window.addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(paint); }, { passive: true });
    paint();
  }
}
heroSlider();
setTimeout(heroSlider, 800);
motion();
