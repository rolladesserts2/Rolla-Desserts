# Firebase setup required for ROLLA DESSERTS

The frontend is complete and runs without a backend for browsing and cart
building. The following pieces must be configured in the Firebase console
**with the owner's explicit approval** before accounts, orders and the owner
dashboard can work against real data.

No configuration, rules or backend file in this repository was changed. This
document only describes what is missing.

## 1. Firestore collections used

| Collection / document | Purpose | Who writes |
| --- | --- | --- |
| `users/{uid}` | Customer profile: `username`, `fullName`, `phone`, `address`, `landmark` | the signed-in customer |
| `orders/{orderId}` | Real order: `reference`, `status`, `userId`, `customer`, `items`, `subtotal`, `total`, `currency`, `paymentMethod`, `channel`, `locale`, `createdAt`, `updatedAt`; owner status changes add `updatedBy` and `statusHistory` | anyone may create a valid order; active owners read/list/update |
| `adminUsers/{uid}` | Trusted owner assignment: `{ role: 'owner', active: true }` | Firebase console / trusted admin only |
| `storeSettings/site` | Published website content and business settings | owners only |
| `storeSettings/siteDraft` | Draft website content | owners only |

The admin Settings module stores business, opening-hours, delivery and social
values under the top-level `settings` field of the existing
`storeSettings/site` document. It merges that field so the published `content`
and its publish metadata remain intact. Public pages use the bundled hardcoded
values when no corresponding saved setting exists.

`products` and `categories` are the approved public catalogue collections for
the implemented Products admin and storefront pages. No bundled catalogue
documents are migrated automatically. An empty collection is intentionally
rendered as an empty catalogue.

## 2. Owner authorisation

Owner access is checked in `js/store/auth.js`:

1. A Firebase custom claim (`owner: true` or `admin: true`) on the user's ID
   token, **or**
2. A document `adminUsers/{uid}` with `{ role: 'owner', active: true }`.

Nothing is read from `localStorage`, and no role is accepted from the browser.
The three intended owners (Ahmed, Heba, Adel) must be assigned explicitly:

- Create their accounts through the normal sign-up page, then copy each UID
  from Firebase Authentication → Users.
- Add `adminUsers/{uid}` with `role: 'owner'` in the console, **or** set the
  custom claim with a trusted Admin SDK script.

Until one of those exists, the dashboard shows “Owner access only”.

## 3. Username authentication — why it is safe

Customers sign in with **username + password**; no email is requested.

The username is normalised (lower-case, 3–24 chars) and mapped
deterministically to an internal Firebase Auth identifier
(`username@users.rolla-desserts.app`). This is **not** a lookup table and no
username→email directory is stored or exposed. Firebase Auth itself enforces
uniqueness of that identifier, so two customers cannot claim the same username.

Passwords are sent only to Firebase Auth. They are never written to Firestore
or `localStorage`. The synthetic address is never shown in the UI.

A Cloud Function is **not** required for this design. It would only become
necessary if you later want to change a username after sign-up, or to enforce
additional username policies server-side.

Password recovery is deliberately handled by the team (see
`forgot-password.html`) because there is no real email address to send a reset
link to.

## 4. Suggested Firestore rules (require approval before deployment)

