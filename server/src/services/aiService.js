const OpenAI = require('openai');
const { State, Place, Hotel } = require('../models');
const { escapeRegex } = require('../utils/query');
const { analyzeBudget, PRICE_DISCLAIMER } = require('./budgetService');

let openaiClient = null;
let customOpenAIClient = null;

const AI_TIMEOUT_MS = Number(process.env.OPENAI_TIMEOUT_MS) || 25000;
const MODEL_NAME = 'gpt-4o-mini';

const usageMetrics = {
  model: MODEL_NAME,
  requests: 0,
  successes: 0,
  retries: 0,
  fallbacks: 0,
  errors: 0,
  promptTokens: 0,
  completionTokens: 0,
  totalTokens: 0,
  estimatedCostUsd: 0,
};

function recordUsage(usage = {}, { retried = false, fallback = false, failed = false } = {}) {
  usageMetrics.requests += 1;
  if (retried) usageMetrics.retries += 1;
  if (fallback) usageMetrics.fallbacks += 1;
  if (failed) usageMetrics.errors += 1;
  else usageMetrics.successes += 1;

  const promptTokens = Number(usage.prompt_tokens) || 0;
  const completionTokens = Number(usage.completion_tokens) || 0;
  const totalTokens = Number(usage.total_tokens) || (promptTokens + completionTokens);

  usageMetrics.promptTokens += promptTokens;
  usageMetrics.completionTokens += completionTokens;
  usageMetrics.totalTokens += totalTokens;

  // gpt-4o-mini reference rates: $0.15 / 1M input, $0.60 / 1M output
  const callCostUsd = (promptTokens / 1_000_000) * 0.15 + (completionTokens / 1_000_000) * 0.6;
  usageMetrics.estimatedCostUsd = Number((usageMetrics.estimatedCostUsd + callCostUsd).toFixed(6));

  return {
    model: MODEL_NAME,
    promptTokens,
    completionTokens,
    totalTokens,
    estimatedCostUsd: Number(callCostUsd.toFixed(6)),
  };
}

exports.getAIUsageStats = () => ({ ...usageMetrics });

exports.setOpenAIClientForTest = (client) => {
  customOpenAIClient = client;
};

function getOpenAI() {
  if (customOpenAIClient) return customOpenAIClient;
  if (!process.env.OPENAI_API_KEY) {
    const error = new Error('AI service is not configured.');
    error.status = 503;
    throw error;
  }
  if (!openaiClient) {
    openaiClient = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      timeout: AI_TIMEOUT_MS,
      maxRetries: 0,
    });
  }
  return openaiClient;
}

const SYSTEM_PROMPT = `You are RoveIndia AI, India's expert travel planner with grounded knowledge of Indian states, transport, and realistic INR budgets.

Rules:
1. Prefer places and hotels from the provided GROUNDED_CATALOG JSON whenever available.
2. Copy "placeId" or "hotelId" ONLY from GROUNDED_CATALOG. NEVER invent or guess a database ID. If a suggestion is not in GROUNDED_CATALOG, set its ID to null and mark "isVerifiedCatalog": false.
3. All prices must be realistic INR estimates and never claimed as live market prices.
4. For day plans, organize activities across "morning", "afternoon", and "evening" timeSlot values.
5. Respond with VALID JSON only when JSON is requested. No markdown fences or extra commentary.`;

// ── Intent Extraction ─────────────────────────────────────────
async function extractIntent(text = '', explicitContext = {}) {
  const normalizedText = String(text || '').trim();
  const budgetMatch = normalizedText.match(/(?:₹|rs\.?|inr)\s*([\d,]+)/i);
  const extractedBudget = budgetMatch ? Number(budgetMatch[1].replace(/,/g, '')) : undefined;

  const destinationCandidates = [];
  if (explicitContext.destination) destinationCandidates.push(String(explicitContext.destination).trim());
  if (explicitContext.state) destinationCandidates.push(String(explicitContext.state).trim());

  // Match known states from DB against the user query text
  let matchedState = null;
  if (normalizedText || destinationCandidates.length) {
    const allStates = await State.find({}).select('slug name capital region topTags').lean();
    const haystack = `${destinationCandidates.join(' ')} ${normalizedText}`.toLowerCase();
    matchedState = allStates.find(
      (s) => haystack.includes(s.name.toLowerCase())
        || haystack.includes(s.slug.toLowerCase())
        || (s.capital && haystack.includes(s.capital.toLowerCase())),
    ) || null;
  }

  return {
    destinationQuery: destinationCandidates[0] || matchedState?.name || '',
    matchedStateSlug: matchedState?.slug || '',
    matchedState,
    extractedBudget: Number.isFinite(extractedBudget) ? extractedBudget : undefined,
  };
}
exports.extractIntent = extractIntent;

