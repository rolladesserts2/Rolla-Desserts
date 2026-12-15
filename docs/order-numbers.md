# Short order numbers (#1, #2, #3) — plan

Ahmed wants a short sequential number instead of RD-20261215165310-3339. The long
`reference` stays on the document for anything that already depends on it; the number
he and the customer see is the short one.

## The counter

One document: `counters/orders` with `{ value: <number> }`.

- Rules: `allow read: if false;` (nobody reads it directly — the number comes back from
  the transaction), `allow create, update: if signedIn()` with the update allowed only
  when `request.resource.data.keys().hasOnly(['value'])` and
  `request.resource.data.value == resource.data.value + 1`.
- The client gets its number inside a transaction:
  `runTransaction(db, async (tx) => { const snap = await tx.get(counterRef); const next =
  (snap.exists() ? Number(snap.data().value) : 0) + 1; tx.set(counterRef, { value: next });
  return next; })`.
  A transaction is what makes two simultaneous orders impossible to number the same:
  the second one retries and reads the incremented value.

## The order document

- `validOrder` in `firestore.rules` must accept the new field: add `orderNumber` to the
  `keys().hasOnly([...])` list, require `is int` and `>= 1`.
- `submitOrder` in `js/store/cart.js` takes the number from the transaction and writes
  `orderNumber` with the rest of the payload, in the same call that creates the order.

## Where the number is shown

- Cart confirmation: `#orderReference` shows `#<n>` (keep the long reference in the
  saved order object for support).
- Account page, "طلباتي" / the device order history: the number, not the long reference.
- Dashboard: the orders list and the order detail both show `#<n>`. Search by number too.

## Existing orders

They need numbers in creation order: read every order sorted by `createdAt`, assign
1..N, write `orderNumber` on each with a batch, then set `counters/orders.value` to N.
Do this from the dashboard once (owner write), or a one-off script run by the owner —
never from the customer site.

## Order of work (important)

The rules and the client must land together: if the client writes `orderNumber` before
the rules accept it, every order fails. So: publish the rules first (counter + the new
field), then push the client, then verify one real order end to end and delete nothing.
