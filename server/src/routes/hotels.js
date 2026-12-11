// ═══════════════════════════════════════════════════
// server/src/routes/hotels.js
// ═══════════════════════════════════════════════════
const hotelsRouter = require('express').Router();
const { Hotel } = require('../models');
const { escapeRegex, pagination } = require('../utils/query');
const { validateObjectId } = require('../utils/validation');
const { findNearbyHotels, isValidCoordinatePair } = require('../services/geoService');
const { getJson, setJson } = require('../services/cacheService');
const { resolveHotelMedia } = require('../services/imageResolutionService');
const { amadeusProvider } = require('../services/providers');

hotelsRouter.get('/facets', async (req, res) => {
  try {
    const cached = await getJson('hotels:facets');
    if (cached) return res.json(cached);

    const [categories, amenities] = await Promise.all([
      Hotel.distinct('category'),
      Hotel.distinct('amenities'),
    ]);
    const payload = {
      success: true,
      categories: categories.filter(Boolean).sort(),
      amenities: amenities.filter(Boolean).sort(),
    };
    await setJson('hotels:facets', payload, 600);
    res.json(payload);
  } catch (err) {
    console.error('Hotel facets failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load hotel filters.' });
  }
});

hotelsRouter.get('/nearby', async (req, res) => {
  try {
    const { lat, lng, radius = 30, category, excludeId, limit = 20 } = req.query;
    const distance = Number(radius);
    if (!isValidCoordinatePair(lat, lng) || !Number.isFinite(distance) || distance < 1 || distance > 500) {
      return res.status(400).json({ success: false, message: 'Valid lat, lng, and radius (1–500 km) are required.' });
    }

    const query = {};
    if (category) query.category = String(category).trim();

    const hotels = await findNearbyHotels({
      lat,
      lng,
      radiusKm: distance,
      query,
      limit,
      excludeId,
    });

    res.json({
      success: true,
      hotels,
      total: hotels.length,
      center: { lat: Number(lat), lng: Number(lng) },
      radiusKm: distance,
    });
  } catch (err) {
    console.error('Nearby hotels failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load nearby hotels.' });
  }
});

hotelsRouter.get('/', async (req, res) => {
  try {
    const { state, city, search, q: searchQuery, category, minPrice, maxPrice, amenities, sort = 'featured', page, limit } = req.query;
    const paging = pagination(page, limit, 12);
    const q = {};
    if (state) q.stateSlug = state;
    if (city) q.city = { $regex: escapeRegex(city), $options: 'i' };
    const rawSearch = typeof searchQuery === 'string' ? searchQuery : typeof search === 'string' ? search : '';
    const textSearch = rawSearch.trim();
    if (textSearch) {
      const regex = escapeRegex(textSearch);
      q.$or = [
        { name: { $regex: regex, $options: 'i' } },
        { city: { $regex: regex, $options: 'i' } },
        { stateSlug: { $regex: regex, $options: 'i' } },
        { category: { $regex: regex, $options: 'i' } },
        { description: { $regex: regex, $options: 'i' } },
      ];
    }
    if (category) q.category = category;
    if (minPrice || maxPrice) {
      q.pricePerNight = {};
      if (minPrice) {
        const value = Number(minPrice);
        if (!Number.isFinite(value) || value < 0) return res.status(400).json({ success: false, message: 'Invalid minimum price.' });
        q.pricePerNight.$gte = value;
      }
      if (maxPrice) {
        const value = Number(maxPrice);
        if (!Number.isFinite(value) || value < 0) return res.status(400).json({ success: false, message: 'Invalid maximum price.' });
        q.pricePerNight.$lte = value;
      }
    }
    if (amenities) {
      const amenityList = String(amenities)
        .slice(0, 1000)
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 20);
      if (amenityList.length) {
        q.amenities = { $all: amenityList };
      }
    }

    const sortSpec = sort === 'price_asc'
      ? { pricePerNight: 1, rating: -1 }
      : sort === 'price_desc'
        ? { pricePerNight: -1, rating: -1 }
        : sort === 'rating'
          ? { rating: -1, isFeatured: -1 }
          : { isSponsored: -1, isFeatured: -1, rating: -1 };

    const cacheKey = `hotels:list:${state || ''}:${city || ''}:${textSearch.toLowerCase()}:${category || ''}:${minPrice || ''}:${maxPrice || ''}:${amenities || ''}:${sort}:${paging.page}:${paging.limit}`;
    const cached = await getJson(cacheKey);
    if (cached) return res.json(cached);

    const [rawHotels, total] = await Promise.all([
      Hotel.find(q).sort(sortSpec).skip(paging.skip).limit(paging.limit).lean(),
      Hotel.countDocuments(q),
    ]);
    const hotels = await Promise.all(
      rawHotels.map(async (hotel) => {
        const mediaInfo = await resolveHotelMedia(hotel, { allowLiveLookup: false });
        return {
          ...hotel,
          media: mediaInfo.media,
          primaryImage: mediaInfo.primaryMedia?.imageUrl || null,
          imageAttributions: mediaInfo.attribution || hotel.imageAttributions || [],
          dataStatus: mediaInfo.dataStatus || hotel.dataStatus || 'static_editorial',
          availabilityStatus: hotel.availabilityStatus || 'unavailable',
          pricingSource: hotel.pricingSource || 'static_editorial',
        };
      }),
    );
    const payload = { success: true, hotels, total, page: paging.page, pages: Math.ceil(total / paging.limit) };
    await setJson(cacheKey, payload, 300);
    res.json(payload);
  } catch (err) {
    console.error('Hotel listing failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load hotels.' });
  }
});