// ── MongoDB Retrieval (RAG-Lite) ──────────────────────────────
async function retrieveDestinationContext({ destination = '', queryText = '', accommodationPreference = '' } = {}) {
  const intent = await extractIntent(queryText || destination, { destination });
  const target = (destination || intent.destinationQuery || '').trim();
  const regex = target ? escapeRegex(target) : null;

  let stateDoc = intent.matchedState || null;
  if (!stateDoc && regex) {
    stateDoc = await State.findOne({
      $or: [
        { slug: { $regex: regex, $options: 'i' } },
        { name: { $regex: regex, $options: 'i' } },
        { capital: { $regex: regex, $options: 'i' } },
      ],
    }).lean();
  }

  const stateSlug = stateDoc?.slug || intent.matchedStateSlug || '';

  const placeQuery = stateSlug
    ? { stateSlug }
    : regex
      ? {
          $or: [
            { name: { $regex: regex, $options: 'i' } },
            { cityName: { $regex: regex, $options: 'i' } },
            { stateSlug: { $regex: regex, $options: 'i' } },
            { type: { $regex: regex, $options: 'i' } },
          ],
        }
      : null;

  const hotelQuery = stateSlug
    ? {
        stateSlug,
        ...(accommodationPreference && ['budget', 'mid-range', 'luxury', 'hostel', 'resort'].includes(accommodationPreference)
          ? { category: accommodationPreference }
          : {}),
      }
    : regex
      ? {
          $or: [
            { city: { $regex: regex, $options: 'i' } },
            { stateSlug: { $regex: regex, $options: 'i' } },
            { name: { $regex: regex, $options: 'i' } },
          ],
        }
      : null;

  const [places, fallbackHotels] = await Promise.all([
    placeQuery ? Place.find(placeQuery).sort({ featured: -1, rating: -1 }).limit(15).lean() : [],
    hotelQuery ? Hotel.find(hotelQuery).sort({ isFeatured: -1, rating: -1 }).limit(8).lean() : [],
  ]);

  let hotels = fallbackHotels;
  if (!hotels.length && stateSlug) {
    hotels = await Hotel.find({ stateSlug }).sort({ isFeatured: -1, rating: -1 }).limit(8).lean();
  }

  return {
    intent,
    state: stateDoc,
    places,
    hotels,
  };
}
exports.retrieveDestinationContext = retrieveDestinationContext;

// ── Timeout + Retry Wrapper ───────────────────────────────────
async function callOpenAIWithRetry(requestPayload, { timeoutMs = AI_TIMEOUT_MS, maxAttempts = 2 } = {}) {
  const client = getOpenAI();
  let lastError = null;
  let retried = false;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (attempt > 1) retried = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('OpenAI request timed out')), timeoutMs);

    try {
      const completionPromise = client.chat.completions.create(
        requestPayload,
        { signal: controller.signal, timeout: timeoutMs },
      );

      const timeoutPromise = new Promise((_, reject) => {
        const err = new Error('AI request timed out');
        err.status = 504;
        err.code = 'AI_TIMEOUT';
        timer && void 0;
        controller.signal.addEventListener('abort', () => reject(err), { once: true });
      });

      const completion = await Promise.race([completionPromise, timeoutPromise]);
      clearTimeout(timer);

      const content = completion?.choices?.[0]?.message?.content;
      if (!content || typeof content !== 'string') {
        const emptyErr = new Error('Empty AI response');
        emptyErr.status = 502;
        throw emptyErr;
      }

      if (requestPayload.response_format?.type === 'json_object') {
        const parsed = JSON.parse(content);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('AI returned non-object JSON');
        }
        return { parsed, content, completion, retried };
      }

      return { parsed: null, content, completion, retried };
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (err.status === 503 || err.code === 'AI_TIMEOUT') {
        if (err.code === 'AI_TIMEOUT') break;
      }
    }
  }

  lastError.retried = retried;
  throw lastError;
}

// ── Grounding & Schema Validation ─────────────────────────────
function inferTimeSlot(timeStr = '', idx = 0) {
  const lower = String(timeStr).toLowerCase();
  if (lower.includes('pm')) {
    const hourMatch = lower.match(/(\d+)/);
    const hour = hourMatch ? Number(hourMatch[1]) : 13;
    if (hour >= 5 && hour < 12) return 'evening';
    return 'afternoon';
  }
  if (lower.includes('am')) return 'morning';
  return ['morning', 'afternoon', 'evening'][idx % 3];
}

