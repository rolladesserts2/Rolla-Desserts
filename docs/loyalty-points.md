# Loyalty points — numbers approved by Ahmed (Dec 15)

Approved exactly as written here. Do not change the rate or the value without him.

- **1 point for every 10 EGP the customer actually pays.**
- **100 points = 50 EGP off** the next order.
- **Points are credited when the order is marked delivered**, never when it is placed, so a
  cancelled or refused order earns nothing.

## How to compute it honestly

- Read the customer's own orders (the rules already allow a signed-in customer to list the
  orders carrying their own user id - published Dec 15).
- Sum only orders whose status is `delivered`, on the amount actually paid: use the order's
  `total`, not the subtotal, so a discount does not earn points on money that was never paid.
- Points earned = floor(sum of delivered totals / 10).
- Points spent = whatever the shop has already applied. Nothing is spent automatically in
  this pass: the owner applies the reward as a coupon he already controls, and the profile
  shows the balance and the rule in one line so the customer and his father read the same
  sentence.

## What to show in the profile

- The balance, and one line stating the rule in the owner's terms: `كل ١٠ ج.م بتعمل نقطة،
  و١٠٠ نقطة = ٥٠ ج.م خصم على طلبك الجاي. النقط بتتحسب لما الطلب يبقى اتسلّم.`
- A zero balance must read as a real zero with the rule beside it, never a placeholder.
- If the orders cannot be read (signed out, or offline), say the balance is unavailable
  rather than showing zero - zero is a claim.

## Not in this pass

- Automatic redemption at checkout.
- Points expiring.
- Points for anything other than delivered orders.