hotelsRouter.get('/:id/photos', validateObjectId('id', 'Hotel not found'), async (req, res) => {
  try {
    const hotel = await Hotel.findById(req.params.id).lean();
    if (!hotel) return res.status(404).json({ success: false, message: 'Hotel not found' });
    const mediaInfo = await resolveHotelMedia(hotel, { allowLiveLookup: req.query.live !== 'false' });
    res.json({ success: true, ...mediaInfo });
  } catch (err) {
    console.error('Hotel photo resolution failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load property photos.' });
  }
});

hotelsRouter.get('/:id/availability', validateObjectId('id', 'Hotel not found'), async (req, res) => {
  try {
    const hotel = await Hotel.findById(req.params.id).lean();
    if (!hotel) return res.status(404).json({ success: false, message: 'Hotel not found' });

    const result = await amadeusProvider.getHotelOffers({
      hotelIds: hotel.providerIds?.amadeusHotelId ? [hotel.providerIds.amadeusHotelId] : [],
      checkInDate: req.query.checkInDate,
      checkOutDate: req.query.checkOutDate,
      adults: req.query.adults,
    });
    res.json({ success: true, hotelId: hotel._id, ...result });
  } catch (err) {
    console.error('Hotel availability lookup failed:', err.message);
    res.status(err.status || 502).json({ success: false, message: err.message || 'Unable to check live availability.' });
  }
});

hotelsRouter.get('/:id', validateObjectId('id', 'Hotel not found'), async (req, res) => {
  try {
    const hotel = await Hotel.findById(req.params.id).lean();
    if (!hotel) return res.status(404).json({ success: false, message: 'Hotel not found' });

    const mediaInfo = await resolveHotelMedia(hotel, { allowLiveLookup: req.query.live !== 'false' });
    const enriched = {
      ...hotel,
      media: mediaInfo.media,
      images: mediaInfo.media?.length ? mediaInfo.media.map((m) => m.imageUrl).filter(Boolean) : (hotel.images || []),
      imageAttributions: mediaInfo.attribution?.length ? mediaInfo.attribution : (hotel.imageAttributions || []),
      dataStatus: mediaInfo.dataStatus || hotel.dataStatus || 'static_editorial',
      availabilityStatus: hotel.availabilityStatus || 'unavailable',
      pricingSource: hotel.pricingSource || 'static_editorial',
      address: hotel.address || mediaInfo.providerHotel?.address || '',
      mapsUrl: hotel.mapsUrl || mediaInfo.providerHotel?.mapsUrl || (
        Array.isArray(hotel.location?.coordinates) && hotel.location.coordinates.length === 2
          ? `https://www.google.com/maps/search/?api=1&query=${hotel.location.coordinates[1]},${hotel.location.coordinates[0]}`
          : ''
      ),
    };
    res.json({ success: true, hotel: enriched });
  } catch (err) {
    console.error('Hotel detail failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load this hotel.' });
  }
});

module.exports = hotelsRouter;