function validateAndGroundDayPlan(rawDay = {}, index = 0, placeIndex = new Map(), hotelIndex = new Map()) {
  const dayNumber = Number.isInteger(Number(rawDay.day)) && Number(rawDay.day) > 0 ? Number(rawDay.day) : index + 1;
  const rawPlaces = Array.isArray(rawDay.places) ? rawDay.places : [];

  const places = rawPlaces.slice(0, 8).map((p, idx) => {
    const byId = p?.placeId && placeIndex.byId.get(String(p.placeId));
    const byName = p?.placeName && placeIndex.byName.get(String(p.placeName).trim().toLowerCase());
    const matched = byId || byName || null;

    const officialFee = matched && typeof matched.entryFee?.adult === 'number'
      ? matched.entryFee.adult
      : null;

    const rawFee = Number(p?.entryFee);
    const entryFee = officialFee !== null
      ? officialFee
      : (Number.isFinite(rawFee) && rawFee >= 0 ? rawFee : 0);

    const slot = ['morning', 'afternoon', 'evening'].includes(p?.timeSlot)
      ? p.timeSlot
      : inferTimeSlot(p?.time, idx);

    const coords = matched?.location?.coordinates;
    const validCoords = Array.isArray(coords)
      && coords.length === 2
      && Number.isFinite(coords[0])
      && Number.isFinite(coords[1])
      && !(coords[0] === 0 && coords[1] === 0);

    return {
      placeId: matched ? String(matched._id) : null,
      placeName: matched ? matched.name : String(p?.placeName || `Local stop ${idx + 1}`).slice(0, 120),
      timeSlot: slot,
      time: String(p?.time || (slot === 'morning' ? '09:00 AM' : slot === 'afternoon' ? '02:00 PM' : '06:00 PM')).slice(0, 30),
      duration: String(p?.duration || matched?.visitTime || '2 hours').slice(0, 40),
      type: String(matched?.type || p?.type || 'Sightseeing').slice(0, 50),
      entryFee,
      isEstimatedFee: officialFee === null,
      isVerifiedCatalog: Boolean(matched),
      coordinates: validCoords ? { lat: coords[1], lng: coords[0] } : null,
      tip: String(p?.tip || matched?.tips?.[0] || '').slice(0, 260),
      distFromPrev: Number.isFinite(Number(p?.distFromPrev)) ? Math.max(0, Number(p.distFromPrev)) : undefined,
    };
  });

  let hotelSuggestion = null;
  if (rawDay.hotelSuggestion && typeof rawDay.hotelSuggestion === 'object') {
    const byId = rawDay.hotelSuggestion.hotelId && hotelIndex.byId.get(String(rawDay.hotelSuggestion.hotelId));
    const byName = rawDay.hotelSuggestion.name && hotelIndex.byName.get(String(rawDay.hotelSuggestion.name).trim().toLowerCase());
    const matchedHotel = byId || byName || null;
    const rawPrice = Number(rawDay.hotelSuggestion.pricePerNight);

    const hCoords = matchedHotel?.location?.coordinates;
    const validHotelCoords = Array.isArray(hCoords)
      && hCoords.length === 2
      && Number.isFinite(hCoords[0])
      && Number.isFinite(hCoords[1])
      && !(hCoords[0] === 0 && hCoords[1] === 0);

    hotelSuggestion = {
      hotelId: matchedHotel ? String(matchedHotel._id) : null,
      name: matchedHotel ? matchedHotel.name : String(rawDay.hotelSuggestion.name || 'Suggested local stay').slice(0, 120),
      area: String(matchedHotel?.city || rawDay.hotelSuggestion.area || '').slice(0, 80),
      pricePerNight: matchedHotel && Number.isFinite(matchedHotel.pricePerNight)
        ? matchedHotel.pricePerNight
        : (Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : 2500),
      category: String(matchedHotel?.category || rawDay.hotelSuggestion.category || 'mid-range').slice(0, 40),
      isVerifiedCatalog: Boolean(matchedHotel),
      coordinates: validHotelCoords ? { lat: hCoords[1], lng: hCoords[0] } : null,
    };
  }

  const meals = (Array.isArray(rawDay.meals) ? rawDay.meals : []).slice(0, 4).map((m) => ({
    type: String(m?.type || 'meal').slice(0, 30),
    suggestion: String(m?.suggestion || 'Regional Indian cuisine').slice(0, 180),
    estimatedCost: Number.isFinite(Number(m?.estimatedCost)) && Number(m.estimatedCost) >= 0 ? Number(m.estimatedCost) : 350,
    isEstimated: true,
  }));

  const transport = rawDay.transport && typeof rawDay.transport === 'object'
    ? {
        description: String(rawDay.transport.description || 'Local cab or auto').slice(0, 220),
        estimatedDuration: String(rawDay.transport.estimatedDuration || '1–2 hours').slice(0, 50),
        estimatedCost: Number.isFinite(Number(rawDay.transport.estimatedCost)) && Number(rawDay.transport.estimatedCost) >= 0
          ? Number(rawDay.transport.estimatedCost)
          : 500,
        isEstimated: true,
      }
    : { description: 'Local transit', estimatedDuration: '1–2 hours', estimatedCost: 500, isEstimated: true };

  const computedDayCost = places.reduce((acc, p) => acc + (p.entryFee || 0), 0)
    + meals.reduce((acc, m) => acc + (m.estimatedCost || 0), 0)
    + (hotelSuggestion?.pricePerNight || 0)
    + (transport.estimatedCost || 0);

  return {
    day: dayNumber,
    title: String(rawDay.title || `Day ${dayNumber}`).slice(0, 140),
    theme: String(rawDay.theme || 'Explore & Culture').slice(0, 80),
    estimatedDuration: String(rawDay.estimatedDuration || '7–9 hours').slice(0, 50),
    places,
    hotelSuggestion,
    meals,
    transport,
    estimatedDayCost: computedDayCost > 0
      ? computedDayCost
      : (Number.isFinite(Number(rawDay.estimatedDayCost)) ? Number(rawDay.estimatedDayCost) : 3500),
    notes: String(rawDay.notes || '').slice(0, 400),
  };
}

