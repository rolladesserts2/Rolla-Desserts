/**
 * ROLLA DESSERTS — cream preview hero.
 *
 * Puts the product photograph on the hero as a floating studio shot with a
 * warm glow and two small badges, and sets the two-line display headline.
 * No borrowed artwork: the glow is CSS, the photograph is Rolla's own.
 */

const PHOTO = 'assets/images/products/0eMDVPi6DI6xuxU3YjLa.jpg';

const COPY = {
  ar: {
    lineOne: 'رولز معمولة بمزاج',
    lineTwo: 'طعم يوديك في حتة تانية',
    badgeOne: 'توصل الإسكندرية',
    badgeTwo: 'الحجز قبلها بـ 24 ساعة',
  },
  en: {
    lineOne: 'Rolled by hand,',
    lineTwo: 'tastes like somewhere else',
    badgeOne: 'Delivered in Alexandria',
    badgeTwo: 'Pre-order 24h ahead',
  },
};

function isArabic() {
  return document.documentElement.lang === 'ar' || document.documentElement.dir === 'rtl';
}

function setHeadline(copy) {
  const title = document.querySelector('.hero-title');
  if (!title) return;
  title.innerHTML = `${copy.lineOne}<br /><span class="text-gradient">${copy.lineTwo}</span>`;
}

function buildStage(copy) {
  const hero = document.querySelector('.hero-grid-inner');
  if (!hero) return;
  const column = hero.lastElementChild;
  if (!column || column.querySelector('.preview-hero-stage')) return;

  const stage = document.createElement('div');
  stage.className = 'preview-hero-stage';
  stage.innerHTML = `
    <span class="preview-hero-glow" aria-hidden="true"></span>
    <div class="preview-hero-photo">
      <img src="${PHOTO}" alt="" fetchpriority="high" decoding="async" />
    </div>
    <span class="preview-badge preview-badge--one"><span class="preview-badge__dot"></span>${copy.badgeOne}</span>
    <span class="preview-badge preview-badge--two"><span class="preview-badge__dot preview-badge__dot--green"></span>${copy.badgeTwo}</span>`;
  column.insertBefore(stage, column.firstChild);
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
setHeadline(copy);
buildStage(copy);
motion();
