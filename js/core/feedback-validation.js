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