function buildCatalogIndex(places = [], hotels = []) {
  const placeIndex = {
    byId: new Map(places.map((p) => [String(p._id), p])),
    byName: new Map(places.map((p) => [String(p.name).trim().toLowerCase(), p])),
  };
  const hotelIndex = {
    byId: new Map(hotels.map((h) => [String(h._id), h])),
    byName: new Map(hotels.map((h) => [String(h.name).trim().toLowerCase(), h])),
  };
  return { placeIndex, hotelIndex };
}

function buildGroundedReferences(context) {
  return {
    state: context.state
      ? { slug: context.state.slug, name: context.state.name, region: context.state.region }
      : null,
    places: (context.places || []).map((p) => ({
      id: String(p._id),
      name: p.name,
      cityName: p.cityName,
      type: p.type,
      rating: p.rating,
      location: p.location,
    })),
    hotels: (context.hotels || []).map((h) => ({
      id: String(h._id),
      name: h.name,
      city: h.city,
      category: h.category,
      pricePerNight: h.pricePerNight,
      location: h.location,
    })),
  };
}

function validateAndGroundItinerary(rawItinerary, params, context) {
  if (!rawItinerary || !Array.isArray(rawItinerary.dayPlans) || !rawItinerary.dayPlans.length) {
    const err = new Error('Generated itinerary did not contain valid dayPlans.');
    err.status = 502;
    throw err;
  }

  const { placeIndex, hotelIndex } = buildCatalogIndex(context.places, context.hotels);
  const dayPlans = rawItinerary.dayPlans
    .slice(0, params.days || 30)
    .map((day, idx) => validateAndGroundDayPlan(day, idx, placeIndex, hotelIndex));

  const { costBreakdown, budgetAnalysis } = analyzeBudget({
    dayPlans,
    costBreakdown: rawItinerary.costBreakdown || {},
    availableBudget: params.budget || 0,
    people: params.people || 1,
    groundedHotels: context.hotels,
    groundedPlaces: context.places,
  });

  return {
    title: String(rawItinerary.title || `${params.destination} ${params.days}-Day Itinerary`).slice(0, 180),
    summary: String(rawItinerary.summary || `A ${params.days}-day ${params.tripType || 'personalized'} journey to ${params.destination}.`).slice(0, 1000),
    highlights: (Array.isArray(rawItinerary.highlights) ? rawItinerary.highlights : [])
      .map((h) => String(h).slice(0, 180))
      .slice(0, 8),
    dayPlans,
    costBreakdown,
    budgetAnalysis,
    groundedReferences: buildGroundedReferences(context),
    travelTips: (Array.isArray(rawItinerary.travelTips) ? rawItinerary.travelTips : [])
      .map((t) => String(t).slice(0, 260))
      .slice(0, 8),
    bestTimeToVisit: String(rawItinerary.bestTimeToVisit || context.state?.bestSeason || 'October to March').slice(0, 120),
    packingEssentials: (Array.isArray(rawItinerary.packingEssentials) ? rawItinerary.packingEssentials : [])
      .map((p) => String(p).slice(0, 80))
      .slice(0, 12),
    priceDisclaimer: PRICE_DISCLAIMER,
  };
}

