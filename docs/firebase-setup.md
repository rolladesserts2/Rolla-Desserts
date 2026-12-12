# Firebase setup required for ROLLA DESSERTS

The frontend is complete and runs without a backend for browsing and cart
building. The following pieces must be configured in the Firebase console
**with the owner's explicit approval** before accounts, orders and the owner
dashboard can work against real data.

No Firebase configuration or deployed rules were changed. The repository-root
`firestore.rules` file is the full candidate ruleset; publish it with the Firebase CLI
(`npx firebase-tools deploy --only firestore:rules --project rolla-desserts`, see
`firebase.json`) or review and publish it in
the Firebase console with the owner's approval.

## 1. Firestore collections used

| Collection / document | Purpose | Who writes |
| --- | --- | --- |
| `users/{uid}` | Customer profile: `username`, `fullName`, `phone`, `address`, `landmark` | the signed-in customer |
| `orders/{orderId}` | Real order: `reference`, `status`, `userId`, `customer`, `items`, `subtotal`, `total`, `currency`, `paymentMethod`, `channel`, `locale`, `createdAt`, `updatedAt`; owner status changes add `updatedBy` and `statusHistory` | anyone may create a valid order; active owners read/list/update |
| `adminUsers/{uid}` | Trusted owner assignment: `{ role: 'owner', active: true }` | Firebase console / trusted admin only |
| `storeSettings/site` | Published website content and business settings | owners only |
| `storeSettings/siteDraft` | Draft website content | owners only |
| `gallery/{itemId}` | JPEG photo or allowlisted video link, English/Arabic captions, visibility and order | owners write; public reads visible items |
| `messages/{messageId}` | Public contact form: name, phone, message and creation time; owners add read status | anyone may create a validated message; owners read/update/delete |
| `activityLogs/{entryId}` | Actor, action type, description and creation time | owners may create/read; no updates or deletes |
| `reviews/{reviewId}` | Public name, rating, text and pending/approved/hidden status | anyone may create a validated pending review; owners manage; only approved reviews are public |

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

## 4. Firestore rules (require approval before deployment)

