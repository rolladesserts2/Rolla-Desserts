# WhatsApp order entry in the dashboard (item 41)

Ahmed takes orders over WhatsApp and wants to type one in fast. It must create a
real order in the same `orders` collection the site writes, so it appears in the
orders list, counts in the overview and can be marked delivered like any other
order. Not a separate module, and never typing the same order twice.

## What the rules already allow (published Dec 15, 6:16pm)

`validOrder` accepts `channel in ['website', 'whatsapp']`. Every other check is
unchanged: the same items shape, the same customer block with a phone number, the
same totals arithmetic (`total == subtotal - discountTotal` when a discount is
present), `status == 'pending'`, `paymentMethod == 'confirm-with-team'`,
`locale in ['ar', 'en']`, and timestamps. `userId` may be null for a phone order
that was never placed on the site.

## The form

Lives in `admin/js/modules/`, registered in `admin/js/modules/registry.js`. One
screen, keyboard first, because he is typing while talking on the phone:

- Customer: name, phone (required, the contact for the order), address, landmark, notes.
- Items: pick a product from the live catalogue, quantity, and the price the shop
  is charging now. Adding a line twice raises the quantity instead of duplicating it.
  The line price must come from the catalogue, and a manual discount, if he needs
  one, goes in the order's `discountTotal`, not into a fudged line price.
- Totals: subtotal, discount, total, computed the same way the site does, so the
  numbers on the order match what he told the customer.
- Save: `addDoc(collection(db, 'orders'), payload)` with
  `channel: 'whatsapp'`, `status: 'pending'`, `paymentMethod: 'confirm-with-team'`,
  `reference: orderReference()` from `admin/js/modules/order-utils.js`,
  `createdAt`/`updatedAt: serverTimestamp()`, and `locale` from the dashboard language.
- After saving: the order appears in the orders list immediately (the list already
  subscribes), and a toast shows the order reference so he can send it on WhatsApp.

## Verification before saying it is done

1. Type a real order in the dashboard as the owner; confirm it lands in the orders
   list with its reference and totals, and that the site's order screen shows it.
2. Mark it delivered; confirm the customer's points move by the approved rule
   (1 point per 10 EGP of the total actually paid).
3. Delete the test order from the dashboard afterwards so nothing fake is left.

## Access needed before this can be verified

The form lives in the dashboard, and the dashboard asks for an admin username and
password. The agent's browser is not signed in as an admin, and the vault holds
only the customer test account for the site, so steps 1 to 3 above cannot be
done. Either the owner saves the admin login in the vault, or he does those three
steps himself while the agent watches from the console side.

The same limit applies to the other dashboard items still queued: the per-admin
personal-data permission, the manager message block, and the owner poll.
