# Favourites count — plan agreed with Ahmed (Dec 15)

He asked for "how many people favourited this item" in the product dialog. The site's
favourites are device-local today, so a count would be invented. He accepted a count of
**accounts only**, and that guests' hearts stay on their device.

## What to build

Two records per favourite action, both written by the signed-in client:

1. `favourites/{uid}_{productId}` — private, one document per account per product.
   - `allow create`: signed in, `request.resource.data.uid == request.auth.uid`,
     `request.resource.data.productId is string`, and the document id is
     `request.auth.uid + '_' + productId`.
   - `allow delete`: signed in and `resource.data.uid == request.auth.uid`.
   - `allow read`: only the account that owns it. This keeps who-saved-what private.

2. `favouriteCounts/{productId}` — public read, `{ count: number }`.
   - Updated in a transaction from the client, +1 on save and -1 on remove.
   - `allow update`: the count changes by exactly ±1, the writer is signed in, and a
     `get()` on the matching per-account document confirms the change is real
     (exists for +1, absent for -1). That way the number equals the number of accounts
     that actually saved it, not a number anyone can nudge.

## In the product dialog

- Show `X saved this` next to the heart, counting accounts only.
- Guests: keep the local heart working, and say plainly that their heart is saved on
  their device (so they are not surprised the number did not move).
- Arabic copy in Egyptian colloquial, e.g. `محفوظ عند {count} من العملاء` and for a
  guest `محفوظ على جهازك — العدد بيعَدّ الحسابات بس`.
- Hide the count entirely when it is zero rather than showing "0 saved this".

## Steps

1. Rules in `firestore.rules`, then publish through the console (config-b, signed in as
   instinct1234500@gmail.com; the rules route is
   `.../firestore/databases/-default-/security/rules`, reached by clicking the Rules tab
   from the data page). Verify the character count matches the file before publishing.
2. `js/core/favourites.js`: when signed in, mirror each toggle to Firestore and keep the
   local list as the source of truth for the UI.
3. `js/ui/favourites-ui.js`: read the count for the open product and paint it in the
   dialog.
4. Tests: pure helpers for the count label and for the toggle decision; a source test
   that the rules keep the per-account document private.
5. Verify live: two accounts, one saves the dish, the count in the dialog moves by one,
   a guest's heart does not change the count, and the guest sees the device-only line.