The complete current candidate rules are in [`../firestore.rules`](../firestore.rules).
The older example below is retained for reference only; use the repository-root
file when reviewing or deploying rules.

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

    function validContactMessage(data) {
      return data.keys().hasOnly(['name', 'phone', 'message', 'createdAt'])
        && data.keys().hasAll(['name', 'phone', 'message', 'createdAt'])
        && data.name is string
        && data.name.size() > 0
        && data.name.size() <= 80
        && data.phone is string
        && data.phone.matches('^[+0-9() .-]{7,25}$')
        && data.phone.matches('.*[0-9].*')
        && data.message is string
        && data.message.size() > 0
        && data.message.size() <= 1000
        && data.createdAt is timestamp;
    }

    function validGallery(data) {
      return data.keys().hasOnly([
          'image', 'caption', 'visible', 'sortOrder', 'createdAt', 'updatedAt'
        ])
        && data.keys().hasAll([
          'image', 'caption', 'visible', 'sortOrder', 'createdAt', 'updatedAt'
        ])
        && data.image is string
        && data.image.matches('^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$')
        && data.image.size() <= 819200
        && data.caption is map
        && data.caption.keys().hasOnly(['en', 'ar'])
        && data.caption.keys().hasAll(['en', 'ar'])
        && data.caption.en is string
        && data.caption.en.size() > 0
        && data.caption.en.size() <= 120
        && data.caption.ar is string
        && data.caption.ar.size() > 0
        && data.caption.ar.size() <= 120
        && data.visible is bool
        && data.sortOrder is int
        && data.sortOrder >= 0
        && data.createdAt is timestamp
        && data.updatedAt is timestamp;
    }

    function validReview(data) {
      return data.keys().hasOnly(['name', 'rating', 'text', 'status', 'createdAt'])
        && data.keys().hasAll(['name', 'rating', 'text', 'status', 'createdAt'])
        && data.name is string
        && data.name.size() > 0
        && data.name.size() <= 80
        && data.rating is int
        && data.rating >= 1
        && data.rating <= 5
        && data.text is string
        && data.text.size() > 0
        && data.text.size() <= 1000
        && data.status == 'pending'
        && data.createdAt is timestamp;
    }

    function validActivityLog(data) {
      return data.keys().hasOnly([
          'actorId', 'actorName', 'type', 'targetId', 'description', 'createdAt'
        ])
        && data.keys().hasAll([
          'actorId', 'actorName', 'type', 'targetId', 'description', 'createdAt'
        ])
        && data.actorId == request.auth.uid
        && data.actorName is string
        && data.actorName.size() > 0
        && data.actorName.size() <= 100
        && data.type in [
          'product.created', 'product.edited', 'product.deleted',
          'order.statusChanged', 'settings.saved',
          'gallery.created', 'gallery.edited', 'gallery.visibilityChanged',
          'gallery.reordered', 'gallery.deleted'
        ]
        && data.targetId is string
        && data.targetId.size() <= 120
        && data.description is string
        && data.description.size() <= 240
        && data.createdAt is timestamp;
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

    match /gallery/{photoId} {
      allow read: if isOwner();
      allow create: if isOwner() && validGallery(request.resource.data);
      allow update: if isOwner()
        && validGallery(request.resource.data)
        && request.resource.data.createdAt == resource.data.createdAt;
      allow delete: if isOwner();
    }

    match /messages/{messageId} {
      allow create: if validContactMessage(request.resource.data);
      allow get, list: if isOwner();
      allow update: if isOwner()
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['isRead', 'updatedAt'])
        && request.resource.data.isRead is bool
        && request.resource.data.updatedAt is timestamp;
      allow delete: if isOwner();
    }

    match /activityLogs/{entryId} {
      allow get, list: if isOwner();
      allow create: if isOwner() && validActivityLog(request.resource.data);
      allow update, delete: if false;
    }

    match /reviews/{reviewId} {
      allow get, list: if isOwner() || resource.data.status == 'approved';
      allow create: if validReview(request.resource.data);
      allow update: if isOwner()
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly([
          'status', 'reviewedBy', 'reviewedAt', 'updatedAt'
        ])
        && request.resource.data.status in ['approved', 'hidden']
        && request.resource.data.reviewedBy == request.auth.uid
        && request.resource.data.reviewedAt is timestamp
        && request.resource.data.updatedAt is timestamp;
      allow delete: if isOwner();
    }
  }
}
```

Notes:

- `storeSettings/site` is publicly readable so the storefront can render the
  published content; only owners can write it.
- `products` and `categories` are publicly readable for the catalogue. Owners
  may create/update/delete products and create/update categories under the
  candidate rules; category deletion remains disabled.
- Product image fields may use repository-managed paths or resized JPEG data
  URLs. The UI does not use Firebase Storage or any paid/third-party image
  service.
- A product keeps all of its photos inside the product document: `img` is the
  cover, `images` holds up to 14 extra photos as resized JPEG data URLs, and
  `imageCount` records the real total. Fifteen photos per product is the cap,
  enforced in the admin editor. Extra photos are stored at 640 px so the whole
  document stays well under the 1 MB Firestore limit, which also keeps the
  published `products` rules unchanged.
- Chef's Work uses a separate collection of resized JPEG data URLs and
  allowlisted video links. Public reads are limited to documents with
  `visible == true`; owners can manage all entries.
- Contact messages can be created through the English and Arabic home-page
  forms; only owners can read, mark read/unread or delete them.
- Public reviews can be created only in `pending` state. The public home page
  queries only `approved` reviews; owners can approve, hide or delete them.
- Activity log entries are owner-created and owner-readable. Rules deny every
  update and delete, making the collection append-only.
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

The owner editor resizes photos in the browser and stores them in Firestore:
the cover and the extra photos in the product document itself. Uploading files
to Firebase Storage is **not configured** in this project and is not needed for
the gallery.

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
- `/admin/index.html` — protected admin dashboard