/**
 * ROLLA DESSERTS — the WhatsApp order message.
 *
 * The customer never types the order. This builds the message from the same
 * order that is written to Firestore, so the shop reads exactly what the
 * dashboard shows: every item with its unit price, quantity and line total,
 * the discount if there is one, the total and the order reference.
 */

import { formatOrderDate } from './order-date.js';
import { whatsappLinkUrl } from '../store/settings-utils.js';

function text(value) {
  return String(value == null ? '' : value).trim();
}

function money(value, currency) {
  return `${Number(value) || 0} ${currency}`;
}

export function buildOrderMessage(order, lang = 'en') {
  const ar = lang === 'ar';
  const label = (arabic, english) => (ar ? arabic : english);
  const storedCurrency = text(order?.currency) || 'EGP';
  const currency = ar && storedCurrency === 'EGP' ? 'ج.م' : storedCurrency;
  const customer = order?.customer || {};
  const items = Array.isArray(order?.items) ? order.items : [];
  const subtotal = Number(order?.subtotal) || 0;
  const discount = Number(order?.discountTotal) || 0;
  const total = Number(order?.total) || 0;
  const reference = text(order?.reference);

  const parts = [
    label('مرحبًا رولا ديزرتس، عايز أطلب:', 'Hello ROLLA DESSERTS, I would like to order:'),
  ];

  if (reference) {
    parts.push(label(`رقم الطلب: ${reference}`, `Order: ${reference}`));
  }

  parts.push('');
  items.forEach((item) => {
    const quantity = Number(item?.quantity) || 0;
    const unit = Number(item?.price) || 0;
    const line = item?.lineTotal == null ? unit * quantity : Number(item.lineTotal) || 0;
    parts.push(
      `• ${text(item?.name)} × ${quantity} — ${money(unit, currency)} = ${money(line, currency)}`,
    );
  });

  parts.push('');
  parts.push(`${label('المجموع الفرعي', 'Subtotal')}: ${money(subtotal, currency)}`);
  if (discount > 0) {
    parts.push(`${label('الخصم', 'Discount')}: -${money(discount, currency)}`);
  }
  parts.push(`${label('الإجمالي', 'Total')}: ${money(total, currency)}`);
  parts.push('');
  parts.push(`${label('الاسم', 'Name')}: ${text(customer.fullName) || '—'}`);
  parts.push(`${label('الهاتف', 'Phone')}: ${text(customer.phone) || '—'}`);
  parts.push(`${label('العنوان', 'Address')}: ${text(customer.address) || '—'}`);
  if (text(order?.requestedDate)) {
    const day = formatOrderDate(text(order.requestedDate), ar ? 'ar' : 'en') || text(order.requestedDate);
    parts.push(`${label('يوم الطلب', 'Order day')}: ${day}`);
  }
  if (text(customer.landmark)) {
    parts.push(`${label('علامة مميزة', 'Landmark')}: ${text(customer.landmark)}`);
  }
  if (text(customer.notes)) {
    parts.push(`${label('ملاحظات', 'Notes')}: ${text(customer.notes)}`);
  }

  return parts.join('\n');
}

/* The shop's stored WhatsApp value: a number (chat with the prefilled order)
   or a group invite (the group opens, and the order stays in the dashboard). */
export function whatsappOrderUrl(target, message) {
  return whatsappLinkUrl(target, message);
}
