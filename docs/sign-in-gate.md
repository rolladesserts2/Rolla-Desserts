# Sign-in gate

Ahmed's rule: a signed-out visitor can browse the menu, open a dish and read the
cart page, but cannot act. Every write needs an account.

## What a guest cannot do

1. Save a dish to favourites (the heart).
2. Rate a dish.
3. Write a review comment.
4. Post a photo.
5. Add a dish to the cart.
6. Send a message to the manager through the site.

## What stays open to everyone

- Browsing: home, menu, dish dialog, cart page, account page (sign-in form).
- The WhatsApp button on a dish ("اسأل عن الطبق على واتساب") and every `wa.me`
  link. This is the guest's way to ask about a dish, and it must never be
  gated.

## The message

Arabic: `سجل دخول الأول` with a link `ادخل أو اعمل حساب` to
`account.html`. English: `Sign in first` with `Sign in or create an account`.

The message appears next to what the guest pressed, not as a browser alert, and
carries the link so the next tap is the auth page. Nothing is written to
Firestore and nothing is stored on the device as a substitute: the guest heart
no longer saves locally.

## One helper

`js/core/sign-in-gate.js` holds the decision (pure, unit-tested):
`signInRequired({ signedIn })` and `signInHref(lang)`.

`js/ui/sign-in-gate.js` holds the presentation: `gateNotice({ lang })` renders
the message and the link into the surface that asked, and
`askSignIn({ lang, host })` returns `false` for a guest after painting the
notice, `true` for a signed-in customer.

## Surfaces to wire

| Surface | File | Where |
| --- | --- | --- |
| Heart | `js/ui/favourites-ui.js` | `toggle()` before `store.toggle(id)` |
| Rating / comment / photo | `js/ui/product-reviews.js`, `js/ui/customer-photos.js` | submit handler, before validation |
| Add to cart | `js/pages/menuPage.js` `addToCartFromModal()`, `js/ui/cakeDesigner.js`, `js/ui/accountPage.js` reorder, `js/ui/cartPage.js` reorder | before `addToCart(...)` |
| Manager message | `js/ui/public-feedback.js` | `submit` handler, before validation |

The heart also stops writing to the device store for guests: `mirror()` and
`store.toggle()` are only reached by an account.

## The guest cart that already exists

A cart saved on the device before this rule stays where it is. Opening the cart
shows the items and a line saying the order needs an account, with the sign-in
link; the items are not deleted, because deleting someone's choices is worse
than asking them to sign in. After they sign in the same cart is still there and
checkout works (checkout already refuses a guest).

## Verification

Signed out, Arabic and English, on the live site: press the heart, the rating,
the comment box, the photo picker, add to cart in the dish dialog, and send in
the contact form. Each shows the message, each lands on `account.html`, no
Firestore write, no local favourite stored. The WhatsApp button on a dish still
opens `wa.me` for a guest.