// ── Deterministic Grounded Fallback ───────────────────────────
function buildFallbackItinerary(params, context) {
  const days = Math.min(30, Math.max(1, Number(params.days) || 3));
  const people = Math.max(1, Number(params.people) || 1);
  const places = context.places || [];
  const hotels = context.hotels || [];
  const chosenHotel = hotels.find((h) => h.category === params.accommodationPreference) || hotels[0] || null;
  const fallbackEstimate = exports.estimateBudget({
    days,
    people,
    travelMode: params.travelMode === 'flexible' ? 'train' : params.travelMode,
    budgetCategory: params.budgetCategory === 'mid-range' ? 'mid' : (params.budgetCategory || 'mid'),
  });

  const dayPlans = Array.from({ length: days }, (_, i) => {
    const dayNum = i + 1;
    const morningPlace = places[(i * 2) % Math.max(1, places.length)];
    const afternoonPlace = places[(i * 2 + 1) % Math.max(1, places.length)];
    const dayStops = [];

    if (morningPlace) {
      dayStops.push({
        placeId: String(morningPlace._id),
        placeName: morningPlace.name,
        timeSlot: 'morning',
        time: '09:00 AM',
        duration: morningPlace.visitTime || '2.5 hours',
        type: morningPlace.type || 'Sightseeing',
        entryFee: typeof morningPlace.entryFee?.adult === 'number' ? morningPlace.entryFee.adult : 0,
        isVerifiedCatalog: true,
        tip: morningPlace.tips?.[0] || 'Arrive early for quieter views.',
      });
    } else {
      dayStops.push({
        placeId: null,
        placeName: `${params.destination} Heritage & Local Walk`,
        timeSlot: 'morning',
        time: '09:30 AM',
        duration: '2.5 hours',
        type: 'Explore',
        entryFee: 0,
        isVerifiedCatalog: false,
        isEstimatedFee: true,
        tip: 'Estimated suggestion — destination not yet in verified catalog.',
      });
    }

    if (afternoonPlace && (!morningPlace || String(afternoonPlace._id) !== String(morningPlace._id))) {
      dayStops.push({
        placeId: String(afternoonPlace._id),
        placeName: afternoonPlace.name,
        timeSlot: 'afternoon',
        time: '02:00 PM',
        duration: afternoonPlace.visitTime || '2 hours',
        type: afternoonPlace.type || 'Culture',
        entryFee: typeof afternoonPlace.entryFee?.adult === 'number' ? afternoonPlace.entryFee.adult : 0,
        isVerifiedCatalog: true,
        tip: afternoonPlace.tips?.[0] || '',
      });
    } else {
      dayStops.push({
        placeId: null,
        placeName: `${params.destination} Local Market & Craft Quarter`,
        timeSlot: 'evening',
        time: '05:30 PM',
        duration: '2 hours',
        type: 'Culture',
        entryFee: 0,
        isVerifiedCatalog: false,
        isEstimatedFee: true,
        tip: 'Estimated evening walk and regional street food exploration.',
      });
    }

    return {
      day: dayNum,
      title: `Day ${dayNum}: ${dayStops[0]?.placeName || params.destination}`,
      theme: dayStops[0]?.type || 'Discovery',
      estimatedDuration: '7–8 hours',
      places: dayStops,
      hotelSuggestion: chosenHotel
        ? {
            hotelId: String(chosenHotel._id),
            name: chosenHotel.name,
            area: chosenHotel.city || params.destination,
            pricePerNight: chosenHotel.pricePerNight || 2500,
            category: chosenHotel.category || 'mid-range',
            isVerifiedCatalog: true,
          }
        : {
            hotelId: null,
            name: `Central Stay in ${params.destination}`,
            area: params.destination,
            pricePerNight: Math.round(fallbackEstimate.breakdown.accommodation / days),
            category: params.budgetCategory || 'mid-range',
            isVerifiedCatalog: false,
          },
      meals: [
        { type: 'breakfast', suggestion: `Local breakfast in ${params.destination}`, estimatedCost: 200, isEstimated: true },
        { type: 'lunch', suggestion: 'Regional thali near sightseeing hub', estimatedCost: 400, isEstimated: true },
        { type: 'dinner', suggestion: 'Local family-run dining spot', estimatedCost: 550, isEstimated: true },
      ],
      transport: {
        description: params.travelMode === 'road' ? 'Private cab / local auto' : 'Local auto / transit',
        estimatedDuration: '1–2 hours',
        estimatedCost: Math.round(fallbackEstimate.breakdown.localTransport / days),
        isEstimated: true,
      },
      notes: 'Grounded catalog plan (AI fallback mode).',
    };
  });

  const raw = {
    title: `${params.destination} ${days}-Day ${params.tripType || 'Curated'} Plan`,
    summary: `Catalog-grounded ${days}-day trip to ${params.destination}${params.origin ? ` from ${params.origin}` : ''}.`,
    highlights: places.slice(0, 4).map((p) => p.name),
    dayPlans,
    costBreakdown: fallbackEstimate.breakdown,
    travelTips: fallbackEstimate.savingTips,
    bestTimeToVisit: context.state?.bestSeason || 'October to March',
    packingEssentials: ['Comfortable walking shoes', 'Reusable water bottle', 'Light layers', 'Government ID'],
  };

  return {
    ...validateAndGroundItinerary(raw, params, context),
    isFallback: true,
  };
}

