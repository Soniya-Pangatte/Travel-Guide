const { describe, test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const mongoose = require('mongoose');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.DISABLE_REDIS = 'true';
process.env.JWT_SECRET = 'providers-qa-secret-at-least-32-bytes-long';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.MONGO_URI = process.env.MONGO_URI_PROVIDERS_TEST || 'mongodb://127.0.0.1:27017/travelguide_providers_test';

const createApp = require('../src/app');
const { State, Place, Hotel } = require('../src/models');
const { STATES, seedDatabase } = require('../src/seedData');
const {
  amadeusProvider,
  googlePlacesProvider,
  openTripMapProvider,
  setProviderHttpClientForTest,
  unsplashProvider,
} = require('../src/services/providers');
const {
  resolveDestinationMedia,
  resolveHotelMedia,
  resolveStateMedia,
} = require('../src/services/imageResolutionService');

let app;
let server;

describe('RoveIndia Real-Time Travel Providers & Image Matching Suite', () => {
  before(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    await mongoose.connection.dropDatabase();
    await seedDatabase({ disconnect: false });
    app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  });

  after(async () => {
    setProviderHttpClientForTest(null);
    delete process.env.GOOGLE_PLACES_API_KEY;
    delete process.env.OPENTRIPMAP_API_KEY;
    delete process.env.UNSPLASH_ACCESS_KEY;
    delete process.env.AMADEUS_CLIENT_ID;
    delete process.env.AMADEUS_CLIENT_SECRET;
    amadeusProvider.resetTokenCacheForTest();
    await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  beforeEach(() => {
    setProviderHttpClientForTest(null);
    delete process.env.GOOGLE_PLACES_API_KEY;
    delete process.env.OPENTRIPMAP_API_KEY;
    delete process.env.UNSPLASH_ACCESS_KEY;
    delete process.env.AMADEUS_CLIENT_ID;
    delete process.env.AMADEUS_CLIENT_SECRET;
    amadeusProvider.resetTokenCacheForTest();
  });

  test('1. Covers all 36 Indian States & Union Territories without duplicate cover URLs', async () => {
    assert.equal(STATES.length, 36);
    const statesCount = STATES.filter((s) => s.type === 'state').length;
    const utCount = STATES.filter((s) => s.type === 'union_territory').length;
    assert.equal(statesCount, 28);
    assert.equal(utCount, 8);

    const res = await request(app).get('/api/states').expect(200);
    assert.equal(res.body.count, 36);

    // Ensure distinct states do NOT reuse the exact same cover image URL
    const coverUrls = res.body.states.map((s) => s.coverImage).filter(Boolean);
    assert.equal(new Set(coverUrls).size, coverUrls.length);

    // Unphotographed state (e.g. Meghalaya without Unsplash key) never silently borrows Taj Mahal
    const meghalaya = res.body.states.find((s) => s.slug === 'meghalaya');
    assert.equal(meghalaya.coverImage, null);

    // Curated state (Rajasthan, Goa, Maharashtra) retains its distinct cover
    const rajasthan = res.body.states.find((s) => s.slug === 'rajasthan');
    const goa = res.body.states.find((s) => s.slug === 'goa');
    assert.ok(rajasthan.coverImage && goa.coverImage && rajasthan.coverImage !== goa.coverImage);
  });

  test('2. Image matching never substitutes unrelated or cross-hotel photographs', async () => {
    const conradPune = await Hotel.findOne({ name: 'Conrad Pune' }).lean();
    assert.ok(conradPune);

    const hotelMedia = await resolveHotelMedia(conradPune, { allowLiveLookup: false });
    assert.equal(hotelMedia.verified, false);
    assert.equal(hotelMedia.primaryMedia, null);
    assert.equal(hotelMedia.dataStatus, 'unavailable');

    const tajMahal = await Place.findOne({ name: 'Taj Mahal' }).lean();
    const tajMedia = await resolveDestinationMedia(tajMahal, { allowLiveLookup: false });
    assert.equal(tajMedia.verified, true);
    assert.ok(tajMedia.primaryMedia.imageUrl.includes('photo-1564507592333-c60657eea523'));

    const meghalaya = await State.findOne({ slug: 'meghalaya' }).lean();
    const meghalayaMedia = await resolveStateMedia(meghalaya, { allowLiveLookup: false });
    assert.equal(meghalayaMedia.verified, false);
    assert.equal(meghalayaMedia.primaryMedia, null);
  });

  test('3. Google Places API (New): field masks, photo proxy, author attribution, and quota errors', async () => {
    process.env.GOOGLE_PLACES_API_KEY = 'fake-google-places-key-for-test';
    const capturedHeaders = [];

    setProviderHttpClientForTest({
      post: async (url, body, config) => {
        capturedHeaders.push({ url, headers: config.headers });
        return {
          data: {
            places: [
              {
                id: 'ChIJ_gateway_of_india',
                displayName: { text: 'Gateway of India, Mumbai' },
                formattedAddress: 'Apollo Bandar, Colaba, Mumbai, Maharashtra 400001',
                location: { latitude: 18.922, longitude: 72.8347 },
                rating: 4.7,
                userRatingCount: 152000,
                types: ['tourist_attraction', 'landmark'],
                photos: [
                  {
                    name: 'places/ChIJ_gateway_of_india/photos/AXCi2Q123',
                    authorAttributions: [{ displayName: 'Aarav Photo', uri: 'https://maps.google.com/maps/contrib/123' }],
                  },
                ],
              },
            ],
          },
        };
      },
      get: async (url, config) => {
        capturedHeaders.push({ url, headers: config.headers });
        if (url.includes('/media')) {
          return { data: { photoUri: 'https://lh3.googleusercontent.com/places/gateway-verified=s1200' } };
        }
        return {
          data: {
            id: 'ChIJ_gateway_of_india',
            displayName: { text: 'Gateway of India, Mumbai' },
            formattedAddress: 'Apollo Bandar, Colaba, Mumbai, Maharashtra 400001',
            location: { latitude: 18.922, longitude: 72.8347 },
            rating: 4.7,
            userRatingCount: 152000,
            photos: [
              {
                name: 'places/ChIJ_gateway_of_india/photos/AXCi2Q123',
                authorAttributions: [{ displayName: 'Aarav Photo', uri: 'https://maps.google.com/maps/contrib/123' }],
              },
            ],
          },
        };
      },
    });

    const searchRes = await request(app)
      .get('/api/destinations/search?q=Gateway+of+India&state=maharashtra')
      .expect(200);

    assert.ok(searchRes.body.destinations.length >= 1);
    assert.ok(capturedHeaders[0].headers['X-Goog-FieldMask'].includes('places.photos'));
    assert.equal(capturedHeaders[0].headers['X-Goog-Api-Key'], 'fake-google-places-key-for-test');

    const gateway = await Place.findOne({ name: 'Gateway of India' }).lean();
    const photoRes = await request(app).get(`/api/destinations/${gateway._id}/photos`).expect(200);
    assert.equal(photoRes.body.verified, true);
    assert.equal(photoRes.body.dataStatus, 'live_provider');
    assert.ok(photoRes.body.primaryMedia.imageUrl.startsWith('/api/destinations/media/google-photo?name='));
    assert.equal(photoRes.body.attribution[0].displayName, 'Aarav Photo');

    // Photo proxy redirects securely without exposing API key
    const proxyRes = await request(app)
      .get(photoRes.body.primaryMedia.imageUrl)
      .expect(302);
    assert.equal(proxyRes.headers.location, 'https://lh3.googleusercontent.com/places/gateway-verified=s1200');

    // Rate limit propagation check
    setProviderHttpClientForTest({
      post: async () => {
        const err = new Error('Quota exceeded');
        err.response = { status: 429 };
        throw err;
      },
    });
    await assert.rejects(
      () => googlePlacesProvider.textSearch('Ajanta Caves'),
      (err) => err.status === 429 && err.code === 'PROVIDER_RATE_LIMIT',
    );
  });

  test('4. OpenTripMap & Unsplash enforce relevance checks, UTM attribution, and India bounds', async () => {
    process.env.OPENTRIPMAP_API_KEY = 'fake-otm-key';
    process.env.UNSPLASH_ACCESS_KEY = 'fake-unsplash-key';

    setProviderHttpClientForTest({
      get: async (url) => {
        if (url.includes('opentripmap.com/0.1/en/places/radius')) {
          return {
            data: [
              { xid: 'W100', name: 'Raigad Fort', kinds: 'historic', rate: 3, point: { lat: 18.2347, lon: 73.4464 } },
              { xid: 'W100', name: 'Raigad Fort Duplicate', kinds: 'historic', rate: 3, point: { lat: 18.2347, lon: 73.4464 } },
              { xid: 'W_OUT', name: 'Non-India Place', kinds: 'historic', rate: 3, point: { lat: 48.8566, lon: 2.3522 } },
            ],
          };
        }
        if (url.includes('opentripmap.com/0.1/en/places/xid/W100')) {
          return {
            data: {
              xid: 'W100',
              name: 'Raigad Fort',
              point: { lat: 18.2347, lon: 73.4464 },
              address: { city: 'Raigad', state: 'Maharashtra' },
              preview: { source: 'https://upload.wikimedia.org/wikipedia/commons/raigad.jpg' },
              wikipedia_extracts: { title: 'Raigad Fort', text: 'Hill fort of Chhatrapati Shivaji Maharaj.' },
            },
          };
        }
        if (url.includes('api.unsplash.com/search/photos')) {
          return {
            data: {
              results: [
                {
                  id: 'unrel-1',
                  alt_description: 'Snowy cabin in Switzerland',
                  urls: { regular: 'https://images.unsplash.com/photo-wrong' },
                  user: { name: 'Wrong Photographer', links: { html: 'https://unsplash.com/@wrong' } },
                },
                {
                  id: 'megh-1',
                  alt_description: 'Living root bridge waterfall in Meghalaya India',
                  urls: { regular: 'https://images.unsplash.com/photo-meghalaya-verified' },
                  user: { name: 'Neha Explorer', links: { html: 'https://unsplash.com/@neha' } },
                },
              ],
            },
          };
        }
        return { data: {} };
      },
    });

    const otm = await openTripMapProvider.searchAttractions({ lat: 18.2347, lng: 73.4464, limit: 5 });
    assert.equal(otm.places.length, 1);
    assert.equal(otm.places[0].name, 'Raigad Fort');

    const unsplash = await unsplashProvider.searchPhotos('Meghalaya India waterfalls', {
      entityType: 'state',
      entityId: 'meghalaya',
      targetName: 'Meghalaya',
      extraKeywords: ['waterfalls', 'root-bridges'],
    });
    assert.equal(unsplash.photos.length, 1);
    assert.equal(unsplash.photos[0].imageUrl, 'https://images.unsplash.com/photo-meghalaya-verified');
    assert.ok(unsplash.photos[0].attribution[0].url.includes('utm_source=roveindia'));
  });

  test('5. Amadeus Hotel API reports unavailable honestly when unconfigured and parses live offers when mocked', async () => {
    const hotel = await Hotel.findOne({ name: 'Conrad Pune' }).lean();
    assert.ok(hotel);

    const unconfRes = await request(app).get(`/api/hotels/${hotel._id}/availability`).expect(200);
    assert.equal(unconfRes.body.configured, false);
    assert.equal(unconfRes.body.status, 'unavailable');
    assert.equal(unconfRes.body.available, null);

    // Mock Amadeus OAuth + live offers
    process.env.AMADEUS_CLIENT_ID = 'amadeus-id';
    process.env.AMADEUS_CLIENT_SECRET = 'amadeus-secret';
    setProviderHttpClientForTest({
      post: async () => ({ data: { access_token: 'mock-amadeus-token', expires_in: 1800 } }),
      get: async () => ({
        data: {
          data: [
            {
              available: true,
              hotel: { hotelId: 'AMADEUS_PNQ_01' },
              offers: [{ id: 'OFFER_1', checkInDate: '2026-12-20', checkOutDate: '2026-12-22', price: { currency: 'INR', total: '29000' } }],
            },
          ],
        },
      }),
    });

    const liveOffers = await amadeusProvider.getHotelOffers({
      hotelIds: ['AMADEUS_PNQ_01'],
      checkInDate: '2026-12-20',
      checkOutDate: '2026-12-22',
    });
    assert.equal(liveOffers.configured, true);
    assert.equal(liveOffers.status, 'live_provider');
    assert.equal(liveOffers.available, true);
    assert.equal(liveOffers.offers[0].totalPrice, 29000);
  });

  test('6. Provider status endpoint never exposes API secrets', async () => {
    process.env.GOOGLE_PLACES_API_KEY = 'super-secret-google-key';
    const res = await request(app).get('/api/destinations/providers/status').expect(200);
    assert.equal(res.body.providers.googlePlaces.configured, true);
    assert.equal(JSON.stringify(res.body).includes('super-secret-google-key'), false);
  });
});
