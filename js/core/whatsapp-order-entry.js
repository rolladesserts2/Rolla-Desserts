/**
 * ROLLA DESSERTS — an order typed in from a WhatsApp message.
 *
 * The shape is the same one the site writes, with channel 'whatsapp' instead of
 * 'website', so the order lands in the same list the dashboard already shows and
 * the same rules checks apply. Nothing here invents a price: a line takes the
 * catalogue price, and any discount the owner gives goes in discountTotal.
 */

export function normalizeEntryLines(lines) {
  if (!Array.isArray(lines)) return [];
  return lines
    .map((line) => {
      const price = Number(line?.price);
      const quantity = Math.floor(Number(line?.quantity));
      const productId = String(line?.productId || '').trim();
      if (!productId || !Number.isFinite(price) || price < 0) return null;
      if (!Number.isFinite(quantity) || quantity < 1) return null;
      return {
        productId,
        name: {
          en: String(line?.name?.en || line?.name || productId),
          ar: String(line?.name?.ar || line?.name || productId),
        },
        price,
        quantity: Math.min(99, quantity),
        lineTotal: Math.round(price * Math.min(99, quantity) * 100) / 100,
      };
    })
    .filter(Boolean);
}

export function entryTotals(lines, discountTotal = 0) {
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const discount = Math.max(0, Math.min(Number(discountTotal) || 0, subtotal));
  const round = (value) => Math.round(value * 100) / 100;
  return { subtotal: round(subtotal), discountTotal: round(discount), total: round(subtotal - discount) };
}

export function buildWhatsAppOrderPayload({ reference, customer, lines, discountTotal = 0, locale = 'ar' } = {}) {
  const items = normalizeEntryLines(lines);
  if (!items.length) return { error: 'items' };
  const phone = String(customer?.phone || '').trim();
  if (!phone) return { error: 'phone' };
  const totals = entryTotals(items, discountTotal);
  const data = {
    reference: String(reference || ''),
    status: 'pending',
    userId: null,
    customer: {
      fullName: String(customer?.fullName || '').trim(),
      phone,
      address: String(customer?.address || '').trim(),
      landmark: String(customer?.landmark || '').trim(),
      notes: String(customer?.notes || '').trim(),
    },
    items: items.map((line) => ({
      productId: line.productId,
      name: line.name,
      nameEn: line.name.en,
      nameAr: line.name.ar,
      price: line.price,
      quantity: line.quantity,
      lineTotal: line.lineTotal,
    })),
    subtotal: totals.subtotal,
    total: totals.total,
    currency: 'EGP',
    paymentMethod: 'confirm-with-team',
    channel: 'whatsapp',
    locale: locale === 'en' ? 'en' : 'ar',
  };
  /* The rules compare total to subtotal - discountTotal only when a discount is
     there, so an order with no discount stays exactly subtotal == total. */
  if (totals.discountTotal > 0) data.discountTotal = totals.discountTotal;
  return { data };
}
