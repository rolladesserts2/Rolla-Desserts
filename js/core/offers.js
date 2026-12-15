const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const CAIRO_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Cairo',
  calendar: 'gregory',
  numberingSystem: 'latn',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function dateKey(value) {
  if (typeof value === 'string' && DATE_PATTERN.test(value)) return value;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const parts = Object.fromEntries(
    CAIRO_DATE_FORMATTER.formatToParts(date).map(({ type, value: part }) => [type, part]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function normalizeOffer(raw) {
  return {
    ...raw,
    id: String(raw.id || ''),
    title: {
      en: String(raw.title?.en || ''),
      ar: String(raw.title?.ar || ''),
    },
    discountType: String(raw.discountType || ''),
    discountValue: Number(raw.discountValue),
    startDate: String(raw.startDate || ''),
    endDate: String(raw.endDate || ''),
    appliesTo: String(raw.appliesTo || ''),
    targetId: String(raw.targetId || ''),
    enabled: raw.enabled === true,
  };
}

export function validateOffer(offer) {
  const errors = {};
  if (!String(offer.title?.en || '').trim()) errors['title.en'] = 'required';
  if (!String(offer.title?.ar || '').trim()) errors['title.ar'] = 'required';
  if (!['percentage', 'fixed'].includes(offer.discountType)) errors.discountType = 'type';
  const value = Number(offer.discountValue);
  if (!Number.isFinite(value) || value <= 0 || (offer.discountType === 'percentage' && value > 100)) {
    errors.discountValue = 'value';
  }
  if (!DATE_PATTERN.test(String(offer.startDate || ''))) errors.startDate = 'date';
  if (!DATE_PATTERN.test(String(offer.endDate || ''))) errors.endDate = 'date';
  if (
    DATE_PATTERN.test(String(offer.startDate || '')) &&
    DATE_PATTERN.test(String(offer.endDate || '')) &&
    offer.endDate < offer.startDate
  ) {
    errors.endDate = 'range';
  }
  if (!['product', 'category', 'order'].includes(offer.appliesTo)) errors.appliesTo = 'scope';
  if (offer.appliesTo === 'order' ? Boolean(offer.targetId) : !String(offer.targetId || '').trim()) {
    errors.targetId = 'target';
  }
  return errors;
}

export function isOfferActive(offer, now = new Date()) {
  if (!offer || offer.enabled !== true) return false;
  const today = dateKey(now);
  return Boolean(today && DATE_PATTERN.test(offer.startDate) && DATE_PATTERN.test(offer.endDate))
    && offer.startDate <= today
    && offer.endDate >= today;
}

/**
 * The instant an offer stops being valid: the end of its last day, in Cairo
 * time. null when the offer has no usable end date.
 */
export function offerEndsAt(offer) {
  if (!offer || !DATE_PATTERN.test(String(offer.endDate || ''))) return null;
  const ends = new Date(`${offer.endDate}T23:59:59+02:00`);
  return Number.isNaN(ends.getTime()) ? null : ends;
}

/**
 * The offer a countdown should follow: the active one that ends soonest. null
 * when nothing is running, so the block hides instead of counting to nothing.
 */
export function countdownOffer(offers = [], now = new Date()) {
  const running = (Array.isArray(offers) ? offers : [])
    .filter((offer) => isOfferActive(offer, now))
    .map((offer) => ({ offer, endsAt: offerEndsAt(offer) }))
    .filter((entry) => entry.endsAt && entry.endsAt.getTime() > now.getTime())
    .sort((a, b) => a.endsAt - b.endsAt);
  return running.length ? running[0] : null;
}

export function offerDiscount(price, offer) {
  const amount = Number(price);
  const value = Number(offer?.discountValue);
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(value) || value <= 0) return 0;
  const rawDiscount = offer.discountType === 'percentage' ? amount * value / 100 : value;
  return roundCurrency(Math.min(amount, rawDiscount));
}

export function bestProductOffer(product, offers = [], now = new Date()) {
  return offers
    .filter((offer) => isOfferActive(offer, now) && (
      (offer.appliesTo === 'product' && offer.targetId === String(product?.id || '')) ||
      (offer.appliesTo === 'category' && offer.targetId === String(product?.category || product?.categoryId || ''))
    ))
    .map((offer) => ({ offer, discount: offerDiscount(product?.price, offer) }))
    .sort((a, b) => b.discount - a.discount || a.offer.id.localeCompare(b.offer.id))[0]?.offer || null;
}

export function calculateCartPricing(items = [], offers = [], now = new Date()) {
  const pricedLines = items.map((item) => {
    const originalPrice = Number(item.price) || 0;
    const offer = bestProductOffer(item, offers, now);
    const discount = offer ? offerDiscount(originalPrice, offer) : 0;
    return {
      ...item,
      originalPrice,
      price: roundCurrency(originalPrice - discount),
      discountTotal: roundCurrency(discount * Number(item.quantity || 0)),
      appliedOffer: offer,
      lineTotal: roundCurrency((originalPrice - discount) * Number(item.quantity || 0)),
    };
  });
  const subtotal = roundCurrency(pricedLines.reduce((sum, line) => sum + line.originalPrice * line.quantity, 0));
  const productDiscount = roundCurrency(pricedLines.reduce((sum, line) => sum + line.discountTotal, 0));
  const orderOffers = offers
    .filter((offer) => offer.appliesTo === 'order' && isOfferActive(offer, now))
    .map((offer) => ({ offer, discount: offerDiscount(subtotal, offer) }))
    .sort((a, b) => b.discount - a.discount || a.offer.id.localeCompare(b.offer.id));
  const orderOffer = orderOffers[0];

  if (orderOffer && orderOffer.discount > productDiscount) {
    return {
      subtotal,
      discountTotal: orderOffer.discount,
      total: roundCurrency(subtotal - orderOffer.discount),
      appliedOffer: orderOffer.offer,
      lines: pricedLines.map((line) => ({
        ...line,
        price: line.originalPrice,
        discountTotal: 0,
        appliedOffer: null,
        lineTotal: roundCurrency(line.originalPrice * line.quantity),
      })),
    };
  }

  return {
    subtotal,
    discountTotal: productDiscount,
    total: roundCurrency(subtotal - productDiscount),
    appliedOffer: null,
    lines: pricedLines,
  };
}