This is the exact proposed rules block for the current checkout and admin
orders screen. It is documentation only; review and publish it in the Firebase
console yourself.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function signedIn() { return request.auth != null; }
    function activeOwner() {
      return signedIn()
        && exists(/databases/$(database)/documents/adminUsers/$(request.auth.uid))
        && get(/databases/$(database)/documents/adminUsers/$(request.auth.uid)).data.role == 'owner'
        && get(/databases/$(database)/documents/adminUsers/$(request.auth.uid)).data.active == true;
    }
    function isOwner() {
      return signedIn() && (
        request.auth.token.owner == true ||
        request.auth.token.admin == true ||
        (exists(/databases/$(database)/documents/adminUsers/$(request.auth.uid))
         && get(/databases/$(database)/documents/adminUsers/$(request.auth.uid)).data.role == 'owner'
         && get(/databases/$(database)/documents/adminUsers/$(request.auth.uid)).data.active == true)
      );
    }

    function validOrderLocation(location) {
      return location is map
        && location.keys().hasOnly(['lat', 'lng', 'accuracy'])
        && location.keys().hasAll(['lat', 'lng', 'accuracy'])
        && location.lat is number
        && location.lat >= -90
        && location.lat <= 90
        && location.lng is number
        && location.lng >= -180
        && location.lng <= 180
        && location.accuracy is number
        && location.accuracy >= 0;
    }

    function validOrderCustomer(customer) {
      return customer is map
        && customer.keys().hasOnly(['fullName', 'phone', 'address', 'landmark', 'notes', 'location'])
        && customer.keys().hasAll(['fullName', 'phone', 'address', 'landmark', 'notes'])
        && customer.fullName is string
        && customer.phone is string
        && customer.address is string
        && customer.landmark is string
        && customer.notes is string
        && (!('location' in customer) || validOrderLocation(customer.location));
    }

    function validOrder(data) {
      return data.keys().hasOnly([
          'reference', 'status', 'userId', 'customer', 'items', 'subtotal',
          'total', 'currency', 'paymentMethod', 'channel', 'locale',
          'createdAt', 'updatedAt'
        ])
        && data.keys().hasAll([
          'reference', 'status', 'userId', 'customer', 'items', 'subtotal',
          'total', 'currency', 'paymentMethod', 'channel', 'locale',
          'createdAt', 'updatedAt'
        ])
        && data.reference is string
        && data.reference.size() > 0
        && data.reference.size() <= 40
        && data.status == 'pending'
        && (data.userId == null || (signedIn() && data.userId == request.auth.uid))
        && validOrderCustomer(data.customer)
        && data.items is list
        && data.items.size() > 0
        && data.subtotal is number
        && data.subtotal >= 0
        && data.total is number
        && data.total == data.subtotal
        && data.currency == 'EGP'
        && data.paymentMethod == 'confirm-with-team'
        && data.channel == 'website'
        && data.locale in ['ar', 'en']
        && data.createdAt is timestamp
        && data.updatedAt is timestamp;
    }

    match /adminUsers/{uid} {
      allow read: if isOwner();
      allow write: if false; // console / Admin SDK only
    }

    match /users/{uid} {
      allow read, update: if signedIn() && request.auth.uid == uid;
      allow create: if signedIn() && request.auth.uid == uid;
      allow delete: if false;
    }

    match /orders/{id} {
      allow create: if validOrder(request.resource.data);
      allow get, list: if activeOwner();
      allow update: if activeOwner()
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly([
          'status', 'updatedBy', 'updatedAt', 'statusHistory'
        ])
        && request.resource.data.status in [
          'pending', 'confirmed', 'preparing', 'out-for-delivery', 'delivered', 'cancelled'
        ]
        && request.resource.data.updatedBy == request.auth.uid
        && request.resource.data.updatedAt is timestamp
        && request.resource.data.statusHistory is list;
      allow delete: if false;
    }

    match /storeSettings/{docId} {
      allow read: if true;
      allow write: if isOwner();
    }

    match /products/{productId} {
      allow read: if true;
      allow create, update: if isOwner();
      allow delete: if false; // deletion remains disabled until separately approved
    }

    match /categories/{categoryId} {
      allow read: if true;
      allow create, update: if isOwner();
      allow delete: if false;
    }
  }
}
```

Notes:

- `storeSettings/site` is publicly readable so the storefront can render the
  published content; only owners can write it.
- `products` and `categories` are publicly readable for the catalogue. Owners
  may create/update products and categories once the proposed rules are
  deployed; deletion is intentionally denied until a later explicit approval.
- Product image fields must remain repository-managed paths or same-origin
  `/assets/` or `/images/` URLs. The UI does not use Firebase Storage or any
  paid/third-party image service.
- Orders are deliberately owner-only for both individual reads and collection
  queries. This also means the existing customer account page cannot read its
  order history under these rules; checkout remains guest-capable and can still
  create orders.
- Customer `location` is optional. When provided, rules require a map containing
  only numeric `lat`, `lng`, and `accuracy` values, with latitude and longitude
  constrained to valid coordinate ranges.
- `validOrder` enforces the checkout's exact top-level fields and customer
  fields. Firestore Rules cannot iterate through an arbitrary list to validate
  every item map; if item-level validation is required as a security boundary,
  order creation must move behind a trusted server endpoint.

## 5. Orders and payment

`js/store/cart.js` creates a real `orders` document only after the customer
ticks the confirmation checkbox. The success screen appears only after
Firestore resolves. There is **no online payment integration** in this
project; the order stores `paymentMethod: 'confirm-with-team'` and the UI says
so explicitly.

A WhatsApp hand-off is also offered, using the verified number
`01286273755`, for customers who prefer that channel.

Delivery fees are editable under the admin settings, but are not added to
submitted orders until the deployed Firestore rules and order payload are
updated together. The current rules require `total == subtotal` and reject
unknown top-level fields. To enable fees, replace `validOrder` with this
version, then update checkout to include `deliveryFee` and set
`total = subtotal + deliveryFee`:

```javascript
function validOrder(data) {
  return data.keys().hasOnly([
      'reference', 'status', 'userId', 'customer', 'items', 'subtotal',
      'deliveryFee', 'total', 'currency', 'paymentMethod', 'channel', 'locale',
      'createdAt', 'updatedAt'
    ])
    && data.keys().hasAll([
      'reference', 'status', 'userId', 'customer', 'items', 'subtotal',
      'deliveryFee', 'total', 'currency', 'paymentMethod', 'channel', 'locale',
      'createdAt', 'updatedAt'
    ])
    && data.reference is string
    && data.reference.size() > 0
    && data.reference.size() <= 40
    && data.status == 'pending'
    && (data.userId == null || (signedIn() && data.userId == request.auth.uid))
    && validOrderCustomer(data.customer)
    && data.items is list
    && data.items.size() > 0
    && data.subtotal is number
    && data.subtotal >= 0
    && data.deliveryFee is number
    && data.deliveryFee >= 0
    && data.total is number
    && data.total == data.subtotal + data.deliveryFee
    && data.currency == 'EGP'
    && data.paymentMethod == 'confirm-with-team'
    && data.channel == 'website'
    && data.locale in ['ar', 'en']
    && data.createdAt is timestamp
    && data.updatedAt is timestamp;
}
```

## 6. Image uploads

The owner editor accepts hosted image URLs and shows a local preview.
Uploading files requires Firebase Storage, which is **not configured** in this
project. The editor states this plainly and never claims an upload succeeded.
To enable uploads later: enable Storage, add the bucket to
`js/config/firebase.js` usage, and add a Storage rules entry for owners.

## 7. Local development

```powershell
npm start     # http://127.0.0.1:5173
npm test
```

Pages:

- `/index.html` — English storefront (approved design)
- `/ar.html` — Arabic RTL mirror
- `/cart.html` — cart, delivery details, review, order submission
- `/sign-in.html`, `/sign-up.html` — username + password
- `/account.html` — profile and order history
- `/owner.html` — protected owner dashboard and website editor