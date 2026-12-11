// ═══════════════════════════════════════════════════
// server/src/routes/states.js
// ═══════════════════════════════════════════════════
const statesRouter = require('express').Router();
const { State, Place } = require('../models');
const { escapeRegex } = require('../utils/query');
const { getJson, setJson } = require('../services/cacheService');
const { resolveStateMedia } = require('../services/imageResolutionService');
const { syncStateEditorialPhoto } = require('../services/syncService');
const { unsplashProvider } = require('../services/providers');

statesRouter.get('/', async (req, res) => {
  try {
    const { region, featured, search } = req.query;
    const cacheKey = `states:list:${region || ''}:${featured || ''}:${String(search || '').trim().toLowerCase()}`;
    const cached = await getJson(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const q = {};
    if (region) q.region = String(region).trim().toLowerCase();
    if (featured === 'true') q.featured = true;
    else if (featured === 'false') q.featured = false;
    if (typeof search === 'string' && search.trim()) {
      const regex = escapeRegex(search.trim());
      q.$or = [
        { name: { $regex: regex, $options: 'i' } },
        { tagline: { $regex: regex, $options: 'i' } },
        { capital: { $regex: regex, $options: 'i' } },
        { topTags: { $regex: regex, $options: 'i' } },
      ];
    }
    const rawStates = await State.find(q).sort({ featured: -1, rating: -1 }).lean();
    const states = await Promise.all(
      rawStates.map(async (state) => {
        const mediaInfo = await resolveStateMedia(state, { allowLiveLookup: false });
        return {
          ...state,
          coverImage: mediaInfo.primaryMedia?.imageUrl || state.coverImage || null,
          media: mediaInfo.media,
          imageAttribution: mediaInfo.attribution?.[0] || state.imageAttribution || null,
          dataStatus: mediaInfo.dataStatus || state.dataStatus || 'static_editorial',
        };
      }),
    );
    const payload = { success: true, count: states.length, states };
    await setJson(cacheKey, payload, 600);
    res.json(payload);
  } catch (err) {
    console.error('State listing failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load states.' });
  }
});

statesRouter.get('/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim();
    const cacheKey = `states:detail:${slug}`;
    const cached = await getJson(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const [state, places] = await Promise.all([
      State.findOne({ slug }).lean(),
      Place.find({ stateSlug: slug }).sort({ featured: -1, rating: -1 }).lean(),
    ]);
    if (!state) return res.status(404).json({ success: false, message: 'State not found' });

    let mediaInfo = await resolveStateMedia(state, { allowLiveLookup: false });
    if (!mediaInfo.primaryMedia && unsplashProvider.isConfigured()) {
      await syncStateEditorialPhoto(state).catch(() => {});
      const refreshedState = await State.findOne({ slug }).lean();
      if (refreshedState) {
        mediaInfo = await resolveStateMedia(refreshedState, { allowLiveLookup: true });
      }
    } else if (unsplashProvider.isConfigured() && state.providerSource !== 'unsplash') {
      mediaInfo = await resolveStateMedia(state, { allowLiveLookup: true });
    }

    const enrichedState = {
      ...state,
      coverImage: mediaInfo.primaryMedia?.imageUrl || state.coverImage || null,
      media: mediaInfo.media,
      imageAttribution: mediaInfo.attribution?.[0] || state.imageAttribution || null,
      dataStatus: mediaInfo.dataStatus || state.dataStatus || 'static_editorial',
    };

    const payload = { success: true, state: enrichedState, places };
    await setJson(cacheKey, payload, 600);
    res.json(payload);
  } catch (err) {
    console.error('State detail failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load this state.' });
  }
});

module.exports = statesRouter;
