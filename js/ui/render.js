const FALLBACK_IMAGE = 'assets/images/rolla/og-rolla.jpg';

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function localized(value, lang) {
  if (typeof value === 'string') return value;
  return value?.[lang] || value?.en || '';
}

export function renderDishCards(dishes, container, options = {}) {
  const { lang = 'en', currency = 'EGP', categories = [], ui = {} } = options;

  container.innerHTML = dishes.map((dish, index) => {
    const category = categories.find((entry) => entry.id === dish.category);
    const name = localized(dish.name, lang);
    const description = localized(dish.desc, lang);

    return (
      '<button type="button" class="dish-card reveal is-visible" style="--d:' + (index % 3) * 70 + 'ms" ' +
        'data-id="' + escapeHtml(dish.id) + '" aria-label="' + escapeHtml(name) + '">' +
        '<span class="dish-media">' +
          '<img src="' + escapeHtml(dish.img || FALLBACK_IMAGE) + '" alt="' + escapeHtml(name) + '" loading="lazy" />' +
          '<span class="dish-badge" aria-hidden="true">' + escapeHtml(category?.emoji || '🍰') + '</span>' +
          '<span class="dish-price">' + escapeHtml(dish.price + ' ' + currency) + '</span>' +
        '</span>' +
        '<span class="dish-body">' +
          '<span class="dish-name">' + escapeHtml(name) + '</span>' +
          '<span class="dish-desc">' + escapeHtml(description) + '</span>' +
          '<span class="dish-foot">' +
            '<span class="dish-meta">' + escapeHtml(ui.twoPhotos || (lang === 'ar' ? 'صورتان' : '2 photos')) + '</span>' +
            '<span class="dish-cta">' + escapeHtml(ui.viewOrder || (lang === 'ar' ? 'عرض واطلب' : 'View & Order')) + ' →</span>' +
          '</span>' +
        '</span>' +
      '</button>'
    );
  }).join('');

  container.querySelectorAll('img').forEach((image) => {
    image.addEventListener('error', () => {
      if (image.dataset.fallback) return;
      image.dataset.fallback = '1';
      image.src = FALLBACK_IMAGE;
    });
  });
}
