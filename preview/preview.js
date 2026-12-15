/**
 * ROLLA DESSERTS — bold playful preview.
 *
 * Adds the things the mockup has that plain CSS cannot: the pink marquee, the
 * hero photo collage with its stickers, and the scroll motion. Nothing here
 * touches the shop's data or its behaviour.
 */

const PHOTOS = [
  'assets/images/products/0eMDVPi6DI6xuxU3YjLa.jpg',
  'assets/images/products/EyaGrH2Et7PQXIuFSP1y-2.jpg',
  'assets/images/products/1jdpLT0nc3BFxtiKXXxK-2.jpg',
  'assets/images/products/BVJ4nLclYgQ70bGVOLUP-2.jpg',
];

function marquee() {
  const bar = document.createElement('div');
  bar.className = 'preview-marquee';
  const line =
    '★ Freshly hand-rolled in Alexandria ★ Pre-order 24h ahead ★ Delivered daily ★ Freshly hand-rolled in Alexandria ★ Pre-order 24h ahead ★ Delivered daily';
  bar.innerHTML = `<div class="preview-marquee__track"><span>${line}</span><span aria-hidden="true">${line}</span></div>`;
  document.body.insertBefore(bar, document.body.firstChild);
  document.body.classList.add('has-preview-marquee');
}

function collage() {
  const hero = document.querySelector('.hero-grid-inner');
  if (!hero) return;
  const right = hero.lastElementChild;
  if (!right || right.querySelector('.preview-collage')) return;

  const box = document.createElement('div');
  box.className = 'preview-collage';
  box.innerHTML = PHOTOS.map(
    (src, index) =>
      `<div class="preview-collage__frame"><img src="${src}" alt="" ${index > 1 ? 'loading="lazy"' : ''} decoding="async" /></div>`,
  ).join('');
  box.insertAdjacentHTML(
    'beforeend',
    `<span class="preview-sticker preview-sticker--wow" style="top:-6px;left:-10px">Wow!</span>
     <span class="preview-sticker preview-sticker--24h" style="bottom:22%;right:-14px">Pre-order 24h</span>
     <span class="preview-sticker preview-sticker--butter" style="bottom:-10px;left:8%">100% real butter</span>
     <span class="preview-sticker preview-sticker--star" style="top:38%;left:-26px">Rolla<br />fresh</span>`,
  );
  right.insertBefore(box, right.firstChild);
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

marquee();
collage();
motion();
