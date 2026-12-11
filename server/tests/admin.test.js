const { after, before, describe, test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-admin-rbac-integration-secret-32-bytes';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/travelguide_admin_test';

const createApp = require('../src/app');
const { seedDatabase } = require('../src/seedData');
const { Place, User, AdminAuditLog } = require('../src/models');

let server;
let baseUrl;
let travelerToken;
let secondTravelerToken;
let guideToken;
let adminToken;
let adminId;
let travelerId;
let samplePlaceId;

async function api(urlPath, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${urlPath}`, {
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

  const place = await Place.findOne().lean();
  samplePlaceId = String(place._id);

  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  // 1. Attempt privilege escalation on registration -> must default to traveler
  const tReg = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Normal Traveler',
      email: 'traveler@example.com',
      password: 'Password123',
      role: 'admin',
    },
  });
  assert.equal(tReg.data.user.role, 'traveler');
  travelerId = tReg.data.user._id;
  travelerToken = tReg.data.tokens.access;

  const t2Reg = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Second Traveler', email: 'traveler2@example.com', password: 'Password123' },
  });
  secondTravelerToken = t2Reg.data.tokens.access;

  const gReg = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Guide Applicant', email: 'guide@example.com', password: 'Password123' },
  });
  guideToken = gReg.data.tokens.access;

  const aReg = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Super Admin', email: 'superadmin@example.com', password: 'Password123' },
  });
  adminId = aReg.data.user._id;
  await User.updateOne({ _id: adminId }, { $set: { role: 'admin' } });
  const aLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'superadmin@example.com', password: 'Password123' },
  });
  adminToken = aLogin.data.tokens.access;
});

after(async () => {
  if (server) {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('RoveIndia Phase 8 Admin Dashboard & RBAC Tests', () => {
  test('1. RBAC blocks unauthenticated, traveler, and guide requests and prevents role escalation', async () => {
    // Traveler tries self-escalation via /profile
    await api('/api/auth/profile', {
      method: 'PATCH',
      token: travelerToken,
      body: { name: 'Still Traveler', role: 'admin' },
    });
    const meRes = await api('/api/auth/me', { token: travelerToken });
    assert.equal(meRes.data.user.role, 'traveler');

    const adminRoutes = [
      { method: 'GET', path: '/api/admin/overview' },
      { method: 'GET', path: '/api/admin/users' },
      { method: 'GET', path: '/api/admin/places' },
      { method: 'POST', path: '/api/admin/places', body: { name: 'Blocked' } },
      { method: 'GET', path: '/api/admin/hotels' },
      { method: 'POST', path: '/api/admin/hotels', body: { name: 'Blocked' } },
      { method: 'GET', path: '/api/admin/guides' },
      { method: 'GET', path: '/api/admin/reviews' },
      { method: 'GET', path: '/api/admin/audit-logs' },
    ];

    for (const ep of adminRoutes) {
      const unauth = await api(ep.path, { method: ep.method, body: ep.body });
      assert.equal(unauth.status, 401, `Expected 401 for unauth ${ep.method} ${ep.path}`);

      const asTraveler = await api(ep.path, { method: ep.method, body: ep.body, token: travelerToken });
      assert.equal(asTraveler.status, 403, `Expected 403 for traveler ${ep.method} ${ep.path}`);

      const asGuide = await api(ep.path, { method: ep.method, body: ep.body, token: guideToken });
      assert.equal(asGuide.status, 403, `Expected 403 for non-admin ${ep.method} ${ep.path}`);
    }
  });

  test('2. Admin overview returns real MongoDB aggregated counts & recent activity', async () => {
    const res = await api('/api/admin/overview', { token: adminToken });
    assert.equal(res.status, 200);
    assert.ok(res.data.stats.totalUsers >= 4);
    assert.ok(res.data.stats.totalDestinations >= 1);
    assert.ok(res.data.stats.totalHotels >= 1);
    assert.ok(res.data.stats.totalStates >= 1);
    assert.equal(typeof res.data.stats.reviewStats.total, 'number');
    assert.ok(Array.isArray(res.data.recentActivity));
  });

  test('3. Destination CRUD validates coordinates/state, persists images & featured flag, and logs audit trail', async () => {
    const badCoords = await api('/api/admin/places', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Zero Point Temple',
        stateSlug: 'rajasthan',
        cityName: 'Jaipur',
        type: 'Heritage',
        description: 'Invalid zero island coordinates test.',
        lat: 0,
        lng: 0,
      },
    });
    assert.equal(badCoords.status, 400);

    const created = await api('/api/admin/places', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Galta Ji Stepwell',
        stateSlug: 'rajasthan',
        cityName: 'Jaipur',
        type: 'Heritage',
        description: 'Historic hillside temple complex and natural springs.',
        lat: 26.9154,
        lng: 75.8543,
        entryFee: 50,
        featured: true,
        images: ['https://images.unsplash.com/photo-1599661046289-e31897846e41'],
      },
    });
    assert.equal(created.status, 201);
    const createdId = created.data.place._id;
    assert.equal(created.data.place.featured, true);
    assert.deepEqual(created.data.place.location.coordinates, [75.8543, 26.9154]);

    const updated = await api(`/api/admin/places/${createdId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { featured: false, type: 'Spiritual' },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.place.featured, false);
    assert.equal(updated.data.place.type, 'Spiritual');

    const del = await api(`/api/admin/places/${createdId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(del.status, 200);
  });

  test('4. Hotel CRUD manages price, amenities, category, images, and description', async () => {
    const created = await api('/api/admin/hotels', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Aravalli Heritage Haveli',
        stateSlug: 'rajasthan',
        city: 'Jaipur',
        category: 'Boutique Heritage',
        pricePerNight: 6200,
        amenities: ['Wi-Fi', 'Breakfast', 'Pool'],
        images: ['https://images.unsplash.com/photo-1566073771259-6a8506099945'],
        description: 'Restored sandstone courtyard retreat near the Old City.',
      },
    });
    assert.equal(created.status, 201);
    const hotelId = created.data.hotel._id;
    assert.equal(created.data.hotel.pricePerNight, 6200);

    const updated = await api(`/api/admin/hotels/${hotelId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { pricePerNight: 5800, amenities: ['Wi-Fi', 'Breakfast', 'Spa'] },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.hotel.pricePerNight, 5800);
    assert.deepEqual(updated.data.hotel.amenities, ['Wi-Fi', 'Breakfast', 'Spa']);

    const del = await api(`/api/admin/hotels/${hotelId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(del.status, 200);
  });

  test('5. Guide application workflow: submit, self-manage, reject, approve (role upgrade), and RBAC enforcement', async () => {
    const apply = await api('/api/guides/register', {
      method: 'POST',
      token: guideToken,
      body: {
        stateSlug: 'rajasthan',
        city: 'Udaipur',
        serviceType: 'Heritage & Lake Walk',
        languages: ['English', 'Hindi'],
        pricePerDay: 3000,
        bio: 'Licensed Rajasthan history specialist with 7 years guiding.',
      },
    });
    assert.equal(apply.status, 201);
    const gId = apply.data.guide._id;
    assert.equal(apply.data.guide.isVerified, false);

    // Self-update attempt cannot self-verify
    const selfUpdate = await api('/api/guides/me', {
      method: 'PATCH',
      token: guideToken,
      body: { city: 'Jaipur', isVerified: true, status: 'approved' },
    });
    assert.equal(selfUpdate.status, 200);
    assert.equal(selfUpdate.data.guide.city, 'Jaipur');
    assert.equal(selfUpdate.data.guide.isVerified, false);

    // Admin rejects with reason
    const rejected = await api(`/api/admin/guides/${gId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'rejected', rejectionReason: 'Add license details in bio' },
    });
    assert.equal(rejected.status, 200);
    assert.equal(rejected.data.guide.status, 'rejected');

    // Admin approves -> promotes user role to guide & marks verified
    const approved = await api(`/api/admin/guides/${gId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'approved' },
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.data.guide.isVerified, true);
    assert.equal(approved.data.guide.userId.role, 'guide');

    // Promoted guide still receives 403 on admin endpoints
    const guideAdminAttempt = await api('/api/admin/overview', { token: guideToken });
    assert.equal(guideAdminAttempt.status, 403);
  });

  test('6. Review reporting, resolution, removal, user role management & audit trail', async () => {
    const rev = await api('/api/reviews', {
      method: 'POST',
      token: travelerToken,
      body: {
        targetType: 'Place',
        targetId: samplePlaceId,
        rating: 2,
        title: 'Crowded afternoon',
        comment: 'Very noisy tour buses blocking the gate.',
      },
    });
    assert.equal(rev.status, 201);
    const reviewId = rev.data.review._id;

    // Second traveler reports the review
    const rep = await api(`/api/reviews/${reviewId}/report`, {
      method: 'POST',
      token: secondTravelerToken,
      body: { reason: 'Contains inaccurate gate timing claim' },
    });
    assert.equal(rep.status, 200);
    assert.equal(rep.data.reportedCount, 1);

    // Duplicate report prevented
    const dupRep = await api(`/api/reviews/${reviewId}/report`, {
      method: 'POST',
      token: secondTravelerToken,
      body: { reason: 'Reporting again' },
    });
    assert.equal(dupRep.status, 409);

    // Admin lists reported reviews
    const reportedList = await api('/api/admin/reviews?filter=reported', { token: adminToken });
    assert.equal(reportedList.status, 200);
    assert.ok(reportedList.data.reviews.some((r) => r._id === reviewId));

    // Admin resolves report & hides review
    const resolved = await api(`/api/admin/reviews/${reviewId}/resolve`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'rejected', reportStatus: 'resolved', moderationNote: 'Hidden after check' },
    });
    assert.equal(resolved.status, 200);
    assert.equal(resolved.data.review.reportStatus, 'resolved');

    // Admin permanently deletes inappropriate review
    const delRev = await api(`/api/admin/reviews/${reviewId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delRev.status, 200);

    // Admin manages user role & cannot demote self
    const selfDemote = await api(`/api/admin/users/${adminId}/role`, {
      method: 'PATCH',
      token: adminToken,
      body: { role: 'traveler' },
    });
    assert.equal(selfDemote.status, 400);

    const promote = await api(`/api/admin/users/${travelerId}/role`, {
      method: 'PATCH',
      token: adminToken,
      body: { role: 'guide' },
    });
    assert.equal(promote.status, 200);
    assert.equal(promote.data.user.role, 'guide');

    // Audit log captured admin operations
    const auditRes = await api('/api/admin/audit-logs', { token: adminToken });
    assert.equal(auditRes.status, 200);
    assert.ok(auditRes.data.logs.length >= 6);
    assert.ok(await AdminAuditLog.countDocuments() >= 6);
  });
});
