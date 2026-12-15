/**
 * ROLLA DESSERTS — ask about this dish on WhatsApp.
 *
 * The message starts with the dish name so the shop knows which product the
 * customer is asking about without a round of questions. The number is the
 * same shop line the rest of the site uses.
 */

export const SHOP_WHATSAPP = '201286273755';

export function productWhatsAppLink(name, lang = 'ar', number = SHOP_WHATSAPP) {
  const dish = String(name == null ? '' : name).trim();
  const message =
    lang === 'ar'
      ? `مرحبًا رولا ديزرتس، عايز أسأل عن «${dish}»`
      : `Hello ROLLA DESSERTS, I would like to ask about "${dish}"`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
