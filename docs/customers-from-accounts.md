# Customers from accounts, not from orders

Right now the Customers tab is built from the orders collection
(`buildCustomers(orders)` in `admin/js/modules/customer-utils.js`), so a person
who signs up and never orders is invisible. Ahmed wants the account to be the
source.

## Where the account lives

- `users/{uid}`: `username`, `email`, `fullName`, `phone`, `address`, `addresses`,
  `notifications`, `photo`, `createdAt`, `updatedAt`. New signups write all of it
  (`signUpWithUsername` in `js/store/auth.js`).
- The username is unique site-wide already: it becomes
  `<username>@users.rolla-desserts.app` and Firebase Auth refuses a duplicate
  atomically, so the site shows "اسم المستخدم مستخدم بالفعل". No race.
- Older accounts (ahmed, heba, adel, instinct, and one test account) predate the
  `username` field and only carry the internal address.

## The two views

| View | Arabic | Shows |
| --- | --- | --- |
| All customers | العملاء | every account: name, username, phone, signup date, ordered or not |
| Customers who order | العملاء اللي بيطلبوا | only accounts with at least one order: order count, last order date |

Same search box, same row click, same detail panel in both. The second view is a
filter of the first, not a second data path.

## How it is built

1. `buildCustomers(accounts, orders)` instead of `buildCustomers(orders)`: join
   by `userId`, keep every account, add `orderCount`, `lastOrderAt`, `total`.
   An account with no orders is a row with zeros, not a missing row.
2. **No migration needed for the username**: read
   `account.username || email.split('@')[0]`. New signups store it; old accounts
   derive it. Nothing is rewritten in Firestore for display.
3. A signed-up customer with no `users` document (the Auth account exists, the
   profile write failed) still shows: fall back to the Auth display name and the
   internal address, and mark the row as "profile missing" rather than hiding it.
4. The tab strip sits above the list; the selected view is kept in the URL query
   (`?view=ordering`) so a refresh keeps it.
5. Orders that carry no `userId` (a typed WhatsApp order) belong to no account and
   stay out of both views; they are still in the Orders tab.

## Verification

- Create a throwaway account on the site, then open Customers: it is there with
  zero orders, in العملاء and not in العملاء اللي بيطلبوا.
- Order once with that account: it appears in both, with count 1 and the last
  order date.
- The six existing accounts all appear in العملاء; only those with orders appear
  in the second view.
- Delete the throwaway account and its `users` document afterwards.
