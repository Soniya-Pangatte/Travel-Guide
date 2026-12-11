// ═══════════════════════════════════════════════════
// server/src/routes/places.js
// ═══════════════════════════════════════════════════
const placesRouter = require('express').Router();
const { Place, State } = require('../models');
const { escapeRegex, pagination } = require('../utils/query');
const { validateObjectId } = require('../utils/validation');
const { findNearbyPlaces, isValidCoordinatePair } = require('../services/geoService');
const { getJson, setJson } = require('../services/cacheService');
const { resolveDestinationMedia } = require('../services/imageResolutionService');

placesRouter.get('/facets', async (req, res) => {
  try {
    const cached = await getJson('places:facets');
    if (cached) return res.json(cached);

    const types = (await Place.distinct('type')).filter(Boolean).sort();
    const payload = { success: true, types };
    await setJson('places:facets', payload, 600);
    res.json(payload);
  } catch (err) {
    console.error('Place facets failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load place filters.' });
  }
});

placesRouter.get('/nearby', async (req, res) => {
  try {
    const { lat, lng, radius = 30, type, excludeId, limit = 20 } = req.query;
    const distance = Number(radius);
    if (!isValidCoordinatePair(lat, lng) || !Number.isFinite(distance) || distance < 1 || distance > 500) {
      return res.status(400).json({ success: false, message: 'Valid lat, lng, and radius (1–500 km) are required.' });
    }

    const query = {};
    if (type) query.type = String(type).trim();

    const places = await findNearbyPlaces({
      lat,
      lng,
      radiusKm: distance,
      query,
      limit,
      excludeId,
    });

    res.json({
      success: true,
      places,
      total: places.length,
      center: { lat: Number(lat), lng: Number(lng) },
      radiusKm: distance,
    });
  } catch (err) {
    console.error('Nearby places failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load nearby places.' });
  }
});

placesRouter.get('/', async (req, res) => {
  try {
    const {
      state,
      region,
      city,
      type,
      featured,
      sort = 'featured',
      q: searchQuery,
      search,
      lat,
      lng,
      radius = 30,
      page,
      limit,
    } = req.query;
    const paging = pagination(page, limit, 20);
    const q = {};
    const cleanRegion = typeof region === 'string' ? region.trim().toLowerCase() : '';
    let regionSlugs = null;
    if (cleanRegion) {
      regionSlugs = await State.find({ region: cleanRegion }).distinct('slug');
    }

    if (state) {
      if (regionSlugs && !regionSlugs.includes(state)) {
        return res.json({ success: true, places: [], total: 0, page: paging.page, pages: 0 });
      }
      q.stateSlug = state;
    } else if (regionSlugs) {
      q.stateSlug = { $in: regionSlugs };
    }

    if (city) q.cityName = { $regex: escapeRegex(city), $options: 'i' };
    if (type) q.type = type;
    if (featured === 'true') q.featured = true;

    const rawSearch = typeof searchQuery === 'string' ? searchQuery : typeof search === 'string' ? search : '';
    const textSearch = rawSearch.trim();
    if (textSearch) {
      const regex = escapeRegex(textSearch);
      q.$or = [
        { name: { $regex: regex, $options: 'i' } },
        { cityName: { $regex: regex, $options: 'i' } },
        { type: { $regex: regex, $options: 'i' } },
        { stateSlug: { $regex: regex, $options: 'i' } },
        { description: { $regex: regex, $options: 'i' } },
        { tips: { $regex: regex, $options: 'i' } },
      ];
    }

    if (lat !== undefined || lng !== undefined) {
      const distance = Number(radius);
      if (!isValidCoordinatePair(lat, lng) || !Number.isFinite(distance) || distance < 1 || distance > 500) {
        return res.status(400).json({ success: false, message: 'Invalid location filter.' });
      }
      q.location = { $geoWithin: { $centerSphere: [[Number(lng), Number(lat)], distance / 6378.1] } };
    }

    const sortSpec = sort === 'rating'
      ? { rating: -1, featured: -1 }
      : sort === 'name'
        ? { name: 1 }
        : { featured: -1, rating: -1 };

    const usePublicCache = lat === undefined && lng === undefined;
    const cacheKey = `places:list:${state || ''}:${cleanRegion}:${city || ''}:${type || ''}:${featured || ''}:${sort}:${textSearch.toLowerCase()}:${paging.page}:${paging.limit}`;
    if (usePublicCache) {
      const cached = await getJson(cacheKey);
      if (cached) return res.json(cached);
    }

    const [rawPlaces, total] = await Promise.all([
      Place.find(q).sort(sortSpec).skip(paging.skip).limit(paging.limit).lean(),
      Place.countDocuments(q),
    ]);

    const places = await Promise.all(
      rawPlaces.map(async (place) => {
        const mediaInfo = await resolveDestinationMedia(place, { allowLiveLookup: false });
        return {
          ...place,
          media: mediaInfo.media,
          primaryImage: mediaInfo.primaryMedia?.imageUrl || null,
          imageAttributions: mediaInfo.attribution || place.imageAttributions || [],
          dataStatus: mediaInfo.dataStatus || place.dataStatus || 'static_editorial',
        };
      }),
    );

    const payload = { success: true, places, total, page: paging.page, pages: Math.ceil(total / paging.limit) };
    if (usePublicCache) {
      await setJson(cacheKey, payload, 300);
    }
    res.json(payload);
  } catch (err) {
    console.error('Place listing failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load places.' });
  }
});

placesRouter.get('/:id/photos', validateObjectId('id', 'Place not found'), async (req, res) => {
  try {
    const place = await Place.findById(req.params.id).lean();
    if (!place) return res.status(404).json({ success: false, message: 'Place not found' });
    const mediaInfo = await resolveDestinationMedia(place, { allowLiveLookup: req.query.live !== 'false' });
    res.json({ success: true, ...mediaInfo });
  } catch (err) {
    console.error('Place photo resolution failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load destination photos.' });
  }
});

placesRouter.get('/:id', validateObjectId('id', 'Place not found'), async (req, res) => {
  try {
    const place = await Place.findById(req.params.id).populate('nearbyPlaces', 'name type rating location cityName stateSlug images media').lean();
    if (!place) return res.status(404).json({ success: false, message: 'Place not found' });

    const mediaInfo = await resolveDestinationMedia(place, { allowLiveLookup: req.query.live !== 'false' });
    const enriched = {
      ...place,
      media: mediaInfo.media,
      images: mediaInfo.media?.length ? mediaInfo.media.map((m) => m.imageUrl).filter(Boolean) : (place.images || []),
      imageAttributions: mediaInfo.attribution?.length ? mediaInfo.attribution : (place.imageAttributions || []),
      dataStatus: mediaInfo.dataStatus || place.dataStatus || 'static_editorial',
      openingHours: place.openingHours || mediaInfo.providerPlace?.openingHours || null,
      address: place.address || mediaInfo.providerPlace?.address || '',
      mapsUrl: place.mapsUrl || mediaInfo.providerPlace?.mapsUrl || (
        Array.isArray(place.location?.coordinates) && place.location.coordinates.length === 2
          ? `https://www.google.com/maps/search/?api=1&query=${place.location.coordinates[1]},${place.location.coordinates[0]}`
          : ''
      ),
    };
    res.json({ success: true, place: enriched });
  } catch (err) {
    console.error('Place detail failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load this place.' });
  }
});

module.exports = placesRouter;
