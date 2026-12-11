const { executeDeduplicatedRequest, isIndiaCoordinate } = require('./httpUtils');

const BASE_URL = 'https://places.googleapis.com/v1';
const DEFAULT_TIMEOUT_MS = Number(process.env.GOOGLE_PLACES_TIMEOUT_MS) || 6000;

// Strict field masks per Google Places API (New) best practices
const SEARCH_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.location',
  'places.rating',
  'places.userRatingCount',
  'places.regularOpeningHours',
  'places.photos',
  'places.editorialSummary',
  'places.types',
  'places.googleMapsUri',
  'places.priceLevel',
].join(',');

const DETAILS_FIELD_MASK = [
  'id',
  'displayName',
  'formattedAddress',
  'addressComponents',
  'location',
  'rating',
  'userRatingCount',
  'regularOpeningHours',
  'photos',
  'editorialSummary',
  'types',
  'websiteUri',
  'googleMapsUri',
  'priceLevel',
].join(',');

function isConfigured() {
  return Boolean(process.env.GOOGLE_PLACES_API_KEY && process.env.GOOGLE_PLACES_API_KEY.trim());
}

function buildPhotoProxyUrl(photoName, maxWidthPx = 1200) {
  if (!photoName) return null;
  const safeWidth = Math.min(1600, Math.max(400, Number(maxWidthPx) || 1200));
  return `/api/destinations/media/google-photo?name=${encodeURIComponent(photoName)}&maxWidthPx=${safeWidth}`;
}

function mapAttributions(authorAttributions = []) {
  if (!Array.isArray(authorAttributions)) return [];
  return authorAttributions
    .filter((a) => a && a.displayName)
    .map((a) => ({
      displayName: String(a.displayName).trim().slice(0, 120),
      url: typeof a.uri === 'string' && /^https?:\/\//i.test(a.uri) ? a.uri : 'https://maps.google.com',
      provider: 'google_places',
    }));
}

function normalizePlaceRecord(raw, entityType = 'destination') {
  if (!raw || !raw.id) return null;
  const lat = Number(raw.location?.latitude);
  const lng = Number(raw.location?.longitude);
  const name = raw.displayName?.text || raw.name || '';
  if (!name || !isIndiaCoordinate(lat, lng)) return null;

  const photos = (Array.isArray(raw.photos) ? raw.photos : []).slice(0, 6).map((photo) => {
    const attribution = mapAttributions(photo.authorAttributions);
    return {
      entityType,
      entityId: raw.id,
      provider: 'google_places',
      photoReference: photo.name || null,
      // Serve via ephemeral backend proxy so photo URIs are never persisted long-term and keys stay hidden
      imageUrl: buildPhotoProxyUrl(photo.name, 1200),
      attribution,
      verified: Boolean(photo.name),
      lastVerifiedAt: new Date(),
    };
  });

  const allAttributions = photos.flatMap((p) => p.attribution || []).slice(0, 5);

  return {
    provider: 'google_places',
    providerId: raw.id,
    name,
    address: raw.formattedAddress || '',
    description: raw.editorialSummary?.text || '',
    rating: Number.isFinite(Number(raw.rating)) ? Number(raw.rating) : 0,
    reviewCount: Number.isFinite(Number(raw.userRatingCount)) ? Number(raw.userRatingCount) : 0,
    openingHours: raw.regularOpeningHours?.weekdayDescriptions?.length
      ? { weekdayDescriptions: raw.regularOpeningHours.weekdayDescriptions, openNow: raw.regularOpeningHours.openNow }
      : null,
    types: Array.isArray(raw.types) ? raw.types : [],
    priceLevel: raw.priceLevel || null,
    mapsUrl: raw.googleMapsUri || `https://www.google.com/maps/search/?api=1&query=${lat},${lng}&query_place_id=${encodeURIComponent(raw.id)}`,
    websiteUri: raw.websiteUri || null,
    location: { type: 'Point', coordinates: [lng, lat] },
    media: photos,
    images: photos.map((p) => p.imageUrl).filter(Boolean),
    imageAttributions: allAttributions,
    dataStatus: 'live_provider',
    lastVerifiedAt: new Date(),
  };
}

