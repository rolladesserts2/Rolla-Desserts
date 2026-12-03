# ROLLA DESSERTS — Admin Dashboard

A separate, protected control panel for the ROLLA DESSERTS store. It is built
with the same stack as the rest of the project — plain HTML, CSS and Vanilla
JavaScript ES modules — and reuses the existing Firebase, i18n and design
layers. The public website is untouched.

```
admin/
├─ index.html              shell, access gates, icon sprite
├─ css/admin.css           dashboard styling (scoped to .admin-body)
├─ css/orders.css          live orders list, drawer and receipt styles
├─ css/customers.css       customer summary, directory and detail drawer
└─ js/
   ├─ admin-app.js         boot, auth states, hash router
   ├─ auth-guard.js        trusted owner check + sign-in/out
   ├─ i18n-admin.js        core i18n + EGP/date/number formatting
   ├─ components/
   │  ├─ shell.js          sidebar, topbar, drawer, user menu
   │  └─ ui.js             escaping, states, toast, accessible dialog
   └─ modules/
      ├─ registry.js       the twelve modules and their status
      ├─ overview.js       Module 01 · Overview
      ├─ orders.js         Module 04 · live orders and status workflow
      ├─ customers.js      Module 06 · live order-backed customer directory
      ├─ customer-utils.js order grouping, filters and summary calculations
      └─ order-utils.js    order filters, references and status mapping
```

## Running locally

```powershell
npm start          # http://127.0.0.1:5173
# dashboard:      http://127.0.0.1:5173/admin/
npm test
```

## Access

The dashboard never trusts a role stored in the browser. Access is granted only
when Firebase Auth reports a signed-in user **and** `isOwner()` in
`js/store/auth.js` confirms an active `adminUsers/{uid}` document with role
`owner` or `admin`:

- Owners have all permissions; active admins receive only the permissions
  selected in their `adminUsers/{uid}.permissions` map.

To create the first owner:

1. Create the account through `sign-up.html` (username + password).
2. Copy its UID from Firebase Authentication → Users.
3. Add `adminUsers/{uid}` with `{ role: "owner", active: true }` in the
   Firebase console. Client rules deliberately prohibit creating owners.

If the account is signed in but not authorised, the dashboard shows an
"access denied" gate with the signed-in identity and a sign-out action. If the
check itself fails (for example because Firestore rules are not deployed), the
error gate explains that instead of pretending access was denied.

Sign-in is handled inline on the admin page with username + password. No email
is requested and no password is ever stored by the dashboard.

## Data sources

Dashboard data comes from Firestore; the Orders and Customers screens and the
sidebar order badge use realtime listeners. There is no sample, demo or
placeholder data anywhere in this module.

| Figure | Source |
| --- | --- |
| Orders, statuses, revenue | `orders` collection (owner read) |
| Total products | `products` collection |
| Overview total customers KPI | `users` collection |
| Customers directory, returning customers, and average order value | `orders` collection (owner read) |
| Unread messages | `messages` collection (`read`/`isRead`/`status`) |

The Customers directory groups orders by normalized phone number, falling back
to user ID and then customer name when a phone is missing. Its customer totals
and average order value exclude cancelled orders. It does not read `users`.

If one source cannot be read, only that figure becomes `—` and a warning lists
the source that failed. The rest of the page still renders. This is deliberate:
a permission error must never look like a real zero.

Confirmed revenue counts only `accepted`/`confirmed` and `completed` orders, as
stated on the card itself. Cash on delivery is the only payment method; orders
created by the storefront use `paymentMethod: 'confirm-with-team'`, which the
details dialog labels as cash on delivery.

The Products page can import the bundled catalogue into `categories` and
`products` using stable document IDs. Existing records are skipped; only the
verified owner account is shown the import action. The Products and Categories
pages then read and edit those same Firestore collections used by the storefront.
The public menu, availability page, homepage product grid and Chef's Special
slider subscribe to those collections, so product edits, image replacements,
featured-order changes and deletions appear without a page reload. Featured
products are ordered by `featuredOrder`; when none are featured, the homepage
uses the original hero items that still exist in Firestore.

## Module status

| # | Module | Status |
| --- | --- | --- |
| 01 | Overview | Implemented in stage (b) |
| 02 | Products | Implemented |
| 03 | Categories | Implemented |
| 04 | Orders | Implemented |
| 05 | Order Requests & Approval | Later stage |
| 06 | Customers | Implemented |
| 07 | Contact Messages | Implemented |
| 08 | Review Requests | Implemented |
| 09 | Offers & Discounts | Later stage |
| 10 | Chef's Work | Implemented |
| 11 | Store Settings | Implemented |
| 12 | Activity Logs | Implemented |
| 13 | Admin Management | Later stage |

Unbuilt modules are visible in the sidebar with a "Soon" tag and open an honest
placeholder that says the module arrives in a later approved stage. They never
show invented rows or numbers.

## Language and layout

Arabic is the default (RTL); English is available from the top bar and from the
access gates. Every label comes from the shared dictionaries in
`js/i18n/ar.js` and `js/i18n/en.js`, so the two languages cannot drift apart —
`tests/unit/admin-i18n.test.js` fails if a key used by the dashboard is missing
from either dictionary.

Numbers use Latin digits in Arabic so large KPI values stay unambiguous, while
currency labels, dates and separators remain localised.

## Known blockers

These require the owner's approval and are **not** changed by the dashboard:

1. **Firestore rules** — review and deploy the candidate rules in the root
   `firestore.rules` before using the public message/review forms or owner
   dashboards. The file is not deployed automatically.
2. **Contact messages** — the English and Arabic home pages now accept validated
   name, phone and message submissions. Deploy the updated Firestore rules
   before enabling this public write path.
3. **Chef's Work** — resized JPEG data URLs and allowlisted YouTube, TikTok and
   Instagram links are stored in Firestore. Visible items appear on both home
   pages; hidden items are owner-only.
4. **Review requests and activity logs** — customer reviews stay hidden until
   approved; the public list reads only approved entries. Activity entries are
   append-only under the proposed rules.

## Safety notes

- All Firestore text is escaped before it is inserted into markup.
- Order statuses are updated by active owners only; changes record the
  authenticated owner and timestamp in the order's status history.
- `admin/` loads no bundler, no framework and no Tailwind CDN. It uses the
  shared CSS layers plus its own stylesheet.
