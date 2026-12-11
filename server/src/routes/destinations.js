const destinationsRouter = require('express').Router();
const mongoose = require('mongoose');
const { Place, State } = require('../models');
const { escapeRegex, pagination } = require('../utils/query');
const {
  getProviderConfigurationStatus,
  googlePlacesProvider,
  openTripMapProvider,
} = require('../services/providers');
const { resolveDestinationMedia } = require('../services/imageResolutionService');
const { isValidCoordinatePair } = require('../services/geoService');

destinationsRouter.get('/providers/status', (req, res) => {
  res.json({
    success: true,
    providers: getProviderConfigurationStatus(),
  });
});

// Secure Google Places Photo proxy: keeps GOOGLE_PLACES_API_KEY server-side and respects photo caching policy
destinationsRouter.get('/media/google-photo', async (req, res) => {
  try {
    const name = typeof req.query.name === 'string' ? req.query.name.trim() : '';
    const maxWidthPx = Number(req.query.maxWidthPx) || 1200;
    const photoUri = await googlePlacesProvider.getPhotoMediaUri(name, { maxWidthPx });
    if (!photoUri) {
      return res.status(404).json({ success: false, message: 'Photo URI unavailable.' });
    }
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.redirect(302, photoUri);
  } catch (err) {
    const status = err.status || 502;
    return res.status(status).json({ success: false, message: err.message || 'Unable to load provider photograph.' });
  }
});

destinationsRouter.get('/search', async (req, res) => {
  try {
    const {
      q: searchQuery,
      search,
      state,
      city,
      category,
      lat,
      lng,
      radius = 30,
      sort = 'featured',
      page,
      limit,
      live = 'true',
    } = req.query;

    const paging = pagination(page, limit, 12);
    const rawText = typeof searchQuery === 'string' ? searchQuery : typeof search === 'string' ? search : '';
    const textSearch = rawText.trim();

    const dbFilter = {};
    if (state) dbFilter.stateSlug = String(state).trim();
    if (city) dbFilter.cityName = { $regex: escapeRegex(city), $options: 'i' };
    if (category) dbFilter.type = String(category).trim();
    if (textSearch) {
      const regex = escapeRegex(textSearch);
      dbFilter.$or = [
        { name: { $regex: regex, $options: 'i' } },
        { cityName: { $regex: regex, $options: 'i' } },
        { stateSlug: { $regex: regex, $options: 'i' } },
        { type: { $regex: regex, $options: 'i' } },
        { description: { $regex: regex, $options: 'i' } },
      ];
    }

    if (lat !== undefined || lng !== undefined) {
      const dist = Number(radius);
      if (!isValidCoordinatePair(lat, lng) || !Number.isFinite(dist) || dist < 1 || dist > 500) {
        return res.status(400).json({ success: false, message: 'Invalid location filter.' });
      }
      dbFilter.location = { $geoWithin: { $centerSphere: [[Number(lng), Number(lat)], dist / 6378.1] } };
    }

    const sortSpec = sort === 'rating'
      ? { rating: -1, featured: -1 }
      : sort === 'name'
        ? { name: 1 }
        : { featured: -1, rating: -1 };

    const [dbPlaces, dbTotal, stateDoc] = await Promise.all([
      Place.find(dbFilter).sort(sortSpec).skip(paging.skip).limit(paging.limit).lean(),
      Place.countDocuments(dbFilter),
      state ? State.findOne({ slug: String(state).trim() }).lean() : null,
    ]);

    const seenKeys = new Set(
      dbPlaces.map((p) => p.providerIds?.googlePlaceId || p.providerIds?.openTripMapXid || String(p.name).toLowerCase()),
    );

    const liveDestinations = [];
    const providerWarnings = [];

    if (live !== 'false' && paging.page === 1 && (textSearch || stateDoc || isValidCoordinatePair(lat, lng))) {
      const liveQuery = [textSearch, city, stateDoc?.name || state, 'India'].filter(Boolean).join(' ');

      if (googlePlacesProvider.isConfigured()) {
        try {
          const gpRes = isValidCoordinatePair(lat, lng) && !textSearch
            ? await googlePlacesProvider.nearbySearch({
                lat: Number(lat),
                lng: Number(lng),
                radiusMeters: Number(radius) * 1000,
                maxResultCount: 8,
              })
            : await googlePlacesProvider.textSearch(liveQuery, {
                lat: isValidCoordinatePair(lat, lng) ? Number(lat) : stateDoc?.coordinates?.lat,
                lng: isValidCoordinatePair(lat, lng) ? Number(lng) : stateDoc?.coordinates?.lng,
                maxResultCount: 8,
              });

          for (const item of gpRes.places || []) {
            const key = item.providerId || String(item.name).toLowerCase();
            if (seenKeys.has(key) || seenKeys.has(String(item.name).toLowerCase())) continue;
            seenKeys.add(key);
            seenKeys.add(String(item.name).toLowerCase());
            liveDestinations.push({
              ...item,
              stateSlug: stateDoc?.slug || state || '',
              cityName: city || stateDoc?.capital || '',
              type: category || item.types?.[0]?.replace(/_/g, ' ') || 'Attraction',
              providerSource: 'google_places',
              providerIds: { googlePlaceId: item.providerId },
            });
          }
        } catch (err) {
          providerWarnings.push(err.message);
        }
      }

      if (openTripMapProvider.isConfigured() && !liveDestinations.length) {
        try {
          const otmRes = await openTripMapProvider.searchAttractions({
            query: textSearch || stateDoc?.capital || stateDoc?.name,
            lat: isValidCoordinatePair(lat, lng) ? Number(lat) : stateDoc?.coordinates?.lat,
            lng: isValidCoordinatePair(lat, lng) ? Number(lng) : stateDoc?.coordinates?.lng,
            radiusMeters: Number(radius) * 1000,
            limit: 6,
          });
          for (const item of otmRes.places || []) {
            const key = item.providerId || String(item.name).toLowerCase();
            if (seenKeys.has(key) || seenKeys.has(String(item.name).toLowerCase())) continue;
            seenKeys.add(key);
            seenKeys.add(String(item.name).toLowerCase());
            liveDestinations.push({
              ...item,
              stateSlug: stateDoc?.slug || state || '',
              type: category || 'Attraction',
              providerSource: 'opentripmap',
              providerIds: { openTripMapXid: item.providerId },
            });
          }
        } catch (err) {
          providerWarnings.push(err.message);
        }
      }
    }

    res.json({
      success: true,
      destinations: [...dbPlaces, ...liveDestinations],
      catalogCount: dbTotal,
      liveCount: liveDestinations.length,
      total: dbTotal + liveDestinations.length,
      page: paging.page,
      pages: Math.ceil(dbTotal / paging.limit) || (liveDestinations.length ? 1 : 0),
      providers: getProviderConfigurationStatus(),
      ...(providerWarnings.length ? { warnings: providerWarnings } : {}),
    });
  } catch (err) {
    console.error('Destination search failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to search destinations.' });
  }
});

