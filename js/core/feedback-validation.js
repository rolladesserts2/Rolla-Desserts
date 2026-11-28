const MESSAGE_NAME_LIMIT = 80;
const MESSAGE_PHONE_LIMIT = 25;
const MESSAGE_TEXT_LIMIT = 1000;

export function normalizeContactMessage(input = {}) {
  const name = String(input.name || '').trim();
  const phone = String(input.phone || '').trim();
  const message = String(input.message || '').trim();
  const phoneDigits = phone.replace(/\D/g, '');
  if (
    !name ||
    name.length > MESSAGE_NAME_LIMIT ||
    !/^[+0-9() .-]{7,25}$/.test(phone) ||
    phoneDigits.length < 7 ||
    phoneDigits.length > 15 ||
    !message ||
    message.length > MESSAGE_TEXT_LIMIT
  ) {
    throw new Error('invalid-contact-message');
  }
  return { name, phone, message };
}

export function normalizeReviewSubmission(input = {}) {
  const name = String(input.name || '').trim();
  const rating = Number(input.rating);
  const text = String(input.text || '').trim();
  if (!name || name.length > 80 || !Number.isInteger(rating) || rating < 1 || rating > 5 || !text || text.length > 1000) {
    throw new Error('invalid-review');
  }
  return { name, rating, text };
}
