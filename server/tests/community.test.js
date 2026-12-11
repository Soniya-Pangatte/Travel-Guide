const fs = require('fs');
const path = require('path');
const { after, before, describe, test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-community-integration-secret-at-least-32-bytes';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/travelguide_community_test';
process.env.MAX_PHOTOS_PER_TARGET = '2';

const createApp = require('../src/app');
const { seedDatabase } = require('../src/seedData');
const { Place, User, TravelPhoto } = require('../src/models');
const { weatherCache } = require('../src/services/cacheService');

let server;
let baseUrl;
let ownerToken;
let otherToken;
let adminToken;
let samplePlaceId;
const createdPhotoPaths = [];

async function api(urlPath, { method = 'GET', body, token, headers: extraHeaders = {} } = {}) {
  const headers = { ...extraHeaders };
  let payload = body;

  if (body !== undefined && !Buffer.isBuffer(body) && typeof body !== 'string') {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: payload,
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

  const ownerRes = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Trip Owner', email: 'owner@example.com', password: 'Password123' },
  });
  ownerToken = ownerRes.data.tokens.access;

  const otherRes = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Other Traveler', email: 'other@example.com', password: 'Password123' },
  });
  otherToken = otherRes.data.tokens.access;

  const adminReg = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Moderator', email: 'admin@example.com', password: 'Password123' },
  });
  await User.updateOne({ _id: adminReg.data.user._id }, { $set: { role: 'admin' } });
  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@example.com', password: 'Password123' },
  });
  adminToken = adminLogin.data.tokens.access;
});

