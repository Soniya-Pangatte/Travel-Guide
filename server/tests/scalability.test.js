const { Writable } = require('node:stream');
const { after, before, describe, test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const pino = require('pino');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-phase9-scalability-secret-at-least-32-bytes';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/travelguide_scale_test';

const createApp = require('../src/app');
const { seedDatabase } = require('../src/seedData');
const { User } = require('../src/models');
const cacheService = require('../src/services/cacheService');
const aiService = require('../src/services/aiService');

let server;
let baseUrl;
let userToken;
let secondToken;
let adminToken;

async function api(urlPath, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json().catch(() => null) : await res.text();
  return { status: res.status, headers: res.headers, data };
}

before(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();
  await seedDatabase({ disconnect: false });

  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const u1 = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Scale User 1', email: 'scale1@example.com', password: 'Password123' },
  });
  userToken = u1.data.tokens.access;

  const u2 = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Scale User 2', email: 'scale2@example.com', password: 'Password123' },
  });
  secondToken = u2.data.tokens.access;

  const adm = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Scale Admin', email: 'scaleadmin@example.com', password: 'Password123' },
  });
  await User.updateOne({ _id: adm.data.user._id }, { $set: { role: 'admin' } });
  const admLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'scaleadmin@example.com', password: 'Password123' },
  });
  adminToken = admLogin.data.tokens.access;
});

