const { after, before, describe, test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-integration-secret-at-least-32-bytes-long';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/travelguide_test';

const createApp = require('../src/app');
const { seedDatabase } = require('../src/seedData');
const { User, Guide, Place, Hotel, Itinerary, RefreshToken } = require('../src/models');

let server;
let baseUrl;

async function api(path, { method = 'GET', body, token, cookie, origin } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;
  if (origin) headers.Origin = origin;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  return { status: res.status, data, setCookie };
}

function extractCookiePair(setCookieHeaders, name) {
  const match = setCookieHeaders.find((line) => line.startsWith(`${name}=`));
  return match ? match.split(';')[0] : '';
}

before(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();
  await seedDatabase({ disconnect: false });

  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('RoveIndia Core API Integration Tests', () => {
  let userToken;
  let userCookie;
  let otherToken;
  let createdTripId;

  test('Health check & 404 route handling', async () => {
    const health = await api('/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'ok');

    const missing = await api('/api/does-not-exist');
    assert.equal(missing.status, 404);
    assert.equal(missing.data.success, false);
  });

  test('Registration, duplicate email check, validation, and login', async () => {
    const invalid = await api('/api/auth/register', {
      method: 'POST',
      body: { name: 'Bad', email: 'not-an-email', password: '123' },
    });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.data.success, false);

    const reg = await api('/api/auth/register', {
      method: 'POST',
      body: { name: 'Aarav Sharma', email: 'aarav@example.com', password: 'Password123' },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.success, true);
    assert.ok(reg.data.tokens?.access);
    assert.ok(reg.data.tokens?.refresh);
    assert.equal(reg.data.user.email, 'aarav@example.com');
    assert.equal(reg.data.user.password, undefined);
    const regCookie = extractCookiePair(reg.setCookie, 'bv_refresh_token');
    assert.ok(regCookie.startsWith('bv_refresh_token='));

    const dup = await api('/api/auth/register', {
      method: 'POST',
      body: { name: 'Aarav 2', email: 'aarav@example.com', password: 'Password123' },
    });
    assert.equal(dup.status, 409);

    const badLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'aarav@example.com', password: 'WrongPassword' },
    });
    assert.equal(badLogin.status, 401);

    const login = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'aarav@example.com', password: 'Password123' },
    });
    assert.equal(login.status, 200);
    userToken = login.data.tokens.access;
    userCookie = extractCookiePair(login.setCookie, 'bv_refresh_token');
    assert.ok(userCookie);

    const otherReg = await api('/api/auth/register', {
      method: 'POST',
      body: { name: 'Diya Nair', email: 'diya@example.com', password: 'Password123' },
    });
    assert.equal(otherReg.status, 201);
    otherToken = otherReg.data.tokens.access;
  });

  test('Protected routes, refresh-token rotation, reuse detection, and logout', async () => {
    const unauth = await api('/api/auth/me');
    assert.equal(unauth.status, 401);

    const me = await api('/api/auth/me', { token: userToken });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, 'aarav@example.com');

    // Refresh via HttpOnly cookie rotates token
    const refreshed = await api('/api/auth/refresh', {
      method: 'POST',
      cookie: userCookie,
      origin: 'http://localhost:5173',
    });
    assert.equal(refreshed.status, 200);
    assert.ok(refreshed.data.tokens.access);
    const rotatedCookie = extractCookiePair(refreshed.setCookie, 'bv_refresh_token');
    assert.ok(rotatedCookie && rotatedCookie !== userCookie);
    userToken = refreshed.data.tokens.access;

    // Cross-origin cookie refresh rejected
    const badOrigin = await api('/api/auth/refresh', {
      method: 'POST',
      cookie: rotatedCookie,
      origin: 'https://evil.example',
    });
    assert.equal(badOrigin.status, 403);

    // Logout revokes token
    const logout = await api('/api/auth/logout', {
      method: 'POST',
      cookie: rotatedCookie,
      origin: 'http://localhost:5173',
    });
    assert.equal(logout.status, 200);

    const afterLogout = await api('/api/auth/refresh', {
      method: 'POST',
      cookie: rotatedCookie,
      origin: 'http://localhost:5173',
    });
    assert.equal(afterLogout.status, 401);

    // Re-login to verify reuse detection on a fresh token
    const relogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'aarav@example.com', password: 'Password123' },
    });
    const freshCookie = extractCookiePair(relogin.setCookie, 'bv_refresh_token');
    userToken = relogin.data.tokens.access;

    const rot1 = await api('/api/auth/refresh', { method: 'POST', cookie: freshCookie });
    assert.equal(rot1.status, 200);
    const rot1Cookie = extractCookiePair(rot1.setCookie, 'bv_refresh_token');

    // Replaying old freshCookie should fail AND revoke rot1Cookie
    const replay = await api('/api/auth/refresh', { method: 'POST', cookie: freshCookie });
    assert.equal(replay.status, 401);
    const afterReplay = await api('/api/auth/refresh', { method: 'POST', cookie: rot1Cookie });
    assert.equal(afterReplay.status, 401);
  });

  test('Profile updates including preferences and validation', async () => {
    const badAvatar = await api('/api/auth/profile', {
      method: 'PATCH',
      token: userToken,
      body: { avatar: 'javascript:alert(1)' },
    });
    assert.equal(badAvatar.status, 400);

    const updated = await api('/api/auth/profile', {
      method: 'PATCH',
      token: userToken,
      body: {
        name: 'Aarav S.',
        bio: 'Mountain and heritage traveler',
        phone: '+91-9876543210',
        avatar: 'https://images.unsplash.com/photo-1530789253388-582c481c54b0',
        preferences: ['Heritage', 'Mountains'],
      },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.user.name, 'Aarav S.');
    assert.deepEqual(updated.data.user.preferences, ['Heritage', 'Mountains']);
  });

  test('Saved items persistence, duplicate prevention, and removal', async () => {
    const place = await Place.findOne({ name: 'Amber Fort' }).lean();
    const hotel = await Hotel.findOne({ name: 'Rambagh Palace' }).lean();
    const guide = await Guide.findOne({ isVerified: true }).lean();
    assert.ok(place && hotel && guide);

    const savePlace = await api(`/api/saved/places/${place._id}`, { method: 'PUT', token: userToken });
    assert.equal(savePlace.status, 200);
    // Duplicate save should remain idempotent
    await api(`/api/saved/places/${place._id}`, { method: 'PUT', token: userToken });
    await api(`/api/saved/hotels/${hotel._id}`, { method: 'PUT', token: userToken });
    await api(`/api/saved/guides/${guide._id}`, { method: 'PUT', token: userToken });

    const savedList = await api('/api/saved', { token: userToken });
    assert.equal(savedList.status, 200);
    assert.equal(savedList.data.saved.places.length, 1);
    assert.equal(savedList.data.saved.hotels.length, 1);
    assert.equal(savedList.data.saved.guides.length, 1);

    const delHotel = await api(`/api/saved/hotels/${hotel._id}`, { method: 'DELETE', token: userToken });
    assert.equal(delHotel.status, 200);
    const savedAfter = await api('/api/saved', { token: userToken });
    assert.equal(savedAfter.data.saved.hotels.length, 0);

    const badType = await api(`/api/saved/invalid/${place._id}`, { method: 'PUT', token: userToken });
    assert.equal(badType.status, 404);
    const badId = await api('/api/saved/places/not-an-id', { method: 'PUT', token: userToken });
    assert.equal(badId.status, 404);
  });

  test('Trip CRUD, place attachment, ownership enforcement, and invalid IDs', async () => {
    const place = await Place.findOne({ name: 'Hawa Mahal' }).lean();
    assert.ok(place);

    const created = await api('/api/trips', {
      method: 'POST',
      token: userToken,
      body: {
        title: 'Jaipur Weekend',
        states: ['rajasthan'],
        days: 2,
        people: 2,
        budget: { total: 15000, category: 'mid' },
        dayPlans: [{ day: 1, title: 'Pink City', places: [] }],
      },
    });
    assert.equal(created.status, 201);
    createdTripId = created.data.trip._id;

    const list = await api('/api/trips', { token: userToken });
    assert.equal(list.status, 200);
    assert.equal(list.data.total, 1);

    const otherList = await api('/api/trips', { token: otherToken });
    assert.equal(otherList.status, 200);
    assert.equal(otherList.data.total, 0);

    // Ownership guard on GET, PATCH, DELETE
    const otherGet = await api(`/api/trips/${createdTripId}`, { token: otherToken });
    assert.equal(otherGet.status, 404);
    const otherPatch = await api(`/api/trips/${createdTripId}`, {
      method: 'PATCH',
      token: otherToken,
      body: { title: 'Hijacked' },
    });
    assert.equal(otherPatch.status, 404);
    const otherDelete = await api(`/api/trips/${createdTripId}`, { method: 'DELETE', token: otherToken });
    assert.equal(otherDelete.status, 404);

    // Owner updates title & adds a place
    const patched = await api(`/api/trips/${createdTripId}`, {
      method: 'PATCH',
      token: userToken,
      body: { title: 'Jaipur Heritage Escape', addPlaceId: String(place._id), targetDay: 1 },
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.data.trip.title, 'Jaipur Heritage Escape');
    assert.equal(patched.data.trip.dayPlans[0].places[0].placeName, 'Hawa Mahal');

    const badTripId = await api('/api/trips/invalid-id', { token: userToken });
    assert.equal(badTripId.status, 404);

    const deleted = await api(`/api/trips/${createdTripId}`, { method: 'DELETE', token: userToken });
    assert.equal(deleted.status, 200);
    const afterDel = await api(`/api/trips/${createdTripId}`, { token: userToken });
    assert.equal(afterDel.status, 404);
  });

  test('Discovery search, multi-amenity hotels, geo places, verified guides, and 404 IDs', async () => {
    const northStates = await api('/api/states?region=north&featured=true');
    assert.equal(northStates.status, 200);
    assert.ok(northStates.data.states.some((s) => s.slug === 'rajasthan'));
    assert.ok(northStates.data.states.every((s) => s.region === 'north' && s.featured));

    const placeSearch = await api('/api/places?q=Amber');
    assert.equal(placeSearch.status, 200);
    assert.equal(placeSearch.data.places[0].name, 'Amber Fort');

    const geoPlaces = await api('/api/places?lat=26.9124&lng=75.7873&radius=50');
    assert.equal(geoPlaces.status, 200);
    assert.ok(geoPlaces.data.places.length >= 3);

    const placeFacets = await api('/api/places/facets');
    assert.equal(placeFacets.status, 200);
    assert.ok(placeFacets.data.types.includes('Heritage'));

    const multiAmenity = await api('/api/hotels?amenities=Pool,Spa');
    assert.equal(multiAmenity.status, 200);
    assert.ok(multiAmenity.data.hotels.length >= 2);
    assert.ok(multiAmenity.data.hotels.every((h) => h.amenities.includes('Pool') && h.amenities.includes('Spa')));

    const hotelFacets = await api('/api/hotels/facets');
    assert.equal(hotelFacets.status, 200);
    assert.ok(hotelFacets.data.categories.includes('luxury'));

    const guideSearch = await api('/api/guides?q=Jaipur');
    assert.equal(guideSearch.status, 200);
    assert.equal(guideSearch.data.guides.length, 1);
    assert.equal(guideSearch.data.guides[0].city, 'Jaipur');

    // Unverified guide should NOT be exposed via GET /api/guides/:id
    const unverifiedUser = await User.create({
      name: 'Pending Guide',
      email: 'pending@example.com',
      password: 'hashed-password-placeholder',
    });
    const unverifiedGuide = await Guide.create({
      userId: unverifiedUser._id,
      stateSlug: 'goa',
      city: 'Panaji',
      serviceType: 'Food Walk',
      pricePerDay: 1500,
      bio: 'Local foodie',
      isVerified: false,
    });
    const hiddenGuide = await api(`/api/guides/${unverifiedGuide._id}`);
    assert.equal(hiddenGuide.status, 404);

    // Invalid IDs return 404 instead of 500
    assert.equal((await api('/api/places/bad-id')).status, 404);
    assert.equal((await api('/api/hotels/bad-id')).status, 404);
    assert.equal((await api('/api/guides/bad-id')).status, 404);
  });
});