async function textSearch(textQuery, { includedType, lat, lng, radiusMeters = 50000, maxResultCount = 10, entityType = 'destination' } = {}) {
  if (!isConfigured()) {
    return { configured: false, places: [] };
  }
  const cleanQuery = String(textQuery || '').trim();
  if (!cleanQuery) return { configured: true, places: [] };

  const body = {
    textQuery: cleanQuery,
    languageCode: 'en',
    regionCode: 'IN',
    maxResultCount: Math.min(20, Math.max(1, Number(maxResultCount) || 10)),
    ...(includedType ? { includedType } : {}),
    ...(isIndiaCoordinate(lat, lng)
      ? { locationBias: { circle: { center: { latitude: Number(lat), longitude: Number(lng) }, radius: Math.min(50000, Number(radiusMeters) || 50000) } } }
      : {}),
  };

  const key = `gp:text:${JSON.stringify(body)}`;
  const raw = await executeDeduplicatedRequest(
    key,
    async (http) => {
      const response = await http.post(`${BASE_URL}/places:searchText`, body, {
        timeout: DEFAULT_TIMEOUT_MS,
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': process.env.GOOGLE_PLACES_API_KEY,
          'X-Goog-FieldMask': SEARCH_FIELD_MASK,
        },
      });
      return response.data;
    },
    { providerName: 'Google Places API' },
  );

  const places = (raw?.places || []).map((p) => normalizePlaceRecord(p, entityType)).filter(Boolean);
  return { configured: true, places };
}

async function nearbySearch({ lat, lng, radiusMeters = 25000, includedTypes = ['tourist_attraction'], maxResultCount = 10, entityType = 'destination' } = {}) {
  if (!isConfigured() || !isIndiaCoordinate(lat, lng)) {
    return { configured: isConfigured(), places: [] };
  }

  const body = {
    includedTypes,
    maxResultCount: Math.min(20, Math.max(1, Number(maxResultCount) || 10)),
    locationRestriction: {
      circle: {
        center: { latitude: Number(lat), longitude: Number(lng) },
        radius: Math.min(50000, Math.max(500, Number(radiusMeters) || 25000)),
      },
    },
  };

  const key = `gp:nearby:${lat}:${lng}:${radiusMeters}:${includedTypes.join(',')}`;
  const raw = await executeDeduplicatedRequest(
    key,
    async (http) => {
      const response = await http.post(`${BASE_URL}/places:searchNearby`, body, {
        timeout: DEFAULT_TIMEOUT_MS,
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': process.env.GOOGLE_PLACES_API_KEY,
          'X-Goog-FieldMask': SEARCH_FIELD_MASK,
        },
      });
      return response.data;
    },
    { providerName: 'Google Places API' },
  );

  const places = (raw?.places || []).map((p) => normalizePlaceRecord(p, entityType)).filter(Boolean);
  return { configured: true, places };
}

async function getPlaceDetails(placeId, entityType = 'destination') {
  if (!isConfigured() || !placeId) {
    return { configured: isConfigured(), place: null };
  }
  const cleanId = String(placeId).trim();
  const key = `gp:details:${cleanId}`;
  const raw = await executeDeduplicatedRequest(
    key,
    async (http) => {
      const response = await http.get(`${BASE_URL}/places/${encodeURIComponent(cleanId)}`, {
        timeout: DEFAULT_TIMEOUT_MS,
        headers: {
          'X-Goog-Api-Key': process.env.GOOGLE_PLACES_API_KEY,
          'X-Goog-FieldMask': DETAILS_FIELD_MASK,
        },
      });
      return response.data;
    },
    { providerName: 'Google Places API' },
  );

  return { configured: true, place: normalizePlaceRecord(raw, entityType) };
}

async function getPhotoMediaUri(photoName, { maxWidthPx = 1200 } = {}) {
  if (!isConfigured()) {
    const err = new Error('Google Places API is not configured.');
    err.status = 503;
    throw err;
  }
  const cleanName = String(photoName || '').trim().replace(/^\/+/, '');
  if (!/^places\/[^/]+\/photos\/[^/]+$/i.test(cleanName)) {
    const err = new Error('Invalid Google Places photo reference.');
    err.status = 400;
    throw err;
  }
  const safeWidth = Math.min(1600, Math.max(400, Number(maxWidthPx) || 1200));
  const key = `gp:photo:${cleanName}:${safeWidth}`;

  const data = await executeDeduplicatedRequest(
    key,
    async (http) => {
      const response = await http.get(
        `${BASE_URL}/${cleanName}/media?maxWidthPx=${safeWidth}&skipHttpRedirect=true`,
        {
          timeout: DEFAULT_TIMEOUT_MS,
          headers: { 'X-Goog-Api-Key': process.env.GOOGLE_PLACES_API_KEY },
        },
      );
      return response.data;
    },
    { providerName: 'Google Places Photos API' },
  );

  return data?.photoUri || null;
}

module.exports = {
  buildPhotoProxyUrl,
  getPhotoMediaUri,
  getPlaceDetails,
  isConfigured,
  nearbySearch,
  normalizePlaceRecord,
  textSearch,
};