// ── Generate Full Day-by-Day Itinerary ────────────────────────
exports.generateItinerary = async (params, { strictAI = false } = {}) => {
  const context = await retrieveDestinationContext({
    destination: params.destination,
    accommodationPreference: params.accommodationPreference,
  });

  const catalogPayload = {
    state: context.state ? {
      name: context.state.name,
      slug: context.state.slug,
      bestSeason: context.state.bestSeason,
      avgBudget: context.state.avgBudget,
    } : null,
    places: context.places.map((p) => ({
      placeId: String(p._id),
      name: p.name,
      cityName: p.cityName,
      type: p.type,
      visitTime: p.visitTime,
      entryFeeAdultInr: typeof p.entryFee?.adult === 'number' ? p.entryFee.adult : null,
      tip: p.tips?.[0] || '',
    })),
    hotels: context.hotels.map((h) => ({
      hotelId: String(h._id),
      name: h.name,
      city: h.city,
      category: h.category,
      pricePerNight: h.pricePerNight,
    })),
  };

  const budgetNote = params.budget
    ? `Total budget: ₹${params.budget} for ${params.people || 1} travelers (~₹${Math.round(params.budget / ((params.days || 1) * (params.people || 1)))}/day/person)`
    : `Category: ${params.budgetCategory || 'mid-range'}`;

  const prompt = `Plan a ${params.days}-day ${params.tripType || 'balanced'} trip to ${params.destination}${params.origin ? ` starting from ${params.origin}` : ''} for ${params.people || 1} person(s).
${budgetNote}
Transport preference: ${params.travelMode || 'flexible'}
Accommodation preference: ${params.accommodationPreference || params.budgetCategory || 'mid-range'}
Interests: ${params.preferences?.join(', ') || 'all experiences'}
${params.startDate ? `Dates: ${params.startDate}${params.endDate ? ` to ${params.endDate}` : ''}` : ''}

GROUNDED_CATALOG (prefer these real records and copy exact placeId/hotelId; never invent IDs):
${JSON.stringify(catalogPayload)}

Return ONLY valid JSON:
{
  "title": "string",
  "summary": "2 sentence overview",
  "highlights": ["3-5 highlights"],
  "dayPlans": [
    {
      "day": 1,
      "title": "Day title",
      "theme": "Theme",
      "estimatedDuration": "8 hours",
      "places": [
        {
          "placeId": "exact id from GROUNDED_CATALOG or null",
          "placeName": "string",
          "timeSlot": "morning | afternoon | evening",
          "time": "09:00 AM",
          "duration": "2.5 hours",
          "type": "Heritage",
          "entryFee": 200,
          "isVerifiedCatalog": true,
          "tip": "Practical tip"
        }
      ],
      "hotelSuggestion": {
        "hotelId": "exact id from GROUNDED_CATALOG or null",
        "name": "Hotel name",
        "area": "City/Area",
        "pricePerNight": 2500,
        "category": "mid-range",
        "isVerifiedCatalog": true
      },
      "meals": [
        { "type": "breakfast", "suggestion": "string", "estimatedCost": 200 },
        { "type": "lunch", "suggestion": "string", "estimatedCost": 450 },
        { "type": "dinner", "suggestion": "string", "estimatedCost": 650 }
      ],
      "transport": { "description": "string", "estimatedDuration": "1.5 hours", "estimatedCost": 450 },
      "notes": "Practical note"
    }
  ],
  "costBreakdown": { "accommodation": 0, "transportation": 0, "food": 0, "activities": 0, "miscellaneous": 0, "total": 0 },
  "travelTips": ["3-5 destination tips"],
  "bestTimeToVisit": "string",
  "packingEssentials": ["item1", "item2"]
}`;

  const maxTokens = Math.min(4000, 900 + (Number(params.days) || 3) * 450);

  try {
    const { parsed, completion, retried } = await callOpenAIWithRetry({
      model: MODEL_NAME,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      temperature: 0.6,
      max_tokens: maxTokens,
      response_format: { type: 'json_object' },
    });

    const itinerary = validateAndGroundItinerary(parsed, params, context);
    const usage = recordUsage(completion?.usage, { retried });
    return { itinerary, usage, isFallback: false };
  } catch (err) {
    if (strictAI) {
      recordUsage({}, { retried: Boolean(err.retried), failed: true });
      throw err;
    }
    if (err.status === 503 || err.code === 'AI_TIMEOUT' || err instanceof SyntaxError || err.status === 502) {
      const fallback = buildFallbackItinerary(params, context);
      const usage = recordUsage({}, { retried: Boolean(err.retried), fallback: true });
      return { itinerary: fallback, usage, isFallback: true };
    }
    recordUsage({}, { retried: Boolean(err.retried), failed: true });
    throw err;
  }
};

