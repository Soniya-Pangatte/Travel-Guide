const { executeDeduplicatedRequest, isIndiaCoordinate } = require('./httpUtils');

const BASE_URL = 'https://api.opentripmap.com/0.1/en/places';
const DEFAULT_TIMEOUT_MS = Number(process.env.OPENTRIPMAP_TIMEOUT_MS) || 6000;

function isConfigured() {
  return Boolean(process.env.OPENTRIPMAP_API_KEY && process.env.OPENTRIPMAP_API_KEY.trim());
}

async function geoname(placeName) {
  if (!isConfigured() || !placeName) return null;
  const clean = String(placeName).trim();
  const key = `otm:geo:${clean.toLowerCase()}`;
  const data = await executeDeduplicatedRequest(
    key,
    async (http) => {
      const response = await http.get(`${BASE_URL}/geoname`, {
        timeout: DEFAULT_TIMEOUT_MS,
        params: {
          name: clean,
          country: 'IN',
          apikey: process.env.OPENTRIPMAP_API_KEY,
        },
      });
      return response.data;
    },
    { providerName: 'OpenTripMap API' },
  );
  if (!data || !isIndiaCoordinate(data.lat, data.lon)) return null;
  return { name: data.name || clean, lat: Number(data.lat), lng: Number(data.lon) };
}

async function listByRadius({ lat, lng, radiusMeters = 25000, kinds = 'interesting_places,historic,cultural,natural', limit = 15 } = {}) {
  if (!isConfigured() || !isIndiaCoordinate(lat, lng)) {
    return { configured: isConfigured(), places: [] };
  }
  const safeRadius = Math.min(100000, Math.max(500, Number(radiusMeters) || 25000));
  const safeLimit = Math.min(30, Math.max(1, Number(limit) || 15));
  const key = `otm:radius:${lat}:${lng}:${safeRadius}:${kinds}:${safeLimit}`;

  const raw = await executeDeduplicatedRequest(
    key,
    async (http) => {
      const response = await http.get(`${BASE_URL}/radius`, {
        timeout: DEFAULT_TIMEOUT_MS,
        params: {
          radius: safeRadius,
          lon: Number(lng),
          lat: Number(lat),
          kinds,
          rate: 2,
          format: 'json',
          limit: safeLimit,
          apikey: process.env.OPENTRIPMAP_API_KEY,
        },
      });
      return Array.isArray(response.data) ? response.data : [];
    },
    { providerName: 'OpenTripMap API' },
  );

  const seenXids = new Set();
  const places = [];
  for (const item of raw) {
    if (!item?.xid || !item?.name || seenXids.has(item.xid)) continue;
    const itemLat = Number(item.point?.lat);
    const itemLng = Number(item.point?.lon);
    if (!isIndiaCoordinate(itemLat, itemLng)) continue;
    seenXids.add(item.xid);
    places.push({
      provider: 'opentripmap',
      providerId: item.xid,
      name: String(item.name).trim(),
      kinds: String(item.kinds || ''),
      rate: Number(item.rate) || 0,
      location: { type: 'Point', coordinates: [itemLng, itemLat] },
      dataStatus: 'live_provider',
    });
  }

  return { configured: true, places };
}

function normalizeDetailsRecord(raw) {
  if (!raw || !raw.xid || !raw.name) return null;
  const lat = Number(raw.point?.lat);
  const lng = Number(raw.point?.lon);
  if (!isIndiaCoordinate(lat, lng)) return null;

  const previewUrl = raw.preview?.source && /^https?:\/\//i.test(raw.preview.source) ? raw.preview.source : null;
  const attribution = previewUrl
    ? [{
        displayName: raw.wikipedia_extracts?.title ? `Wikimedia / OpenTripMap (${raw.wikipedia_extracts.title})` : 'OpenTripMap / Wikimedia',
        url: raw.wikipedia || raw.otm || 'https://opentripmap.org',
        provider: 'opentripmap',
      }]
    : [];

  const address = [
    raw.address?.road,
    raw.address?.city || raw.address?.town || raw.address?.village,
    raw.address?.state,
  ].filter(Boolean).join(', ');

  return {
    provider: 'opentripmap',
    providerId: raw.xid,
    name: String(raw.name).trim(),
    cityName: raw.address?.city || raw.address?.town || raw.address?.state_district || '',
    address,
    description: raw.wikipedia_extracts?.text || raw.info?.descr || '',
    kinds: String(raw.kinds || ''),
    location: { type: 'Point', coordinates: [lng, lat] },
    mapsUrl: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    images: previewUrl ? [previewUrl] : [],
    media: previewUrl
      ? [{
          entityType: 'destination',
          entityId: raw.xid,
          provider: 'opentripmap',
          photoReference: raw.xid,
          imageUrl: previewUrl,
          attribution,
          verified: true,
          lastVerifiedAt: new Date(),
        }]
      : [],
    imageAttributions: attribution,
    dataStatus: 'live_provider',
    lastVerifiedAt: new Date(),
  };
}

async function getPlaceDetails(xid) {
  if (!isConfigured() || !xid) return { configured: isConfigured(), place: null };
  const cleanXid = String(xid).trim();
  const key = `otm:xid:${cleanXid}`;
  const raw = await executeDeduplicatedRequest(
    key,
    async (http) => {
      const response = await http.get(`${BASE_URL}/xid/${encodeURIComponent(cleanXid)}`, {
        timeout: DEFAULT_TIMEOUT_MS,
        params: { apikey: process.env.OPENTRIPMAP_API_KEY },
      });
      return response.data;
    },
    { providerName: 'OpenTripMap API' },
  );

  return { configured: true, place: normalizeDetailsRecord(raw) };
}

async function searchAttractions({ query, lat, lng, radiusMeters = 30000, limit = 8 } = {}) {
  if (!isConfigured()) return { configured: false, places: [] };
  let targetLat = lat;
  let targetLng = lng;

  if (!isIndiaCoordinate(targetLat, targetLng) && query) {
    const geo = await geoname(query);
    if (geo) {
      targetLat = geo.lat;
      targetLng = geo.lng;
    }
  }
  if (!isIndiaCoordinate(targetLat, targetLng)) {
    return { configured: true, places: [] };
  }

  const list = await listByRadius({ lat: targetLat, lng: targetLng, radiusMeters, limit });
  const detailed = await Promise.all(
    list.places.slice(0, 5).map((item) => getPlaceDetails(item.providerId).catch(() => ({ place: null }))),
  );
  const places = detailed.map((res) => res.place).filter(Boolean);
  return { configured: true, places };
}

module.exports = {
  geoname,
  getPlaceDetails,
  isConfigured,
  listByRadius,
  normalizeDetailsRecord,
  searchAttractions,
};