destinationsRouter.get('/:id/photos', async (req, res) => {
  try {
    const rawId = String(req.params.id || '').trim();
    if (!rawId) {
      return res.status(400).json({ success: false, message: 'Destination ID is required.' });
    }

    let placeDoc = null;
    if (mongoose.isValidObjectId(rawId)) {
      placeDoc = await Place.findById(rawId).lean();
    } else {
      placeDoc = await Place.findOne({
        $or: [
          { 'providerIds.googlePlaceId': rawId },
          { 'providerIds.openTripMapXid': rawId },
        ],
      }).lean();
    }

    if (!placeDoc) {
      // Allow resolving photos directly by Google Place ID or OpenTripMap XID if configured
      if (rawId.startsWith('ChI') && googlePlacesProvider.isConfigured()) {
        const gp = await googlePlacesProvider.getPlaceDetails(rawId, 'destination');
        if (gp.place) {
          return res.json({
            success: true,
            entityType: 'destination',
            entityId: rawId,
            media: gp.place.media,
            primaryMedia: gp.place.media?.[0] || null,
            attribution: gp.place.imageAttributions || [],
            verified: Boolean(gp.place.media?.length),
            dataStatus: gp.place.media?.length ? 'live_provider' : 'unavailable',
          });
        }
      }
      if (openTripMapProvider.isConfigured() && /^[A-Z]\d+/.test(rawId)) {
        const otm = await openTripMapProvider.getPlaceDetails(rawId);
        if (otm.place) {
          return res.json({
            success: true,
            entityType: 'destination',
            entityId: rawId,
            media: otm.place.media,
            primaryMedia: otm.place.media?.[0] || null,
            attribution: otm.place.imageAttributions || [],
            verified: Boolean(otm.place.media?.length),
            dataStatus: otm.place.media?.length ? 'live_provider' : 'unavailable',
          });
        }
      }
      return res.status(404).json({ success: false, message: 'Destination not found' });
    }

    const resolved = await resolveDestinationMedia(placeDoc, { allowLiveLookup: req.query.live !== 'false' });
    return res.json({
      success: true,
      ...resolved,
    });
  } catch (err) {
    console.error('Destination photo resolution failed:', err.message);
    return res.status(err.status || 500).json({ success: false, message: 'Unable to resolve destination photos.' });
  }
});

module.exports = destinationsRouter;