// ── Regenerate Single Day ─────────────────────────────────────
exports.regenerateDay = async ({ trip, dayNumber, instructions = '', budgetCategory = 'mid', preferences = [] }, { strictAI = false } = {}) => {
  const destination = trip?.states?.[0] || 'India';
  const context = await retrieveDestinationContext({ destination });

  const otherDayPlaces = (trip?.dayPlans || [])
    .filter((d) => Number(d.day) !== Number(dayNumber))
    .flatMap((d) => (d.places || []).map((p) => p.placeName))
    .filter(Boolean);

  const catalogPayload = {
    places: context.places.map((p) => ({
      placeId: String(p._id),
      name: p.name,
      cityName: p.cityName,
      type: p.type,
      visitTime: p.visitTime,
      entryFeeAdultInr: typeof p.entryFee?.adult === 'number' ? p.entryFee.adult : null,
      tip: p.tips?.[0] || '',
    })),
    hotels: context.hotels.map((h) => ({
      hotelId: String(h._id),
      name: h.name,
      city: h.city,
      category: h.category,
      pricePerNight: h.pricePerNight,
    })),
  };

  const prompt = `Regenerate Day ${dayNumber} for a trip to ${destination}.
Budget style: ${budgetCategory}
Preferences: ${preferences.join(', ') || 'balanced'}
Avoid repeating places from other days: ${otherDayPlaces.join(', ') || 'none'}
User instructions: ${instructions || 'Give fresh morning, afternoon, and evening activities.'}

GROUNDED_CATALOG:
${JSON.stringify(catalogPayload)}

Return ONLY valid JSON for a single day object:
{
  "day": ${dayNumber},
  "title": "Day title",
  "theme": "Theme",
  "estimatedDuration": "8 hours",
  "places": [
    { "placeId": "id or null", "placeName": "string", "timeSlot": "morning | afternoon | evening", "time": "09:00 AM", "duration": "2 hours", "type": "Heritage", "entryFee": 100, "tip": "string" }
  ],
  "hotelSuggestion": { "hotelId": "id or null", "name": "string", "area": "string", "pricePerNight": 2500, "category": "mid-range" },
  "meals": [
    { "type": "breakfast", "suggestion": "string", "estimatedCost": 200 },
    { "type": "lunch", "suggestion": "string", "estimatedCost": 450 },
    { "type": "dinner", "suggestion": "string", "estimatedCost": 600 }
  ],
  "transport": { "description": "string", "estimatedDuration": "1.5 hours", "estimatedCost": 450 },
  "notes": "string"
}`;

  const { placeIndex, hotelIndex } = buildCatalogIndex(context.places, context.hotels);

  try {
    const { parsed, completion, retried } = await callOpenAIWithRetry({
      model: MODEL_NAME,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 1200,
      response_format: { type: 'json_object' },
    });
    const dayPlan = validateAndGroundDayPlan(parsed, Number(dayNumber) - 1, placeIndex, hotelIndex);
    const usage = recordUsage(completion?.usage, { retried });
    return { dayPlan, usage, isFallback: false };
  } catch (err) {
    if (strictAI) {
      recordUsage({}, { retried: Boolean(err.retried), failed: true });
      throw err;
    }
    const fallback = buildFallbackItinerary({ destination, days: Math.max(Number(dayNumber), 1), budgetCategory }, context);
    const dayPlan = fallback.dayPlans[Number(dayNumber) - 1] || fallback.dayPlans[0];
    dayPlan.day = Number(dayNumber);
    const usage = recordUsage({}, { retried: Boolean(err.retried), fallback: true });
    return { dayPlan, usage, isFallback: true };
  }
};

