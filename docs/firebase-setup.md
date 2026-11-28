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
| `orders/{orderId}` | Real order: `reference`, `status`, `customer`, `items`, `subtotal`, `total` | customers create; owners update `status` |
| `adminUsers/{uid}` | Trusted owner assignment: `{ role: 'owner', active: true }` | Firebase console / trusted admin only |
| `storeSettings/site` | Published website content | owners only |
| `storeSettings/siteDraft` | Draft website content | owners only |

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

These are proposals only. Deploy them yourself after review.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function signedIn() { return request.auth != null; }
    function isOwner() {
      return signedIn() && (
        request.auth.token.owner == true ||
        request.auth.token.admin == true ||
        (exists(/databases/$(database)/documents/adminUsers/$(request.auth.uid))
         && get(/databases/$(database)/documents/adminUsers/$(request.auth.uid)).data.role == 'owner')
      );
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
      allow create: if signedIn()
        && request.resource.data.userId == request.auth.uid
        && request.resource.data.status == 'pending';
      allow read: if signedIn()
        && (resource.data.userId == request.auth.uid || isOwner());
      allow update: if isOwner();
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
- Customers can never read another customer's order or any owner record.

## 5. Orders and payment

`js/store/cart.js` creates a real `orders` document only after the customer
ticks the confirmation checkbox. The success screen appears only after
Firestore resolves. There is **no online payment integration** in this
project; the order stores `paymentMethod: 'confirm-with-team'` and the UI says
so explicitly.

A WhatsApp hand-off is also offered, using the verified number
`01286273755`, for customers who prefer that channel.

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