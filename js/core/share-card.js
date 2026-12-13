/**
 * ROLLA DESSERTS — the words on a shared product card.
 *
 * Pure helpers so the caption and the layout maths can be tested without a
 * canvas. The picture itself is drawn in the browser.
 */

export const STORY_SIZE = Object.freeze({ width: 1080, height: 1920 });

export function shareCaption(product, lang = 'ar', priceText = '') {
  const ar = lang === 'ar';
  const name = product?.name?.[lang] || product?.name?.en || product?.id || '';
  const lines = [
    ar ? `${name} من رولا ديزرتس` : `${name} from Rolla Desserts`,
    priceText ? (ar ? `السعر: ${priceText}` : `Price: ${priceText}`) : '',
    ar ? 'اطلبها من rolladesserts2.github.io' : 'Order it at rolladesserts2.github.io',
  ].filter(Boolean);
  return lines.join('\n');
}

export function shareFilename(product) {
  const base = String(product?.id || 'rolla')
    .replace(/[^a-zA-Z0-9-_]/g, '')
    .slice(0, 40) || 'rolla';
  return `rolla-${base}.png`;
}

/** Where each block sits on the 1080x1920 story card. */
export function storyLayout() {
  return {
    photo: { x: 90, y: 300, width: 900, height: 900, radius: 48 },
    title: { x: 540, y: 1320, maxWidth: 900 },
    price: { x: 540, y: 1420 },
    footer: { x: 540, y: 1700 },
  };
}
