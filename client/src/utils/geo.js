export function isValidCoordinates(lat, lng) {
  if (lat === null || lat === undefined || lng === null || lng === undefined) return false;
  if (typeof lat === 'boolean' || typeof lng === 'boolean') return false;
  if (typeof lat === 'string' && lat.trim() === '') return false;
  if (typeof lng === 'string' && lng.trim() === '') return false;
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return false;
  if (latitude === 0 && longitude === 0) return false;
  return true;
}

export function extractCoordinates(doc) {
  if (!doc) return null;
  if (Array.isArray(doc.location?.coordinates) && doc.location.coordinates.length === 2) {
    const [lng, lat] = doc.location.coordinates;
    if (isValidCoordinates(lat, lng)) return { lat: Number(lat), lng: Number(lng) };
  }
  if (doc.coordinates && isValidCoordinates(doc.coordinates.lat, doc.coordinates.lng)) {
    return { lat: Number(doc.coordinates.lat), lng: Number(doc.coordinates.lng) };
  }
  if (isValidCoordinates(doc.lat, doc.lng)) {
    return { lat: Number(doc.lat), lng: Number(doc.lng) };
  }
  return null;
}

export function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDuration(minutes) {
  const mins = Number(minutes);
  if (!Number.isFinite(mins) || mins <= 0) return '—';
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `${hours}h ${rem}m` : `${hours}h`;
}
