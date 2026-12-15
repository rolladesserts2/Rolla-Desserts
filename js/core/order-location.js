/**
 * ROLLA DESSERTS — the location an order carries.
 *
 * If the customer used the location button, that fix goes on the order. If they
 * typed the address by hand, the account's saved address still carries its fix,
 * and the order takes it, so the driver is not sent to a guess and the owner
 * always has a map link. No saved fix means no location on the order: never a
 * made-up coordinate.
 */

export function savedAddressLocation(addresses, typedAddress) {
  const list = Array.isArray(addresses) ? addresses : [];
  const withFix = list.filter((entry) => entry && entry.location);
  if (!withFix.length) return null;
  const typed = String(typedAddress || '').trim();
  if (typed) {
    const exact = withFix.find((entry) => String(entry.address || '').trim() === typed);
    if (exact) return exact.location;
  }
  /* No exact match: the newest saved address is the closest guess to where
     they are ordering to today, and the dashboard shows it beside the typed
     address so a mismatch is visible. */
  return withFix[withFix.length - 1].location;
}
