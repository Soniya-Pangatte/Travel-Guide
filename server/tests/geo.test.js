const { after, before, describe, test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-geo-integration-secret-at-least-32-bytes';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/travelguide_geo_test';
process.env.OSRM_TIMEOUT_MS = '120';

const createApp = require('../src/app');
const { seedDatabase } = require('../src/seedData');
const { Place } = require('../src/models');
const geoService = require('../src/services/geoService');
const weatherRouter = require('../src/routes/weather');
const { routeCache, weatherCache } = require('../src/services/cacheService');

let server;
let baseUrl;
const originalWeatherKey = process.env.OPENWEATHER_API_KEY;

async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

before(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();
  await seedDatabase({ disconnect: false });
  await Place.syncIndexes();

  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  geoService.setFetchForTest(null);
  weatherRouter.setHttpClientForTest(null);
  weatherCache.clear();
  routeCache.clear();
  if (originalWeatherKey === undefined) {
    delete process.env.OPENWEATHER_API_KEY;
  } else {
    process.env.OPENWEATHER_API_KEY = originalWeatherKey;
  }

  if (server) {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('RoveIndia Phase 6 Maps, Geospatial, Routing & Weather Tests', () => {
  test('1. Nearby places & hotels reject missing, invalid, [0,0], and out-of-range coordinates', async () => {
    const cases = [
      '/api/places/nearby',
      '/api/places/nearby?lat=26.9&radius=30',
      '/api/places/nearby?lng=75.8&radius=30',
      '/api/places/nearby?lat=&lng=75.8&radius=30',
      '/api/places/nearby?lat=0&lng=0&radius=30',
      '/api/places/nearby?lat=95&lng=77&radius=30',
      '/api/places/nearby?lat=26.9&lng=190&radius=30',
      '/api/places/nearby?lat=26.9&lng=75.8&radius=999',
      '/api/places/nearby?lat=abc&lng=75.8&radius=20',
      '/api/hotels/nearby',
      '/api/hotels/nearby?lat=0&lng=0&radius=30',
      '/api/hotels/nearby?lat=26.9&lng=75.8&radius=0',
    ];

    for (const url of cases) {
      const res = await api(url);
      assert.equal(res.status, 400, `Expected 400 for ${url}, got ${res.status}`);
      assert.equal(res.data.success, false);
    }

    // DB record missing location coordinates does not break geospatial query
    await Place.create({
      name: 'No Coordinate Monument',
      cityName: 'Jaipur',
      stateSlug: 'rajasthan',
      type: 'Heritage',
      description: 'Place without coordinates.',
    });
    const safeNearby = await api('/api/places/nearby?lat=26.9124&lng=75.7873&radius=50');
    assert.equal(safeNearby.status, 200);
    assert.ok(!safeNearby.data.places.some((p) => p.name === 'No Coordinate Monument'));
  });

  test('2. Nearby places & hotels use 2dsphere $geoNear, filter by category, and sort by distanceKm', async () => {
    const target = await Place.findOne({ stateSlug: 'rajasthan' }).lean();
    assert.ok(target?.location?.coordinates?.length === 2);
    const [lng, lat] = target.location.coordinates;

    const nearbyPlaces = await api(`/api/places/nearby?lat=${lat}&lng=${lng}&radius=250&excludeId=${target._id}`);
    assert.equal(nearbyPlaces.status, 200);
    assert.ok(Array.isArray(nearbyPlaces.data.places));
    assert.ok(!nearbyPlaces.data.places.some((p) => String(p._id) === String(target._id)));

    for (let i = 1; i < nearbyPlaces.data.places.length; i += 1) {
      assert.ok(nearbyPlaces.data.places[i].distanceKm >= nearbyPlaces.data.places[i - 1].distanceKm);
    }

    const filtered = await api(`/api/places/nearby?lat=${lat}&lng=${lng}&radius=500&type=${encodeURIComponent(target.type)}`);
    assert.equal(filtered.status, 200);
    for (const p of filtered.data.places) {
      assert.equal(p.type, target.type);
    }

    const nearbyHotels = await api(`/api/hotels/nearby?lat=${lat}&lng=${lng}&radius=300`);
    assert.equal(nearbyHotels.status, 200);
    assert.ok(Array.isArray(nearbyHotels.data.hotels));
  });

  test('3. Empty search results in mid-ocean return 200 with empty list', async () => {
    const emptyRes = await api('/api/places/nearby?lat=-10.5&lng=65.2&radius=50');
    assert.equal(emptyRes.status, 200);
    assert.equal(emptyRes.data.success, true);
    assert.equal(emptyRes.data.total, 0);
    assert.deepEqual(emptyRes.data.places, []);
  });

  test('4. Large marker collection (120+ places) queries cleanly within limit', async () => {
    const docs = Array.from({ length: 120 }, (_, idx) => ({
      name: `Geo Stress Place ${idx + 1}`,
      cityName: 'Jaipur',
      stateSlug: 'rajasthan',
      type: idx % 2 === 0 ? 'Heritage' : 'Viewpoint',
      description: 'Stress-test geospatial pin record.',
      location: {
        type: 'Point',
        coordinates: [75.78 + (idx % 20) * 0.004, 26.91 + Math.floor(idx / 20) * 0.004],
      },
    }));
    await Place.insertMany(docs);

    const res = await api('/api/places/nearby?lat=26.92&lng=75.80&radius=50&limit=60');
    assert.equal(res.status, 200);
    assert.equal(res.data.places.length, 60);
    assert.ok(res.data.places.every((p) => typeof p.distanceKm === 'number'));
  });

  test('5. Route planning validates waypoints and uses OSRM with fallback', async () => {
    routeCache.clear();

    const invalidRoute = await api('/api/routes/plan', {
      method: 'POST',
      body: {
        waypoints: [
          { name: 'Zero Island', lat: 0, lng: 0 },
          { name: 'Jaipur', lat: 26.9124, lng: 75.7873 },
        ],
      },
    });
    assert.equal(invalidRoute.status, 400);

    // Mock OSRM success
    let osrmCalls = 0;
    geoService.setFetchForTest(async () => {
      osrmCalls += 1;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          code: 'Ok',
          routes: [
            {
              distance: 265000,
              duration: 16200,
              geometry: {
                type: 'LineString',
                coordinates: [
                  [77.209, 28.6139],
                  [75.7873, 26.9124],
                ],
              },
              legs: [{ distance: 265000, duration: 16200, summary: 'NH48' }],
            },
          ],
        }),
      };
    });

    const okRoute = await api('/api/routes/plan', {
      method: 'POST',
      body: {
        waypoints: [
          { name: 'Delhi', lat: 28.6139, lng: 77.209 },
          { name: 'Jaipur', lat: 26.9124, lng: 75.7873 },
        ],
        profile: 'driving',
      },
    });
    assert.equal(okRoute.status, 200);
    assert.equal(okRoute.data.route.provider, 'osrm-public');
    assert.equal(okRoute.data.route.isEstimated, true);
    assert.equal(okRoute.data.route.totalDistanceKm, 265);
    assert.equal(okRoute.data.route.geometry.coordinates.length, 2);

    // Repeat hits cache rather than calling fetch again
    const cachedRoute = await api('/api/routes/plan', {
      method: 'POST',
      body: {
        waypoints: [
          { name: 'Delhi', lat: 28.6139, lng: 77.209 },
          { name: 'Jaipur', lat: 26.9124, lng: 75.7873 },
        ],
        profile: 'driving',
      },
    });
    assert.equal(cachedRoute.status, 200);
    assert.equal(cachedRoute.data.route.cached, true);
    assert.equal(osrmCalls, 1);

    // Mock OSRM rate-limit (429) -> safe haversine-fallback
    routeCache.clear();
    geoService.setFetchForTest(async () => ({ ok: false, status: 429 }));
    const osrmRateLimited = await api('/api/routes/plan', {
      method: 'POST',
      body: {
        waypoints: [
          { name: 'Jaipur', lat: 26.9124, lng: 75.7873 },
          { name: 'Udaipur', lat: 24.5854, lng: 73.7125 },
        ],
      },
    });
    assert.equal(osrmRateLimited.status, 200);
    assert.equal(osrmRateLimited.data.route.provider, 'haversine-fallback');

    // Mock OSRM network failure -> haversine-fallback
    routeCache.clear();
    geoService.setFetchForTest(async () => {
      throw new Error('ECONNREFUSED');
    });

    const fallbackRoute = await api('/api/routes/plan', {
      method: 'POST',
      body: {
        waypoints: [
          { name: 'Mumbai', lat: 19.076, lng: 72.8777 },
          { name: 'Pune', lat: 18.5204, lng: 73.8567 },
        ],
      },
    });
    assert.equal(fallbackRoute.status, 200);
    assert.equal(fallbackRoute.data.route.provider, 'haversine-fallback');
    assert.equal(fallbackRoute.data.route.isEstimated, true);
    assert.ok(fallbackRoute.data.route.totalDistanceKm > 100);
    assert.equal(fallbackRoute.data.route.legs.length, 1);
  });

  test('6. Weather endpoint validates inputs, caches responses, and handles timeouts/missing config', async () => {
    weatherCache.clear();

    const badCity = await api('/api/weather');
    assert.equal(badCity.status, 400);

    delete process.env.OPENWEATHER_API_KEY;
    const unconfigured = await api('/api/weather?city=Jaipur');
    assert.equal(unconfigured.status, 503);

    process.env.OPENWEATHER_API_KEY = 'dummy-test-weather-key';
    let httpCalls = 0;
    weatherRouter.setHttpClientForTest({
      get: async (url) => {
        httpCalls += 1;
        if (url.includes('/weather?')) {
          return {
            data: {
              name: 'Jaipur',
              main: { temp: 31, feels_like: 33, humidity: 42 },
              weather: [{ description: 'clear sky', icon: '01d' }],
              wind: { speed: 3.6 },
            },
          };
        }
        return {
          data: {
            list: [
              {
                dt_txt: '2026-11-01 12:00:00',
                main: { temp_min: 21, temp_max: 32, humidity: 40 },
                weather: [{ description: 'clear sky', icon: '01d' }],
              },
              {
                dt_txt: '2026-11-02 12:00:00',
                main: { temp_min: 20, temp_max: 31, humidity: 45 },
                weather: [{ description: 'few clouds', icon: '02d' }],
              },
            ],
          },
        };
      },
    });

    const first = await api('/api/weather?city=Jaipur');
    assert.equal(first.status, 200);
    assert.equal(first.data.cached, false);
    assert.equal(first.data.weather.city, 'Jaipur');
    assert.equal(first.data.weather.forecast.length, 2);
    assert.equal(httpCalls, 2);

    const second = await api('/api/weather?city=jaipur');
    assert.equal(second.status, 200);
    assert.equal(second.data.cached, true);
    assert.equal(httpCalls, 2);

    // Timeout error handling
    weatherCache.clear();
    weatherRouter.setHttpClientForTest({
      get: async () => {
        const err = new Error('timeout exceeded');
        err.code = 'ECONNABORTED';
        throw err;
      },
    });

    const timedOut = await api('/api/weather?city=Udaipur');
    assert.equal(timedOut.status, 503);

    // Rate limit (429) handling + ensure secret key never leaks in error payload
    weatherCache.clear();
    weatherRouter.setHttpClientForTest({
      get: async () => {
        const err = new Error('Too Many Requests');
        err.response = { status: 429 };
        throw err;
      },
    });
    const rateLimited = await api('/api/weather?city=Jodhpur');
    assert.equal(rateLimited.status, 503);
    assert.equal(JSON.stringify(rateLimited.data).includes('dummy-test-weather-key'), false);
  });
});
