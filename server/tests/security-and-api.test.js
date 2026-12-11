const { after, before, describe, test } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-supertest-qa-secret-at-least-32-bytes-long';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/travelguide_supertest_qa';

const createApp = require('../src/app');
const { seedDatabase } = require('../src/seedData');
const { Place, Hotel, Guide, User } = require('../src/models');

let app;
let userToken;
let refreshToken;
let adminToken;
let userId;
let samplePlaceId;
let sampleHotelId;
let sampleGuideId;

before(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();
  await seedDatabase({ disconnect: false });

  const [place, hotel, guide] = await Promise.all([
    Place.findOne().lean(),
    Hotel.findOne().lean(),
    Guide.findOne({ isVerified: true }).lean(),
  ]);
  samplePlaceId = String(place._id);
  sampleHotelId = String(hotel._id);
  sampleGuideId = String(guide._id);

  app = createApp();

  const reg = await request(app)
    .post('/api/auth/register')
    .send({ name: 'QA Traveler', email: 'qa.traveler@example.com', password: 'Password123' });
  userToken = reg.body.tokens.access;
  refreshToken = reg.body.tokens.refresh;
  userId = reg.body.user._id;

  const adm = await request(app)
    .post('/api/auth/register')
    .send({ name: 'QA Admin', email: 'qa.admin@example.com', password: 'Password123' });
  await User.updateOne({ _id: adm.body.user._id }, { $set: { role: 'admin' } });
  const admLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'qa.admin@example.com', password: 'Password123' });
  adminToken = admLogin.body.tokens.access;
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('RoveIndia Phase 10 Supertest API & Security QA Suite', () => {
  test('1. Security: Expired JWT, Invalid JWT, and Refresh-as-Access tokens are rejected (401)', async () => {
    const expiredToken = jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '-10s' });

    const r1 = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expiredToken}`);
    assert.equal(r1.status, 401);

    const r2 = await request(app).get('/api/auth/me').set('Authorization', 'Bearer malformed.jwt.value');
    assert.equal(r2.status, 401);

    const r3 = await request(app).get('/api/trips').set('Authorization', `Bearer ${refreshToken}`);
    assert.equal(r3.status, 401);

    const r4 = await request(app).get('/api/saved');
    assert.equal(r4.status, 401);
  });

  test('2. Security: Duplicate registration (409), invalid inputs (400), malformed JSON, and role escalation blocks', async () => {
    const dup = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Dup', email: 'qa.traveler@example.com', password: 'Password123' });
    assert.equal(dup.status, 409);

    const badInput = await request(app)
      .post('/api/auth/register')
      .send({ name: '', email: 'not-an-email', password: '123' });
    assert.equal(badInput.status, 400);

    const malformedJson = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken-json"');
    assert.equal(malformedJson.status, 400);

    await request(app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ role: 'admin', bio: 'QA bio update' })
      .expect(200);

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${userToken}`).expect(200);
    assert.equal(me.body.user.role, 'traveler');
    assert.equal(me.body.user.bio, 'QA bio update');
  });

  test('3. Security: File upload validation & admin RBAC boundaries via Supertest', async () => {
    const badFile = await request(app)
      .post(`/api/uploads/photo?targetType=Place&targetId=${samplePlaceId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .set('Content-Type', 'image/jpeg')
      .send(Buffer.from('<html>not-an-image</html>'));
    assert.equal(badFile.status, 400);

    await request(app).get('/api/admin/overview').set('Authorization', `Bearer ${userToken}`).expect(403);
    await request(app).get('/api/admin/overview').set('Authorization', `Bearer ${adminToken}`).expect(200);
  });

  test('4. Security: AI rate limiter returns 429 when limit exceeded', async () => {
    const prevLimit = process.env.AI_RATE_LIMIT_MAX;
    process.env.AI_RATE_LIMIT_MAX = '2';
    const limitedApp = createApp();
    try {
      await request(limitedApp).post('/api/ai/budget').send({ destination: 'Jaipur', days: 2 });
      await request(limitedApp).post('/api/ai/budget').send({ destination: 'Jaipur', days: 2 });
      const third = await request(limitedApp).post('/api/ai/budget').send({ destination: 'Jaipur', days: 2 });
      assert.equal(third.status, 429);
    } finally {
      if (prevLimit === undefined) delete process.env.AI_RATE_LIMIT_MAX;
      else process.env.AI_RATE_LIMIT_MAX = prevLimit;
    }
  });

  test('5. Core APIs (States, Places, Hotels, Guides, Saved, Trips, AI Budget) pass Supertest contract checks', async () => {
    const statesRes = await request(app).get('/api/states').expect(200);
    assert.ok(statesRes.body.states.length > 0);
    const firstSlug = statesRes.body.states[0].slug;
    await request(app).get(`/api/states/${firstSlug}`).expect(200);

    const placesRes = await request(app).get('/api/places?limit=5').expect(200);
    assert.ok(placesRes.body.places.length > 0);
    const northPlaces = await request(app).get('/api/places?region=north&sort=name&limit=5').expect(200);
    assert.ok(northPlaces.body.places.length > 0);
    if (northPlaces.body.places.length >= 2) {
      assert.ok(northPlaces.body.places[0].name.localeCompare(northPlaces.body.places[1].name) <= 0);
    }
    await request(app).get(`/api/places/${samplePlaceId}`).expect(200);
    await request(app).get('/api/places/not-a-valid-id').expect(404);

    const hotelsRes = await request(app).get('/api/hotels?limit=5').expect(200);
    assert.ok(hotelsRes.body.hotels.length > 0);
    const puneHotels = await request(app).get('/api/hotels?q=Pune').expect(200);
    assert.ok(puneHotels.body.hotels.length >= 2);
    assert.ok(puneHotels.body.hotels.some((h) => h.city === 'Pune'));
    const sortedHotels = await request(app).get('/api/hotels?sort=price_asc&limit=5').expect(200);
    if (sortedHotels.body.hotels.length >= 2) {
      assert.ok(sortedHotels.body.hotels[0].pricePerNight <= sortedHotels.body.hotels[1].pricePerNight);
    }
    await request(app).get(`/api/hotels/${sampleHotelId}`).expect(200);

    const guidesRes = await request(app).get('/api/guides?limit=5').expect(200);
    assert.ok(guidesRes.body.guides.length > 0);
    const sortedGuides = await request(app).get('/api/guides?sort=price_desc&limit=5').expect(200);
    if (sortedGuides.body.guides.length >= 2) {
      assert.ok(sortedGuides.body.guides[0].pricePerDay >= sortedGuides.body.guides[1].pricePerDay);
    }
    await request(app).get(`/api/guides/${sampleGuideId}`).expect(200);

    await request(app).put(`/api/saved/places/${samplePlaceId}`).set('Authorization', `Bearer ${userToken}`).expect(200);
    const saved = await request(app).get('/api/saved').set('Authorization', `Bearer ${userToken}`).expect(200);
    assert.equal(saved.body.saved.places.length, 1);

    const tripCreate = await request(app)
      .post('/api/trips')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'Supertest QA Trip', states: ['Rajasthan'], days: 2, budget: { total: 10000 } })
      .expect(201);
    const tripId = tripCreate.body.trip._id;

    await request(app).get(`/api/trips/${tripId}`).set('Authorization', `Bearer ${userToken}`).expect(200);
    await request(app).delete(`/api/trips/${tripId}`).set('Authorization', `Bearer ${userToken}`).expect(200);

    const budgetRes = await request(app)
      .post('/api/ai/budget')
      .send({ destination: 'Rajasthan', days: 3, people: 2, budgetCategory: 'mid' })
      .expect(200);
    assert.ok(budgetRes.body.estimate.total > 0);
  });
});