after(async () => {
  for (const diskPath of createdPhotoPaths) {
    await fs.promises.unlink(diskPath).catch(() => {});
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('RoveIndia Phase 7 Itinerary Management, Sharing, Reviews, Uploads & Notifications', () => {
  let tripId;
  let shareSlug;

  test('1. Trip status, reorder + budget recalculation, and duplication persist in MongoDB', async () => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const createRes = await api('/api/trips', {
      method: 'POST',
      token: ownerToken,
      body: {
        title: 'Heritage Jaipur Loop',
        states: ['Rajasthan'],
        days: 1,
        people: 2,
        startDate: tomorrow,
        budget: { total: 15000, category: 'mid' },
        dayPlans: [
          {
            day: 1,
            title: 'Pink City Day',
            places: [
              { placeName: 'Amber Fort', timeSlot: 'morning', entryFee: 500 },
              { placeName: 'City Palace', timeSlot: 'afternoon', entryFee: 700 },
            ],
            hotelSuggestion: { name: 'Haveli Stay', pricePerNight: 3500 },
          },
        ],
      },
    });
    assert.equal(createRes.status, 201);
    tripId = createRes.data.trip._id;
    assert.equal(createRes.data.trip.status, 'planned');

    // Reorder stops & change status to ongoing
    const reorderedPlans = [
      {
        ...createRes.data.trip.dayPlans[0],
        places: [
          { placeName: 'City Palace', timeSlot: 'morning', entryFee: 700 },
          { placeName: 'Amber Fort', timeSlot: 'afternoon', entryFee: 500 },
          { placeName: 'Nahargarh Sunset', timeSlot: 'evening', entryFee: 200 },
        ],
      },
    ];
    const patchRes = await api(`/api/trips/${tripId}`, {
      method: 'PATCH',
      token: ownerToken,
      body: { status: 'ongoing', dayPlans: reorderedPlans },
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.data.trip.status, 'ongoing');
    assert.equal(patchRes.data.trip.dayPlans[0].places[0].placeName, 'City Palace');
    assert.equal(patchRes.data.trip.dayPlans[0].places.length, 3);
    assert.ok(patchRes.data.trip.costBreakdown.total > 0);

    // Other user cannot modify owner's trip
    const forbiddenEdit = await api(`/api/trips/${tripId}`, {
      method: 'PATCH',
      token: otherToken,
      body: { status: 'completed' },
    });
    assert.equal(forbiddenEdit.status, 404);

    // Filter by status
    const filteredList = await api('/api/trips?status=ongoing', { token: ownerToken });
    assert.equal(filteredList.status, 200);
    assert.equal(filteredList.data.trips.length, 1);

    // Duplicate trip creates independent planned copy
    const dupRes = await api(`/api/trips/${tripId}/duplicate`, {
      method: 'POST',
      token: ownerToken,
    });
    assert.equal(dupRes.status, 201);
    assert.notEqual(dupRes.data.trip._id, tripId);
    assert.equal(dupRes.data.trip.status, 'planned');
    assert.match(dupRes.data.trip.title, /\(Copy\)$/);
  });

  test('2. Trip sharing generates public read-only link, blocks unauthorized edits, and supports private/revoke', async () => {
    const unauthShare = await api(`/api/trips/${tripId}/share`, {
      method: 'POST',
      body: { isPublic: true },
    });
    assert.equal(unauthShare.status, 401);

    const shareRes = await api(`/api/trips/${tripId}/share`, {
      method: 'POST',
      token: ownerToken,
      body: { isPublic: true },
    });
    assert.equal(shareRes.status, 200);
    assert.equal(shareRes.data.isPublic, true);
    shareSlug = shareRes.data.shareSlug;
    assert.ok(shareSlug);

    // Unauthenticated viewer can open shared itinerary
    const publicView = await api(`/api/trips/shared/${shareSlug}`);
    assert.equal(publicView.status, 200);
    assert.equal(publicView.data.trip.title, 'Heritage Jaipur Loop');
    assert.equal(publicView.data.trip.userId, undefined);

    // Unauthenticated user cannot duplicate or edit via trip endpoint
    const unauthDup = await api(`/api/trips/${tripId}/duplicate`, { method: 'POST' });
    assert.equal(unauthDup.status, 401);
    const unauthEdit = await api(`/api/trips/${tripId}`, { method: 'PATCH', body: { title: 'Hacked' } });
    assert.equal(unauthEdit.status, 401);

    // Owner toggles private -> link temporarily hidden (404), then re-enables public (200)
    const makePrivate = await api(`/api/trips/${tripId}/share`, {
      method: 'POST',
      token: ownerToken,
      body: { isPublic: false },
    });
    assert.equal(makePrivate.status, 200);
    assert.equal(makePrivate.data.isPublic, false);
    const hiddenView = await api(`/api/trips/shared/${shareSlug}`);
    assert.equal(hiddenView.status, 404);

    await api(`/api/trips/${tripId}/share`, {
      method: 'POST',
      token: ownerToken,
      body: { isPublic: true },
    });

    // Other user cannot share or revoke someone else's trip
    const unauthRevoke = await api(`/api/trips/${tripId}/share`, {
      method: 'DELETE',
      token: otherToken,
    });
    assert.equal(unauthRevoke.status, 404);

    // Owner revokes link -> public lookup returns 404
    const revokeRes = await api(`/api/trips/${tripId}/share`, {
      method: 'DELETE',
      token: ownerToken,
    });
    assert.equal(revokeRes.status, 200);
    assert.equal(revokeRes.data.isPublic, false);

    const afterRevoke = await api(`/api/trips/shared/${shareSlug}`);
    assert.equal(afterRevoke.status, 404);
  });

  test('3. Reviews enforce validation, uniqueness, ownership, pagination, and admin moderation', async () => {
    const unauth = await api('/api/reviews', {
      method: 'POST',
      body: { targetType: 'Place', targetId: samplePlaceId, rating: 5, comment: 'Great visit' },
    });
    assert.equal(unauth.status, 401);

    const invalidRating = await api('/api/reviews', {
      method: 'POST',
      token: ownerToken,
      body: { targetType: 'Place', targetId: samplePlaceId, rating: 7, comment: 'Too high rating' },
    });
    assert.equal(invalidRating.status, 400);

    const createReviewRes = await api('/api/reviews', {
      method: 'POST',
      token: ownerToken,
      body: {
        targetType: 'Place',
        targetId: samplePlaceId,
        rating: 4,
        title: 'Memorable architecture',
        comment: 'Arrive early morning to avoid heat and long queues.',
      },
    });
    assert.equal(createReviewRes.status, 201);
    const reviewId = createReviewRes.data.review._id;

    // Duplicate review from same user blocked with 409
    const dupReview = await api('/api/reviews', {
      method: 'POST',
      token: ownerToken,
      body: {
        targetType: 'Place',
        targetId: samplePlaceId,
        rating: 5,
        comment: 'Trying to review a second time.',
      },
    });
    assert.equal(dupReview.status, 409);

    // Non-owner cannot edit review
    const nonOwnerEdit = await api(`/api/reviews/${reviewId}`, {
      method: 'PATCH',
      token: otherToken,
      body: { rating: 1 },
    });
    assert.equal(nonOwnerEdit.status, 403);

    // Owner edits rating to 5
    const ownerEdit = await api(`/api/reviews/${reviewId}`, {
      method: 'PATCH',
      token: ownerToken,
      body: { rating: 5 },
    });
    assert.equal(ownerEdit.status, 200);
    assert.equal(ownerEdit.data.review.rating, 5);

    // Public listing shows summary
    const listRes = await api(`/api/reviews?targetType=Place&targetId=${samplePlaceId}&page=1&limit=5`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.data.summary.averageRating, 5);
    assert.equal(listRes.data.summary.approvedCount, 1);

    // Non-admin cannot moderate
    const nonAdminMod = await api(`/api/reviews/${reviewId}/moderate`, {
      method: 'PATCH',
      token: otherToken,
      body: { status: 'rejected' },
    });
    assert.equal(nonAdminMod.status, 403);

    // Admin moderates to rejected -> Place rating recalculates back to 0
    const adminMod = await api(`/api/reviews/${reviewId}/moderate`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'rejected', moderationNote: 'Test moderation' },
    });
    assert.equal(adminMod.status, 200);
    const updatedPlace = await Place.findById(samplePlaceId).lean();
    assert.equal(updatedPlace.reviewCount, 0);

    // Admin listing includes rejected reviews; unauthenticated listing excludes them
    const adminList = await api(`/api/reviews?targetType=Place&targetId=${samplePlaceId}`, { token: adminToken });
    assert.equal(adminList.status, 200);
    assert.equal(adminList.data.reviews.some((r) => r._id === reviewId && r.status === 'rejected'), true);
    const anonList = await api(`/api/reviews?targetType=Place&targetId=${samplePlaceId}`);
    assert.equal(anonList.status, 200);
    assert.equal(anonList.data.reviews.length, 0);

    // Owner deletes review
    const delRes = await api(`/api/reviews/${reviewId}`, {
      method: 'DELETE',
      token: ownerToken,
    });
    assert.equal(delRes.status, 200);
  });

  test('4. Travel photo upload validates auth, magic bytes, 2 MB limit, per-target quota, and ownership delete', async () => {
    const unauth = await api(`/api/uploads/photo?targetType=Place&targetId=${samplePlaceId}`, {
      method: 'POST',
      body: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]),
      headers: { 'Content-Type': 'image/png' },
    });
    assert.equal(unauth.status, 401);

    // Reject fake non-image payload disguised as PNG header
    const fakePayload = await api(`/api/uploads/photo?targetType=Place&targetId=${samplePlaceId}`, {
      method: 'POST',
      token: ownerToken,
      body: Buffer.from('not-actually-an-image-script-payload'),
      headers: { 'Content-Type': 'image/png' },
    });
    assert.equal(fakePayload.status, 400);

    // Reject >2 MB file
    const oversized = Buffer.alloc(2 * 1024 * 1024 + 50, 0);
    oversized[0] = 0x89;
    oversized[1] = 0x50;
    oversized[2] = 0x4e;
    oversized[3] = 0x47;
    const tooLarge = await api(`/api/uploads/photo?targetType=Place&targetId=${samplePlaceId}`, {
      method: 'POST',
      token: ownerToken,
      body: oversized,
      headers: { 'Content-Type': 'image/png' },
    });
    assert.equal(tooLarge.status, 413);

    // Valid PNG magic bytes
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    const validJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);

    const upload1 = await api(`/api/uploads/photo?targetType=Place&targetId=${samplePlaceId}&caption=Morning`, {
      method: 'POST',
      token: ownerToken,
      body: validPng,
      headers: { 'Content-Type': 'image/png' },
    });
    assert.equal(upload1.status, 201);
    const photo1Id = upload1.data.photo._id;
    const photo1Record = await TravelPhoto.findById(photo1Id).lean();
    createdPhotoPaths.push(path.join(__dirname, '../uploads/photos', photo1Record.filename));
    assert.equal(fs.existsSync(createdPhotoPaths[0]), true);

    const upload2 = await api(`/api/uploads/photo?targetType=Place&targetId=${samplePlaceId}`, {
      method: 'POST',
      token: ownerToken,
      body: validJpeg,
      headers: { 'Content-Type': 'image/jpeg' },
    });
    assert.equal(upload2.status, 201);
    const photo2Record = await TravelPhoto.findById(upload2.data.photo._id).lean();
    createdPhotoPaths.push(path.join(__dirname, '../uploads/photos', photo2Record.filename));

    // 3rd upload exceeds MAX_PHOTOS_PER_TARGET=2 -> 429
    const overLimit = await api(`/api/uploads/photo?targetType=Place&targetId=${samplePlaceId}`, {
      method: 'POST',
      token: ownerToken,
      body: validPng,
      headers: { 'Content-Type': 'image/png' },
    });
    assert.equal(overLimit.status, 429);

    // Other user cannot delete owner's photo
    const forbidDelete = await api(`/api/uploads/photos/${photo1Id}`, {
      method: 'DELETE',
      token: otherToken,
    });
    assert.equal(forbidDelete.status, 403);

    // Owner deletes both photos and disk files are removed
    const del1 = await api(`/api/uploads/photos/${photo1Id}`, { method: 'DELETE', token: ownerToken });
    assert.equal(del1.status, 200);
    assert.equal(fs.existsSync(createdPhotoPaths[0]), false);

    await api(`/api/uploads/photos/${upload2.data.photo._id}`, { method: 'DELETE', token: ownerToken });
  });

  test('5. Notifications enforce auth, list upcoming reminders, weather alerts, moderation alerts, mark read, and delete', async () => {
    const unauthNotifs = await api('/api/notifications');
    assert.equal(unauthNotifs.status, 401);

    weatherCache.set('rajasthan', {
      city: 'Jaipur',
      temp: 42,
      wind: 14,
      description: 'heavy rain and thunderstorm',
    });

    const listRes = await api('/api/notifications', { token: ownerToken });
    weatherCache.clear();
    assert.equal(listRes.status, 200);
    assert.ok(listRes.data.notifications.length >= 4);
    assert.ok(listRes.data.unreadCount >= 4);
    assert.ok(listRes.data.notifications.some((n) => n.type === 'itinerary_reminder'));
    assert.ok(listRes.data.notifications.some((n) => n.type === 'weather_alert'));
    assert.ok(listRes.data.notifications.some((n) => n.type === 'review_moderation'));

    const firstId = listRes.data.notifications[0]._id;
    const readOne = await api(`/api/notifications/${firstId}/read`, {
      method: 'PATCH',
      token: ownerToken,
    });
    assert.equal(readOne.status, 200);
    assert.equal(readOne.data.notification.isRead, true);

    const readAll = await api('/api/notifications/read-all', {
      method: 'PATCH',
      token: ownerToken,
    });
    assert.equal(readAll.status, 200);
    assert.equal(readAll.data.unreadCount, 0);

    const delNotif = await api(`/api/notifications/${firstId}`, {
      method: 'DELETE',
      token: ownerToken,
    });
    assert.equal(delNotif.status, 200);
  });
});
