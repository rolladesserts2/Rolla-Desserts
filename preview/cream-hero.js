/**
 * ROLLA DESSERTS — cream preview.
 *
 * Sets the home hero the way the approved mockup does: a real product photo in
 * a soft rounded frame with a caption underneath, a centred two-line headline
 * with a small ornament, two pill buttons, a one-line reassurance strip, and on
 * a phone a bottom tab bar. No borrowed artwork anywhere.
 */

const PHOTO = '../assets/images/products/0eMDVPi6DI6xuxU3YjLa.jpg';

const COPY = {
  ar: {
    lineOne: 'مذاق يدوي..',
    lineTwo: 'يليق بلحظاتك الخاصة',
    caption: 'رول الباردة بالشوكولاتة البلجيكية الفاخرة',
    strip: 'توصيل داخل الإسكندرية · الحجز قبلها بـ 24 ساعة',
    featured: 'مختارات اليوم',
    addLabel: 'أضف للسلة',
    tabs: ['الرئيسية', 'المنيو', 'السلة', 'حسابي'],
    hrefs: ['index.html', 'menu-ar.html', 'cart.html', 'account.html'],
  },
  en: {
    lineOne: 'Made by hand,',
    lineTwo: 'for your own moments',
    caption: 'Signature Belgian chocolate roll',
    strip: 'Delivered inside Alexandria · Pre-order 24h ahead',
    featured: "Today's picks",
    addLabel: 'Add to cart',
    tabs: ['Home', 'Menu', 'Cart', 'Account'],
    hrefs: ['index.html', 'menu.html', 'cart.html', 'account.html'],
  },
};

function isArabic() {
  return document.documentElement.lang === 'ar' || document.documentElement.dir === 'rtl';
}

function refineHeadline(copy) {
  const title = document.querySelector('.hero-title');
  if (!title) return;
  title.innerHTML = `${copy.lineOne}<br /><span class="text-gradient">${copy.lineTwo}</span>`;
  const copyColumn = title.closest('.hero-grid-inner')?.firstElementChild;
  if (copyColumn) copyColumn.classList.add('preview-hero-copy');
}

function buildStage(copy) {
  const hero = document.querySelector('.hero-grid-inner');
  if (!hero) return;
  const column = hero.lastElementChild;
  if (!column || column.querySelector('.preview-hero-stage')) return;

  const stage = document.createElement('div');
  stage.className = 'preview-hero-stage';
  stage.innerHTML = `
    <div class="preview-hero-photo">
      <img src="${PHOTO}" alt="" fetchpriority="high" decoding="async" />
    </div>
    <p class="preview-hero-caption">${copy.caption}</p>`;
  column.insertBefore(stage, column.firstChild);
}

function reassuranceStrip(copy) {
  const copyColumn = document.querySelector('.preview-hero-copy');
  if (!copyColumn || copyColumn.querySelector('.preview-strip')) return;
  const strip = document.createElement('p');
  strip.className = 'preview-strip';
  strip.textContent = copy.strip;
  const actions = copyColumn.querySelector('.btn')?.parentElement;
  if (actions) actions.insertAdjacentElement('afterend', strip);
  else copyColumn.appendChild(strip);
}

function featuredTitle(copy) {
  const titles = document.querySelectorAll('.section-title');
  const first = titles[0];
  if (first) first.textContent = copy.featured;
  const cta = copy.tabs ? copy.addLabel : '';
  document.querySelectorAll('#featuredGrid .dish-cta').forEach((node) => {
    node.textContent = cta;
  });
}

function bottomTabs(copy) {
  if (document.querySelector('.preview-tabs')) return;
  const bar = document.createElement('nav');
  bar.className = 'preview-tabs';
  bar.setAttribute('aria-label', copy.featured);
  bar.innerHTML = copy.tabs
    .map(
      (label, index) =>
        `<a class="preview-tabs__item" href="${copy.hrefs[index]}"><span class="preview-tabs__dot" aria-hidden="true"></span>${label}</a>`,
    )
    .join('');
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

const copy = isArabic() ? COPY.ar : COPY.en;
refineHeadline(copy);
buildStage(copy);
reassuranceStrip(copy);
featuredTitle(copy);
bottomTabs(copy);
motion();
