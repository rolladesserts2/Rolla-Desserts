/**
 * ROLLA DESSERTS — drag to compare two product photos.
 *
 * Two photos stacked in the same frame, both cover-fitted to that frame, with a
 * vertical handle the customer drags to wipe between them. No dependency, no
 * service: one element, pointer events and a clip path.
 */

export function clampPercent(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 50;
  return Math.min(100, Math.max(0, number));
}

export function compareLabel(lang = 'ar') {
  return lang === 'ar' ? 'قارن' : 'Compare';
}

export function compareBackLabel(lang = 'ar') {
  return lang === 'ar' ? 'رجوع' : 'Back';
}

export function createCompareView({ images, alt = '', lang = 'ar', start = 50 } = {}) {
  const [before, after] = Array.isArray(images) ? images : [];
  const wrap = document.createElement('div');
  wrap.className = 'compare';
  wrap.setAttribute('data-compare', '');
  wrap.innerHTML = `
    <img class="compare__img" src="${before || ''}" alt="${alt}" draggable="false" />
    <img class="compare__img compare__img--after" src="${after || ''}" alt="" draggable="false" />
    <div class="compare__handle" role="slider" tabindex="0"
         aria-label="${lang === 'ar' ? 'اسحب للمقارنة' : 'Drag to compare'}"
         aria-valuemin="0" aria-valuemax="100" aria-valuenow="${clampPercent(start)}">
      <span class="compare__grip" aria-hidden="true"></span>
    </div>`;

  const afterImg = wrap.querySelector('.compare__img--after');
  const handle = wrap.querySelector('.compare__handle');
  let percent = clampPercent(start);

  function paint() {
    afterImg.style.clipPath = `inset(0 0 0 ${percent}%)`;
    handle.style.left = `${percent}%`;
    handle.setAttribute('aria-valuenow', String(Math.round(percent)));
  }

  function setFromEvent(event) {
    const rect = wrap.getBoundingClientRect();
    if (!rect.width) return;
    percent = clampPercent(((event.clientX - rect.left) / rect.width) * 100);
    paint();
  }

  let dragging = false;
  wrap.addEventListener('pointerdown', (event) => {
    dragging = true;
    if (wrap.setPointerCapture && event.pointerId != null) wrap.setPointerCapture(event.pointerId);
    setFromEvent(event);
    event.preventDefault();
  });
  wrap.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    setFromEvent(event);
    event.preventDefault();
  });
  wrap.addEventListener('pointerup', () => {
    dragging = false;
  });
  wrap.addEventListener('pointercancel', () => {
    dragging = false;
  });
  handle.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    percent = clampPercent(percent + (event.key === 'ArrowRight' ? 4 : -4));
    paint();
    event.preventDefault();
  });

  paint();
  return wrap;
}
