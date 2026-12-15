/**
 * ROLLA DESSERTS — the day the customer wants the order.
 *
 * Every order is placed at least a day ahead, so the date field starts on
 * tomorrow and never accepts a day in the past. Dates are kept as plain
 * calendar days (YYYY-MM-DD), the same shape the dashboard shows, so no
 * timezone can move an order to the wrong day.
 */

export const ORDER_LEAD_DAYS = 1;

/** Local calendar day as YYYY-MM-DD, never UTC (UTC would shift the day). */
export function toISODate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(date, days) {
  const next = new Date(date.getTime());
  next.setDate(next.getDate() + days);
  return next;
}

/** The earliest day an order may be placed for. */
export function earliestOrderDate(now = new Date()) {
  return toISODate(addDays(now, ORDER_LEAD_DAYS));
}

export function isISODate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** A day that exists on the calendar, not just one that looks like a date. */
export function isRealDate(value) {
  if (!isISODate(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

/** Whether an order may be placed for this day. */
export function isValidOrderDate(value, now = new Date()) {
  if (!isRealDate(value)) return false;
  return value >= earliestOrderDate(now);
}

const AR_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];
const AR_DAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "الخميس 17 ديسمبر" / "Thursday 17 December", readable at a glance. */
export function formatOrderDate(value, lang = 'ar') {
  if (!isRealDate(value)) return '';
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const weekday = date.getDay();
  if (lang === 'ar') return `${AR_DAYS[weekday]} ${day} ${AR_MONTHS[month - 1]}`;
  return `${EN_DAYS[weekday]} ${day} ${EN_MONTHS[month - 1]}`;
}
