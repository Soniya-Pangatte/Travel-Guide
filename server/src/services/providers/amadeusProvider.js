const { executeDeduplicatedRequest, getHttpClient } = require('./httpUtils');

const DEFAULT_BASE_URL = process.env.AMADEUS_BASE_URL || 'https://test.api.amadeus.com';
const DEFAULT_TIMEOUT_MS = Number(process.env.AMADEUS_TIMEOUT_MS) || 7000;

let tokenCache = {
  accessToken: null,
  expiresAt: 0,
};

function isConfigured() {
  return Boolean(
    process.env.AMADEUS_CLIENT_ID
    && process.env.AMADEUS_CLIENT_ID.trim()
    && process.env.AMADEUS_CLIENT_SECRET
    && process.env.AMADEUS_CLIENT_SECRET.trim(),
  );
}

async function getAccessToken() {
  if (!isConfigured()) return null;
  if (tokenCache.accessToken && Date.now() < tokenCache.expiresAt) {
    return tokenCache.accessToken;
  }

  const http = getHttpClient();
  const params = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: process.env.AMADEUS_CLIENT_ID,
    client_secret: process.env.AMADEUS_CLIENT_SECRET,
  });

  const response = await http.post(`${DEFAULT_BASE_URL}/v1/security/oauth2/token`, params.toString(), {
    timeout: DEFAULT_TIMEOUT_MS,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });

  const accessToken = response.data?.access_token;
  const expiresIn = Number(response.data?.expires_in) || 1799;
  if (!accessToken) {
    throw new Error('Amadeus OAuth response did not include access_token');
  }
  tokenCache = {
    accessToken,
    expiresAt: Date.now() + Math.max(60, expiresIn - 60) * 1000,
  };
  return accessToken;
}

async function searchHotelsByCity({ cityCode, radius = 25 } = {}) {
  if (!isConfigured()) {
    return {
      configured: false,
      status: 'unavailable',
      hotels: [],
      message: 'Amadeus Hotel API credentials are not configured; live hotel inventory is unavailable.',
    };
  }
  const cleanCode = String(cityCode || '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(cleanCode)) {
    return {
      configured: true,
      status: 'unavailable',
      hotels: [],
      message: 'A valid 3-letter IATA city code (e.g. PNQ, BOM, DEL) is required for Amadeus hotel search.',
    };
  }

  const token = await getAccessToken();
  const key = `amadeus:city:${cleanCode}:${radius}`;
  const raw = await executeDeduplicatedRequest(
    key,
    async (http) => {
      const response = await http.get(`${DEFAULT_BASE_URL}/v1/reference-data/locations/hotels/by-city`, {
        timeout: DEFAULT_TIMEOUT_MS,
        params: { cityCode: cleanCode, radius: Number(radius) || 25, radiusUnit: 'KM' },
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data;
    },
    { providerName: 'Amadeus Hotel List API' },
  );

  const hotels = (raw?.data || []).map((item) => ({
    provider: 'amadeus',
    providerId: item.hotelId,
    name: item.name,
    iataCode: item.iataCode || cleanCode,
    coordinates: Number.isFinite(Number(item.geoCode?.latitude)) && Number.isFinite(Number(item.geoCode?.longitude))
      ? { lat: Number(item.geoCode.latitude), lng: Number(item.geoCode.longitude) }
      : null,
  }));

  return {
    configured: true,
    status: hotels.length ? 'live_provider' : 'unavailable',
    hotels,
  };
}

async function getHotelOffers({ hotelIds = [], checkInDate, checkOutDate, adults = 1 } = {}) {
  if (!isConfigured()) {
    return {
      configured: false,
      status: 'unavailable',
      available: null,
      offers: [],
      message: 'Live room availability and pricing are unavailable because Amadeus credentials are not configured.',
    };
  }
  const cleanIds = (Array.isArray(hotelIds) ? hotelIds : [hotelIds]).filter(Boolean).slice(0, 10);
  if (!cleanIds.length) {
    return {
      configured: true,
      status: 'unavailable',
      available: null,
      offers: [],
      message: 'This property is not mapped to an Amadeus hotel inventory ID.',
    };
  }

  const token = await getAccessToken();
  const key = `amadeus:offers:${cleanIds.join(',')}:${checkInDate || ''}:${checkOutDate || ''}:${adults}`;
  const raw = await executeDeduplicatedRequest(
    key,
    async (http) => {
      const response = await http.get(`${DEFAULT_BASE_URL}/v3/shopping/hotel-offers`, {
        timeout: DEFAULT_TIMEOUT_MS,
        params: {
          hotelIds: cleanIds.join(','),
          adults: Math.max(1, Number(adults) || 1),
          ...(checkInDate ? { checkInDate } : {}),
          ...(checkOutDate ? { checkOutDate } : {}),
        },
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data;
    },
    { providerName: 'Amadeus Hotel Offers API' },
  );

  const entries = Array.isArray(raw?.data) ? raw.data : [];
  const offers = entries.flatMap((entry) => (entry.offers || []).map((offer) => ({
    hotelId: entry.hotel?.hotelId,
    offerId: offer.id,
    available: Boolean(entry.available),
    checkInDate: offer.checkInDate,
    checkOutDate: offer.checkOutDate,
    currency: offer.price?.currency || null,
    totalPrice: offer.price?.total ? Number(offer.price.total) : null,
    roomDescription: offer.room?.description?.text || '',
  })));

  return {
    configured: true,
    status: offers.length ? 'live_provider' : 'unavailable',
    available: offers.length ? offers.some((o) => o.available) : false,
    offers,
    message: offers.length ? 'Confirmed live offers retrieved from Amadeus.' : 'No live offers confirmed for the selected dates.',
  };
}

function resetTokenCacheForTest() {
  tokenCache = { accessToken: null, expiresAt: 0 };
}

module.exports = {
  getHotelOffers,
  isConfigured,
  resetTokenCacheForTest,
  searchHotelsByCity,
};
