export function normalizeLocation(value) {
  if (!value || typeof value !== 'object') return null;

  const { lat, lng, accuracy } = value;
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    typeof accuracy !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    !Number.isFinite(accuracy) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180 ||
    accuracy < 0
  ) {
    return null;
  }

  return { lat, lng, accuracy };
}

export function locationFields(value) {
  const location = normalizeLocation(value);
  return location ? { location } : {};
}

export function googleMapsUrl(value) {
  const location = normalizeLocation(value);
  return location ? `https://www.google.com/maps?q=${location.lat},${location.lng}` : null;
}

export function geolocationErrorKey(code) {
  if (code === 1) return 'cart.locationDenied';
  if (code === 2) return 'cart.locationUnavailable';
  if (code === 3) return 'cart.locationTimeout';
  return 'cart.locationError';
}