// ── Context-Aware Chat Assistant ──────────────────────────────
exports.chatMessage = async (messages, context = {}, { strictAI = false } = {}) => {
  const latestUserMsg = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  const dbContext = await retrieveDestinationContext({
    destination: context.destination || context.state || '',
    queryText: latestUserMsg,
  });

  const itinerarySummary = context.itinerary
    ? {
        title: context.itinerary.title,
        days: context.itinerary.days,
        budget: context.itinerary.budget,
        budgetAnalysis: context.itinerary.budgetAnalysis,
        dayPlans: (context.itinerary.dayPlans || []).slice(0, 7).map((d) => ({
          day: d.day,
          title: d.title,
          places: (d.places || []).map((p) => `${p.timeSlot || p.time}: ${p.placeName}`),
          hotel: d.hotelSuggestion?.name,
        })),
      }
    : null;

  const system = `${SYSTEM_PROMPT}
USER_CONTEXT:
- Active Destination/State: ${dbContext.state?.name || context.destination || context.state || 'India'}
- Travel Dates: ${context.startDate || 'Flexible'}${context.endDate ? ` to ${context.endDate}` : ''}
- Budget: ${context.budget ? `₹${context.budget}` : dbContext.intent.extractedBudget ? `₹${dbContext.intent.extractedBudget}` : 'mid-range'}
- Preferences: ${Array.isArray(context.preferences) && context.preferences.length ? context.preferences.join(', ') : 'general'}
- Existing Itinerary: ${itinerarySummary ? JSON.stringify(itinerarySummary) : 'None selected'}

GROUNDED_CATALOG:
- Places: ${JSON.stringify(dbContext.places.slice(0, 10).map((p) => ({ name: p.name, city: p.cityName, type: p.type, entryFee: p.entryFee })))}
- Hotels: ${JSON.stringify(dbContext.hotels.slice(0, 5).map((h) => ({ name: h.name, city: h.city, category: h.category, pricePerNight: h.pricePerNight })))}

Respond concisely (under 180 words), mention real INR estimates (clearly noting they are estimates), reference grounded catalog places/hotels when applicable, and suggest 2-3 concrete next actions.`;

  const groundedReferences = buildGroundedReferences(dbContext);

  try {
    const { content, completion, retried } = await callOpenAIWithRetry({
      model: MODEL_NAME,
      messages: [{ role: 'system', content: system }, ...messages.slice(-12)],
      temperature: 0.7,
      max_tokens: 450,
    });
    const usage = recordUsage(completion?.usage, { retried });
    return { reply: content, groundedReferences, usage, isFallback: false };
  } catch (err) {
    if (strictAI) {
      recordUsage({}, { retried: Boolean(err.retried), failed: true });
      throw err;
    }
    if (err.status === 503 || err.code === 'AI_TIMEOUT') {
      const placeNames = dbContext.places.slice(0, 3).map((p) => `${p.name} (${p.cityName || p.stateSlug})`).join(', ');
      const hotelNames = dbContext.hotels.slice(0, 2).map((h) => `${h.name} (~₹${h.pricePerNight}/night)`).join(', ');
      const fallbackReply = placeNames
        ? `Based on our verified catalog${dbContext.state ? ` for ${dbContext.state.name}` : ''}, top places include ${placeNames}.${hotelNames ? ` Nearby catalog stays include ${hotelNames} (estimated rates).` : ''} Note: Live AI reasoning is currently unavailable, so this response uses retrieved catalog data only.`
        : 'Live AI reasoning is currently unavailable (API key not configured or timed out). Try specifying an Indian state like Rajasthan, Kerala, Goa, or Ladakh to browse verified catalog suggestions.';
      const usage = recordUsage({}, { retried: Boolean(err.retried), fallback: true });
      return { reply: fallbackReply, groundedReferences, usage, isFallback: true };
    }
    recordUsage({}, { retried: Boolean(err.retried), failed: true });
    throw err;
  }
};

// ── Smart budget estimation (rule-based, no AI token needed) ──
exports.estimateBudget = (params) => {
  const { days = 1, people = 1, travelMode = 'train', budgetCategory = 'mid' } = params;

  const BASE = {
    budget: { hotel: 700, food: 350, localTransport: 200, activities: 100 },
    mid: { hotel: 2200, food: 750, localTransport: 450, activities: 280 },
    luxury: { hotel: 7500, food: 1800, localTransport: 1200, activities: 700 },
  };

  const TRAVEL_COST = { road: 400, train: 1100, flight: 3800 };

  const b = BASE[budgetCategory] || BASE.mid;
  const rooms = Math.ceil(people / 2);
  const intercity = (TRAVEL_COST[travelMode] || 1100) * people * 2;

  const accommodation = b.hotel * days * rooms;
  const food = b.food * days * people;
  const local = b.localTransport * days * people;
  const activities = b.activities * days * people;
  const transportation = local + intercity;
  const miscellaneous = Math.round((accommodation + food + local + activities) * 0.1);
  const total = accommodation + food + transportation + activities + miscellaneous;

  return {
    breakdown: {
      accommodation,
      transportation,
      food,
      activities,
      miscellaneous,
      localTransport: local,
      intercityTravel: intercity,
    },
    total,
    perPerson: Math.round(total / people),
    perDay: Math.round((total - intercity) / days),
    disclaimer: PRICE_DISCLAIMER,
    savingTips: [
      `Book ${travelMode === 'train' ? 'train tickets' : 'flights'} 30-45 days in advance`,
      budgetCategory === 'budget' ? 'Use state buses (RSRTC/KSRTC) for intercity travel — 60% cheaper than private cabs' : 'Pre-book cabs via apps (Ola Outstation/Savaari) for best AC cab rates',
      'Eat at local dhabas and thali restaurants — better food, half the price of tourist restaurants',
      `Carry ₹${Math.round(miscellaneous * 0.6)} cash for small temples, local markets, and tips`,
    ],
  };
};
