const { after, before, describe, test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-ai-integration-secret-at-least-32-bytes';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/travelguide_ai_test';
process.env.OPENAI_TIMEOUT_MS = '120';

const createApp = require('../src/app');
const { seedDatabase } = require('../src/seedData');
const aiService = require('../src/services/aiService');
const { Place, Hotel, Itinerary } = require('../src/models');

let server;
let baseUrl;
let authToken;

async function api(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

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

  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const reg = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'AI Tester', email: 'aitester@example.com', password: 'Password123' },
  });
  authToken = reg.data.tokens.access;
});

after(async () => {
  aiService.setOpenAIClientForTest(null);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('RoveIndia Phase 5 AI Intelligence Tests', () => {
  test('1. Unauthorized requests to AI endpoints return 401', async () => {
    const itinRes = await api('/api/ai/itinerary', {
      method: 'POST',
      body: { destination: 'Rajasthan', days: 3 },
    });
    assert.equal(itinRes.status, 401);

    const chatRes = await api('/api/ai/chat', {
      method: 'POST',
      body: { messages: [{ role: 'user', content: 'Hi' }] },
    });
    assert.equal(chatRes.status, 401);

    const regenRes = await api('/api/ai/regenerate-day', {
      method: 'POST',
      body: { tripId: '507f1f77bcf86cd799439011', dayNumber: 1 },
    });
    assert.equal(regenRes.status, 401);
  });

  test('2. Invalid user inputs return 400 validation errors', async () => {
    const missingDest = await api('/api/ai/itinerary', {
      method: 'POST',
      token: authToken,
      body: { days: 3 },
    });
    assert.equal(missingDest.status, 400);

    const badDates = await api('/api/ai/itinerary', {
      method: 'POST',
      token: authToken,
      body: {
        destination: 'Kerala',
        startDate: '2026-12-10',
        endDate: '2026-12-05',
      },
    });
    assert.equal(badDates.status, 400);

    const tooManyDays = await api('/api/ai/itinerary', {
      method: 'POST',
      token: authToken,
      body: { destination: 'Goa', days: 45 },
    });
    assert.equal(tooManyDays.status, 400);

    const tooManyChatMsgs = await api('/api/ai/chat', {
      method: 'POST',
      token: authToken,
      body: {
        messages: Array.from({ length: 21 }, (_, i) => ({ role: 'user', content: `msg ${i}` })),
      },
    });
    assert.equal(tooManyChatMsgs.status, 400);
  });

  test('3. Valid grounded itinerary generation matches real DB IDs & strips hallucinated IDs', async () => {
    const amber = await Place.findOne({ name: 'Amber Fort' }).lean();
    const rambagh = await Hotel.findOne({ name: 'Rambagh Palace' }).lean();
    assert.ok(amber && rambagh);

    aiService.setOpenAIClientForTest({
      chat: {
        completions: {
          create: async () => ({
            usage: { prompt_tokens: 450, completion_tokens: 650, total_tokens: 1100 },
            choices: [{
              message: {
                content: JSON.stringify({
                  title: 'Royal Jaipur & Amber Trail',
                  summary: 'A grounded heritage exploration of Jaipur.',
                  highlights: ['Amber Fort', 'City Palace Jaipur'],
                  dayPlans: [
                    {
                      day: 1,
                      title: 'Forts & Palaces',
                      theme: 'Heritage',
                      estimatedDuration: '8 hours',
                      places: [
                        {
                          placeId: String(amber._id),
                          placeName: 'Amber Fort',
                          timeSlot: 'morning',
                          time: '09:00 AM',
                          duration: '3 hours',
                          entryFee: 9999, // should be overridden by catalog fee (200)
                        },
                        {
                          placeId: '699999999999999999999999', // hallucinated DB ID!
                          placeName: 'Secret Invented Rooftop',
                          timeSlot: 'evening',
                          time: '06:00 PM',
                          duration: '2 hours',
                          entryFee: 300,
                        },
                      ],
                      hotelSuggestion: {
                        hotelId: String(rambagh._id),
                        name: 'Rambagh Palace',
                        area: 'Jaipur',
                        pricePerNight: 35000,
                        category: 'luxury',
                      },
                      meals: [
                        { type: 'breakfast', suggestion: 'Poha & Jalebi', estimatedCost: 150 },
                        { type: 'lunch', suggestion: 'Dal Baati', estimatedCost: 450 },
                      ],
                      transport: { description: 'Private cab', estimatedCost: 1200 },
                    },
                  ],
                  costBreakdown: { accommodation: 35000, transportation: 1200, food: 600, activities: 500, miscellaneous: 1000, total: 38300 },
                  travelTips: ['Visit Amber Fort early'],
                  bestTimeToVisit: 'Oct–Mar',
                  packingEssentials: ['Sunscreen'],
                }),
              },
            }],
          }),
        },
      },
    });

    const res = await api('/api/ai/itinerary', {
      method: 'POST',
      token: authToken,
      body: {
        origin: 'Delhi',
        destination: 'Rajasthan',
        startDate: '2026-12-15',
        endDate: '2026-12-16',
        people: 2,
        budget: 12000, // intentionally lower than Rambagh Palace to trigger low-budget optimization!
        accommodationPreference: 'luxury',
        tripType: 'couple',
        travelMode: 'train',
        preferences: ['Heritage'],
      },
    });

    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
    assert.equal(res.data.isFallback, false);
    assert.ok(res.data.savedId);

    const day1 = res.data.itinerary.dayPlans[0];
    // Verified place keeps real ID & official entryFee (200)
    assert.equal(day1.places[0].placeId, String(amber._id));
    assert.equal(day1.places[0].isVerifiedCatalog, true);
    assert.equal(day1.places[0].entryFee, 200);

    // Hallucinated placeId must be stripped & marked unverified
    assert.equal(day1.places[1].placeId, null);
    assert.equal(day1.places[1].isVerifiedCatalog, false);

    // Verified hotel matched
    assert.equal(day1.hotelSuggestion.hotelId, String(rambagh._id));
    assert.equal(day1.hotelSuggestion.isVerifiedCatalog, true);

    // Low-budget optimization flagged expensive stay & suggested verified budget catalog hotel!
    assert.equal(res.data.itinerary.budgetAnalysis.status, 'over_budget');
    assert.ok(res.data.itinerary.budgetAnalysis.expensiveItems.length >= 1);
    assert.ok(res.data.itinerary.budgetAnalysis.cheaperAlternatives.some((a) => a.isVerifiedCatalog));

    // Token usage recorded
    assert.equal(res.data.usage.totalTokens, 1100);
  });

  test('4. Missing/unknown destination never fabricates DB IDs', async () => {
    aiService.setOpenAIClientForTest({
      chat: {
        completions: {
          create: async () => ({
            usage: { prompt_tokens: 200, completion_tokens: 300, total_tokens: 500 },
            choices: [{
              message: {
                content: JSON.stringify({
                  title: 'Atlantis Sample',
                  dayPlans: [{
                    day: 1,
                    title: 'Day 1',
                    places: [{ placeId: '123456789012345678901234', placeName: 'Unknown Spot', entryFee: 100 }],
                    meals: [{ type: 'lunch', suggestion: 'Cafe', estimatedCost: 300 }],
                    transport: { description: 'Walk', estimatedCost: 0 },
                  }],
                }),
              },
            }],
          }),
        },
      },
    });

    const res = await api('/api/ai/itinerary', {
      method: 'POST',
      token: authToken,
      body: { destination: 'ZootopiaUnknown', days: 1, people: 1, budget: 5000 },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.itinerary.groundedReferences.places.length, 0);
    assert.equal(res.data.itinerary.dayPlans[0].places[0].placeId, null);
    assert.equal(res.data.itinerary.dayPlans[0].places[0].isVerifiedCatalog, false);
  });

  test('5. Large 14-day itinerary & invalid AI JSON retry + fallback recovery', async () => {
    let callCount = 0;
    aiService.setOpenAIClientForTest({
      chat: {
        completions: {
          create: async () => {
            callCount += 1;
            return { choices: [{ message: { content: '{ invalid truncated json...' } }] };
          },
        },
      },
    });

    // Strict mode throws 500 without crashing process
    const strictRes = await api('/api/ai/itinerary', {
      method: 'POST',
      token: authToken,
      body: { destination: 'Kerala', days: 14, people: 2, budget: 60000, strictAI: true },
    });
    assert.equal(strictRes.status, 500);
    assert.equal(callCount, 2); // Retried once!

    // Fallback mode recovers cleanly for a 14-day itinerary using MongoDB catalog
    const fallbackRes = await api('/api/ai/itinerary', {
      method: 'POST',
      token: authToken,
      body: { destination: 'Kerala', days: 14, people: 2, budget: 60000 },
    });
    assert.equal(fallbackRes.status, 200);
    assert.equal(fallbackRes.data.isFallback, true);
    assert.equal(fallbackRes.data.itinerary.dayPlans.length, 14);
  });

  test('6. OpenAI timeout handling (504 in strict mode, safe fallback in default mode)', async () => {
    aiService.setOpenAIClientForTest({
      chat: {
        completions: {
          create: () => new Promise(() => {}), // never resolves -> triggers OPENAI_TIMEOUT_MS=120
        },
      },
    });

    const strictTimeout = await api('/api/ai/itinerary', {
      method: 'POST',
      token: authToken,
      body: { destination: 'Goa', days: 2, people: 2, budget: 15000, strictAI: true },
    });
    assert.equal(strictTimeout.status, 504);

    const safeTimeout = await api('/api/ai/chat', {
      method: 'POST',
      token: authToken,
      body: { messages: [{ role: 'user', content: 'Places in Goa?' }], context: { state: 'Goa' } },
    });
    assert.equal(safeTimeout.status, 200);
    assert.equal(safeTimeout.data.isFallback, true);
    assert.ok(safeTimeout.data.groundedReferences.places.length >= 1);
  });

  test('7. Context-aware Assistant, Day Regeneration & Budget Recalculation', async () => {
    let capturedSystemPrompt = '';
    aiService.setOpenAIClientForTest({
      chat: {
        completions: {
          create: async (payload) => {
            capturedSystemPrompt = payload.messages[0].content;
            if (payload.response_format?.type === 'json_object') {
              return {
                usage: { prompt_tokens: 150, completion_tokens: 200, total_tokens: 350 },
                choices: [{
                  message: {
                    content: JSON.stringify({
                      day: 1,
                      title: 'Refreshed Budget Heritage Day',
                      theme: 'Budget Culture',
                      places: [{ placeName: 'Hawa Mahal', timeSlot: 'morning', entryFee: 50 }],
                      hotelSuggestion: { name: 'Hotel Pearl Palace', pricePerNight: 1200, category: 'budget' },
                      meals: [{ type: 'lunch', suggestion: 'Local Thali', estimatedCost: 200 }],
                      transport: { description: 'Shared auto', estimatedCost: 150 },
                    }),
                  },
                }],
              };
            }
            return {
              usage: { prompt_tokens: 180, completion_tokens: 90, total_tokens: 270 },
              choices: [{ message: { content: 'With ₹3,000 in Jaipur, visit Hawa Mahal (~₹50) and dine locally.' } }],
            };
          },
        },
      },
    });

    const trip = await Itinerary.findOne({ states: 'Rajasthan' }).lean();
    assert.ok(trip);

    // Context-aware chat loads trip + budget + state
    const chat = await api('/api/ai/chat', {
      method: 'POST',
      token: authToken,
      body: {
        messages: [{ role: 'user', content: 'I have ₹3,000 remaining. What can I do?' }],
        context: { itineraryId: String(trip._id), budget: '3000' },
      },
    });
    assert.equal(chat.status, 200);
    assert.ok(capturedSystemPrompt.includes('Amber Fort'));
    assert.ok(capturedSystemPrompt.includes('₹3000'));

    // Regenerate Day 1 updates DB & recalculates budgetAnalysis
    const regen = await api('/api/ai/regenerate-day', {
      method: 'POST',
      token: authToken,
      body: { tripId: String(trip._id), dayNumber: 1, instructions: 'Make it budget friendly' },
    });
    assert.equal(regen.status, 200);
    assert.equal(regen.data.dayPlan.hotelSuggestion.isVerifiedCatalog, true);
    assert.equal(regen.data.trip.budgetAnalysis.status, 'within_budget');

    // Usage monitoring endpoint returns aggregated stats without secrets
    const usageRes = await api('/api/ai/usage', { token: authToken });
    assert.equal(usageRes.status, 200);
    assert.ok(usageRes.data.usage.requests >= 4);
    assert.equal(usageRes.data.usage.apiKey, undefined);
  });

  test('8. Rate limiting (429) and DB failure error handling (500)', async () => {
    // Test rate limiter using isolated app instance with max=2
    process.env.AI_RATE_LIMIT_MAX = '2';
    const limitedApp = createApp();
    const limitedServer = http.createServer(limitedApp);
    await new Promise((resolve) => limitedServer.listen(0, '127.0.0.1', resolve));
    const limitedPort = limitedServer.address().port;

    try {
      const hit = () => fetch(`http://127.0.0.1:${limitedPort}/api/ai/budget`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ days: 3, people: 2 }),
      });
      assert.equal((await hit()).status, 200);
      assert.equal((await hit()).status, 200);
      assert.equal((await hit()).status, 429);
    } finally {
      delete process.env.AI_RATE_LIMIT_MAX;
      await new Promise((resolve) => limitedServer.close(resolve));
    }

    // Test DB failure resilience on State.find
    const originalFind = Place.find;
    Place.find = () => { throw new Error('Simulated MongoDB failure'); };
    try {
      const dbFail = await api('/api/ai/itinerary', {
        method: 'POST',
        token: authToken,
        body: { destination: 'Rajasthan', days: 2 },
      });
      assert.equal(dbFail.status, 500);
      assert.equal(dbFail.data.success, false);
    } finally {
      Place.find = originalFind;
    }
  });
});
