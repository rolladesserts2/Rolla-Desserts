export function hasOwnerAccessClaim(claims) {
  return claims?.owner === true || claims?.admin === true;
}