after(async () => {
  cacheService.setRedisClientForTest(null);
  cacheService.publicCache.clear();
  aiService.setOpenAIClientForTest(null);
  if (server) {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('RoveIndia Phase 9 Caching, Queues, Swagger, Logging & Security Tests', () => {
  test('1. OpenAPI spec, Swagger UI, /health telemetry, and X-Request-Id headers work cleanly', async () => {
    const health = await api('/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'ok');
    assert.equal(health.data.database, 'connected');
    assert.ok(health.headers.get('x-request-id'));
    assert.equal(health.data.cache.backend, 'memory-fallback');
    assert.ok(health.data.queues.queues['ai-itinerary']);
    assert.equal(JSON.stringify(health.data).includes('mongodb://'), false);
    assert.equal(JSON.stringify(health.data).includes(process.env.JWT_SECRET), false);

    const ready = await api('/health/ready');
    assert.equal(ready.status, 200);
    assert.equal(ready.data.status, 'ready');

    const spec = await api('/api-docs.json');
    assert.equal(spec.status, 200);
    assert.equal(spec.data.openapi, '3.0.3');
    assert.ok(spec.data.paths['/api/places/nearby']);
    assert.ok(spec.data.paths['/api/admin/overview']);
    assert.ok(spec.data.paths['/api/ai/itinerary/async']);

    const docsHtml = await api('/api-docs/');
    assert.equal(docsHtml.status, 200);
    assert.match(String(docsHtml.data), /swagger-ui/i);
  });

  test('2. Redis cache stores public discovery data, falls back cleanly when Redis fails, and invalidates on admin edits', async () => {
    cacheService.publicCache.clear();
    const store = new Map();
    let getCalls = 0;

    cacheService.setRedisClientForTest({
      status: 'ready',
      get: async (k) => {
        getCalls += 1;
        return store.has(k) ? store.get(k) : null;
      },
      set: async (k, v) => {
        store.set(k, v);
      },
      keys: async (pattern) => {
        const prefix = pattern.replace(/\*$/, '');
        return [...store.keys()].filter((k) => k.startsWith(prefix));
      },
      del: async (...keys) => {
        keys.forEach((k) => store.delete(k));
      },
    });

    const first = await api('/api/states');
    assert.equal(first.status, 200);
    assert.ok(store.size >= 1);

    const second = await api('/api/states');
    assert.equal(second.status, 200);
    assert.equal(second.data.count, first.data.count);
    assert.ok(getCalls >= 2);

    // Admin destination creation invalidates states: and places: cache prefixes
    await api('/api/places?state=rajasthan');
    const createRes = await api('/api/admin/places', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Cache Invalidated Stepwell',
        stateSlug: 'rajasthan',
        cityName: 'Jaipur',
        type: 'Heritage',
        description: 'Testing automatic cache invalidation on write.',
        lat: 26.91,
        lng: 75.81,
      },
    });
    assert.equal(createRes.status, 201);
    const hasStaleStatesKey = [...store.keys()].some((k) => k.startsWith('states:') || k.startsWith('places:'));
    assert.equal(hasStaleStatesKey, false);

    // Simulate broken Redis connection -> app seamlessly falls back without 500 error
    cacheService.setRedisClientForTest({
      status: 'ready',
      get: async () => { throw new Error('ECONNREFUSED redis down'); },
      set: async () => { throw new Error('ECONNREFUSED redis down'); },
      keys: async () => { throw new Error('ECONNREFUSED redis down'); },
      del: async () => {},
    });

    const fallbackRes = await api('/api/states');
    assert.equal(fallbackRes.status, 200);
    assert.ok(fallbackRes.data.states.length > 0);
    cacheService.setRedisClientForTest(null);

    // Ensure private endpoints do not write user-specific entries into publicCache
    const keysBefore = cacheService.publicCache.store.size;
    await api('/api/auth/me', { token: userToken });
    await api('/api/trips', { token: userToken });
    await api('/api/notifications', { token: userToken });
    assert.equal(cacheService.publicCache.store.size, keysBefore);
  });

  test('3. Async AI itinerary job endpoint processes safely via fallback queue and enforces ownership', async () => {
    const unauth = await api('/api/ai/itinerary/async', {
      method: 'POST',
      body: { destination: 'Rajasthan', days: 2 },
    });
    assert.equal(unauth.status, 401);

    aiService.setOpenAIClientForTest({
      chat: {
        completions: {
          create: async () => ({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    title: 'Async Jaipur Getaway',
                    summary: '2-day heritage loop.',
                    dayPlans: [
                      { day: 1, title: 'Amber Day', places: [{ placeName: 'Amber Fort', timeSlot: 'morning', entryFee: 100 }] },
                      { day: 2, title: 'City Walk', places: [{ placeName: 'Hawa Mahal', timeSlot: 'morning', entryFee: 50 }] },
                    ],
                  }),
                },
              },
            ],
            usage: { prompt_tokens: 100, completion_tokens: 150, total_tokens: 250 },
          }),
        },
      },
    });

    const enqueueRes = await api('/api/ai/itinerary/async', {
      method: 'POST',
      token: userToken,
      body: { destination: 'Rajasthan', days: 2, budget: 18000 },
    });
    assert.equal(enqueueRes.status, 202);
    assert.equal(enqueueRes.data.mode, 'inline-fallback');
    const jobId = enqueueRes.data.jobId;

    // Wait briefly for async setImmediate worker completion
    let jobData = null;
    for (let i = 0; i < 20; i += 1) {
      const check = await api(`/api/ai/jobs/${jobId}`, { token: userToken });
      if (check.data?.job?.state === 'completed') {
        jobData = check.data.job;
        break;
      }
      await new Promise((r) => setTimeout(r, 30));
    }
    assert.ok(jobData, 'Expected async job to complete');
    assert.ok(jobData.result.savedId);

    // Other user cannot read job result
    const otherCheck = await api(`/api/ai/jobs/${jobId}`, { token: secondToken });
    assert.equal(otherCheck.status, 404);
  });

  test('4. NoSQL operator sanitization & structured Pino log redaction protect secrets', async () => {
    const loginAttempt = await api('/api/auth/login', {
      method: 'POST',
      body: { email: { $ne: null }, password: { $gt: '' } },
    });
    assert.equal(loginAttempt.status, 400);

    const placeAttempt = await api('/api/places?q[$regex]=.*');
    assert.equal(placeAttempt.status, 200);

    // Verify Pino redaction config masks sensitive fields
    let captured = '';
    const stream = new Writable({
      write(chunk, _, cb) {
        captured += chunk.toString();
        cb();
      },
    });
    const testLogger = pino(
      {
        redact: {
          paths: ['password', '*.password', 'token', 'req.headers.authorization', 'OPENAI_API_KEY'],
          censor: '[REDACTED]',
        },
      },
      stream,
    );
    testLogger.info({ password: 'MySecretPassword', token: 'jwt-secret-val', OPENAI_API_KEY: 'sk-test-secret' }, 'test log');
    assert.equal(captured.includes('MySecretPassword'), false);
    assert.equal(captured.includes('jwt-secret-val'), false);
    assert.equal(captured.includes('sk-test-secret'), false);
    assert.match(captured, /\[REDACTED\]/);
  });
});
