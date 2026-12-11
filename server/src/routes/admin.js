const adminRouter = require('express').Router();
const { body } = require('express-validator');
const {
  AdminAuditLog,
  Guide,
  Hotel,
  Itinerary,
  Place,
  Review,
  State,
  User,
} = require('../models');
const { authenticate, requireRole } = require('../middleware/auth');
const { sendValidationErrors, validateObjectId } = require('../utils/validation');
const { escapeRegex, pagination } = require('../utils/query');
const { isValidCoordinatePair } = require('../services/geoService');
const { createNotification } = require('../services/notificationService');
const { delByPrefix } = require('../services/cacheService');
const { recalculateTargetRating } = require('./reviews');

adminRouter.use(authenticate, requireRole('admin'));

async function recordAudit({ adminId, action, targetType, targetId, summary, details = null }) {
  try {
    await AdminAuditLog.create({
      adminId,
      action,
      targetType,
      targetId,
      summary: String(summary || action).slice(0, 300),
      details,
    });
  } catch (err) {
    console.error('Failed to write admin audit log:', err.message);
  }
}

function normalizeUrlList(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((u) => (typeof u === 'string' ? u.trim() : ''))
    .filter(Boolean)
    .slice(0, 10);
}

// ── 1. Dashboard Overview & Analytics ─────────────────────────
adminRouter.get('/overview', async (req, res) => {
  try {
    const [
      totalUsers,
      userRoleAgg,
      totalDestinations,
      featuredDestinations,
      totalStates,
      totalHotels,
      featuredHotels,
      totalGuides,
      verifiedGuides,
      pendingGuides,
      rejectedGuides,
      totalTrips,
      sharedTrips,
      aiTrips,
      reviewStatusAgg,
      reportedReviewCount,
      recentAuditLogs,
      recentUsers,
      recentTrips,
    ] = await Promise.all([
      User.countDocuments(),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      Place.countDocuments(),
      Place.countDocuments({ featured: true }),
      State.countDocuments(),
      Hotel.countDocuments(),
      Hotel.countDocuments({ isFeatured: true }),
      Guide.countDocuments(),
      Guide.countDocuments({ isVerified: true }),
      Guide.countDocuments({ status: 'pending', isVerified: false }),
      Guide.countDocuments({ status: 'rejected' }),
      Itinerary.countDocuments(),
      Itinerary.countDocuments({ isPublic: true }),
      Itinerary.countDocuments({ isAIGenerated: true }),
      Review.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            avgRating: { $avg: '$rating' },
          },
        },
      ]),
      Review.countDocuments({ reportStatus: 'reported' }),
      AdminAuditLog.find()
        .populate('adminId', 'name email')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
      User.find().select('name email role createdAt').sort({ createdAt: -1 }).limit(5).lean(),
      Itinerary.find().select('title states userId isAIGenerated createdAt').populate('userId', 'name').sort({ createdAt: -1 }).limit(5).lean(),
    ]);

    const roles = { traveler: 0, guide: 0, admin: 0 };
    for (const row of userRoleAgg) {
      if (row._id && roles[row._id] !== undefined) roles[row._id] = row.count;
    }

    const reviewsByStatus = { approved: 0, pending: 0, rejected: 0 };
    let totalReviews = 0;
    let weightedSum = 0;
    for (const row of reviewStatusAgg) {
      if (row._id && reviewsByStatus[row._id] !== undefined) {
        reviewsByStatus[row._id] = row.count;
      }
      totalReviews += row.count;
      weightedSum += (row.avgRating || 0) * row.count;
    }

    const recentActivity = [
      ...recentAuditLogs.map((log) => ({
        id: `audit-${log._id}`,
        kind: 'admin_action',
        title: log.summary,
        actor: log.adminId?.name || 'Admin',
        timestamp: log.createdAt,
      })),
      ...recentUsers.map((u) => ({
        id: `user-${u._id}`,
        kind: 'user_joined',
        title: `New ${u.role} account registered: ${u.name}`,
        actor: u.email,
        timestamp: u.createdAt,
      })),
      ...recentTrips.map((t) => ({
        id: `trip-${t._id}`,
        kind: 'trip_saved',
        title: `${t.isAIGenerated ? 'AI itinerary' : 'Trip'} saved: ${t.title || t.states?.join(', ') || 'India'}`,
        actor: t.userId?.name || 'Traveler',
        timestamp: t.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 12);

    res.json({
      success: true,
      stats: {
        totalUsers,
        usersByRole: roles,
        totalDestinations,
        featuredDestinations,
        totalStates,
        totalHotels,
        featuredHotels,
        totalGuides,
        verifiedGuides,
        pendingGuides,
        rejectedGuides,
        totalTrips,
        sharedTrips,
        aiTrips,
        reviewStats: {
          total: totalReviews,
          approved: reviewsByStatus.approved,
          pending: reviewsByStatus.pending,
          rejected: reviewsByStatus.rejected,
          reported: reportedReviewCount,
          averageRating: totalReviews ? Number((weightedSum / totalReviews).toFixed(2)) : 0,
        },
      },
      recentActivity,
    });
  } catch (err) {
    console.error('Admin overview failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load admin overview.' });
  }
});

// ── 2. User & Role Management ─────────────────────────────────
adminRouter.get('/users', async (req, res) => {
  try {
    const { q = '', role = '', page, limit } = req.query;
    const paging = pagination(page, limit, 12);
    const filter = {};

    if (role && ['traveler', 'guide', 'admin'].includes(role)) {
      filter.role = role;
    }
    const cleanQ = String(q).trim();
    if (cleanQ) {
      const regex = escapeRegex(cleanQ);
      filter.$or = [
        { name: { $regex: regex, $options: 'i' } },
        { email: { $regex: regex, $options: 'i' } },
      ];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select('name email role isVerified createdAt updatedAt')
        .sort({ createdAt: -1 })
        .skip(paging.skip)
        .limit(paging.limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    res.json({ success: true, users, total, page: paging.page, pages: Math.ceil(total / paging.limit) });
  } catch (err) {
    console.error('Admin user list failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load users.' });
  }
});

adminRouter.patch(
  '/users/:id/role',
  validateObjectId('id', 'User not found'),
  [body('role').isIn(['traveler', 'guide', 'admin']).withMessage('Role must be traveler, guide, or admin')],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const targetUser = await User.findById(req.params.id).select('-password');
      if (!targetUser) return res.status(404).json({ success: false, message: 'User not found' });

      const nextRole = req.body.role;
      if (targetUser._id.equals(req.user._id) && nextRole !== 'admin') {
        return res.status(400).json({ success: false, message: 'Admins cannot remove their own admin role.' });
      }

      const previousRole = targetUser.role;
      targetUser.role = nextRole;
      await targetUser.save();

      await recordAudit({
        adminId: req.user._id,
        action: 'user_role_updated',
        targetType: 'User',
        targetId: targetUser._id,
        summary: `Changed role of ${targetUser.email} from ${previousRole} to ${nextRole}`,
        details: { previousRole, nextRole },
      });

      res.json({ success: true, user: targetUser });
    } catch (err) {
      console.error('Role update failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to update user role.' });
    }
  },
);

// ── 3. Destination (Place) Management ─────────────────────────
adminRouter.get('/places', async (req, res) => {
  try {
    const { q = '', state = '', type = '', featured = '', page, limit } = req.query;
    const paging = pagination(page, limit, 12);
    const filter = {};

    if (state) filter.stateSlug = String(state).trim();
    if (type) filter.type = String(type).trim();
    if (featured === 'true') filter.featured = true;
    if (featured === 'false') filter.featured = false;

    const cleanQ = String(q).trim();
    if (cleanQ) {
      const regex = escapeRegex(cleanQ);
      filter.$or = [
        { name: { $regex: regex, $options: 'i' } },
        { cityName: { $regex: regex, $options: 'i' } },
        { type: { $regex: regex, $options: 'i' } },
      ];
    }

    const [places, total, categories] = await Promise.all([
      Place.find(filter).sort({ updatedAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
      Place.countDocuments(filter),
      Place.distinct('type'),
    ]);

    res.json({
      success: true,
      places,
      total,
      categories: categories.filter(Boolean).sort(),
      page: paging.page,
      pages: Math.ceil(total / paging.limit),
    });
  } catch (err) {
    console.error('Admin place list failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load destinations.' });
  }
});

const placeBodyValidators = [
  body('name').isString().trim().notEmpty().withMessage('Destination name is required').isLength({ max: 160 }),
  body('stateSlug').isString().trim().notEmpty().withMessage('State slug is required').isLength({ max: 100 }),
  body('cityName').isString().trim().notEmpty().withMessage('City name is required').isLength({ max: 120 }),
  body('type').isString().trim().notEmpty().withMessage('Category is required').isLength({ max: 80 }),
  body('description').isString().trim().isLength({ min: 10, max: 3000 }).withMessage('Description must be at least 10 characters'),
  body('lat').custom((v, { req }) => {
    if (!isValidCoordinatePair(v, req.body.lng)) {
      throw new Error('Valid non-zero latitude (-90..90) and longitude (-180..180) are required');
    }
    return true;
  }),
  body('lng').custom((v, { req }) => {
    if (!isValidCoordinatePair(req.body.lat, v)) {
      throw new Error('Valid non-zero latitude (-90..90) and longitude (-180..180) are required');
    }
    return true;
  }),
  body('visitTime').optional().isString().trim().isLength({ max: 120 }),
  body('entryFee').optional().isFloat({ min: 0, max: 1000000 }).toFloat(),
  body('featured').optional().isBoolean().toBoolean(),
  body('images').optional().isArray({ max: 10 }),
  body('images.*').isURL({ protocols: ['http', 'https'], require_protocol: true }).withMessage('Each image must be a valid http(s) URL'),
  body('tips').optional().isArray({ max: 20 }),
  body('tips.*').isString().trim().notEmpty().isLength({ max: 300 }),
];

adminRouter.post('/places', placeBodyValidators, async (req, res) => {
  if (sendValidationErrors(req, res)) return;
  try {
    if (!await State.exists({ slug: req.body.stateSlug })) {
      return res.status(400).json({ success: false, message: 'Invalid stateSlug; matching state not found.' });
    }

    const place = await Place.create({
      name: req.body.name,
      stateSlug: req.body.stateSlug,
      cityName: req.body.cityName,
      type: req.body.type,
      description: req.body.description,
      visitTime: req.body.visitTime || 'Morning / Afternoon',
      entryFee: req.body.entryFee ?? 0,
      featured: Boolean(req.body.featured),
      images: normalizeUrlList(req.body.images),
      tips: Array.isArray(req.body.tips) ? req.body.tips : [],
      location: {
        type: 'Point',
        coordinates: [Number(req.body.lng), Number(req.body.lat)],
      },
    });

    await recordAudit({
      adminId: req.user._id,
      action: 'destination_created',
      targetType: 'Place',
      targetId: place._id,
      summary: `Added destination "${place.name}" (${place.cityName}, ${place.stateSlug})`,
    });
    await Promise.all([delByPrefix('places:'), delByPrefix('states:')]);

    res.status(201).json({ success: true, place });
  } catch (err) {
    console.error('Admin place creation failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to create destination.' });
  }
});

adminRouter.patch(
  '/places/:id',
  validateObjectId('id', 'Destination not found'),
  [
    body('name').optional().isString().trim().notEmpty().isLength({ max: 160 }),
    body('stateSlug').optional().isString().trim().notEmpty().isLength({ max: 100 }),
    body('cityName').optional().isString().trim().notEmpty().isLength({ max: 120 }),
    body('type').optional().isString().trim().notEmpty().isLength({ max: 80 }),
    body('description').optional().isString().trim().isLength({ min: 10, max: 3000 }),
    body('lat').optional().custom((v, { req }) => {
      if (!isValidCoordinatePair(v, req.body.lng)) {
        throw new Error('Both valid non-zero lat and lng are required when updating coordinates');
      }
      return true;
    }),
    body('lng').optional().custom((v, { req }) => {
      if (!isValidCoordinatePair(req.body.lat, v)) {
        throw new Error('Both valid non-zero lat and lng are required when updating coordinates');
      }
      return true;
    }),
    body('visitTime').optional().isString().trim().isLength({ max: 120 }),
    body('entryFee').optional().isFloat({ min: 0, max: 1000000 }).toFloat(),
    body('featured').optional().isBoolean().toBoolean(),
    body('images').optional().isArray({ max: 10 }),
    body('images.*').isURL({ protocols: ['http', 'https'], require_protocol: true }),
    body('tips').optional().isArray({ max: 20 }),
    body('tips.*').isString().trim().notEmpty().isLength({ max: 300 }),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const place = await Place.findById(req.params.id);
      if (!place) return res.status(404).json({ success: false, message: 'Destination not found' });

      if (req.body.stateSlug && !await State.exists({ slug: req.body.stateSlug })) {
        return res.status(400).json({ success: false, message: 'Invalid stateSlug; matching state not found.' });
      }

      const fields = ['name', 'stateSlug', 'cityName', 'type', 'description', 'visitTime', 'entryFee', 'featured', 'tips'];
      for (const f of fields) {
        if (req.body[f] !== undefined) place[f] = req.body[f];
      }
      if (req.body.images !== undefined) place.images = normalizeUrlList(req.body.images);
      if (req.body.lat !== undefined || req.body.lng !== undefined) {
        place.location = {
          type: 'Point',
          coordinates: [Number(req.body.lng), Number(req.body.lat)],
        };
      }

      await place.save();
      await recordAudit({
        adminId: req.user._id,
        action: 'destination_updated',
        targetType: 'Place',
        targetId: place._id,
        summary: `Updated destination "${place.name}"`,
      });
      await Promise.all([delByPrefix('places:'), delByPrefix('states:')]);

      res.json({ success: true, place });
    } catch (err) {
      console.error('Admin place update failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to update destination.' });
    }
  },
);

adminRouter.delete('/places/:id', validateObjectId('id', 'Destination not found'), async (req, res) => {
  try {
    const place = await Place.findByIdAndDelete(req.params.id);
    if (!place) return res.status(404).json({ success: false, message: 'Destination not found' });

    await recordAudit({
      adminId: req.user._id,
      action: 'destination_deleted',
      targetType: 'Place',
      targetId: place._id,
      summary: `Deleted destination "${place.name}"`,
    });
    await Promise.all([delByPrefix('places:'), delByPrefix('states:')]);

    res.json({ success: true, deletedId: req.params.id });
  } catch (err) {
    console.error('Admin place delete failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to delete destination.' });
  }
});

// ── 4. Hotel Management ───────────────────────────────────────
adminRouter.get('/hotels', async (req, res) => {
  try {
    const { q = '', state = '', category = '', page, limit } = req.query;
    const paging = pagination(page, limit, 12);
    const filter = {};

    if (state) filter.stateSlug = String(state).trim();
    if (category) filter.category = String(category).trim();
    const cleanQ = String(q).trim();
    if (cleanQ) {
      const regex = escapeRegex(cleanQ);
      filter.$or = [
        { name: { $regex: regex, $options: 'i' } },
        { city: { $regex: regex, $options: 'i' } },
        { category: { $regex: regex, $options: 'i' } },
      ];
    }

    const [hotels, total] = await Promise.all([
      Hotel.find(filter).sort({ updatedAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
      Hotel.countDocuments(filter),
    ]);

    res.json({ success: true, hotels, total, page: paging.page, pages: Math.ceil(total / paging.limit) });
  } catch (err) {
    console.error('Admin hotel list failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load hotels.' });
  }
});

adminRouter.post(
  '/hotels',
  [
    body('name').isString().trim().notEmpty().withMessage('Hotel name is required').isLength({ max: 160 }),
    body('stateSlug').isString().trim().notEmpty().withMessage('State slug is required').isLength({ max: 100 }),
    body('city').isString().trim().notEmpty().withMessage('City is required').isLength({ max: 120 }),
    body('category').isString().trim().notEmpty().withMessage('Category is required').isLength({ max: 80 }),
    body('pricePerNight').isFloat({ min: 0, max: 1000000 }).withMessage('Valid nightly price is required').toFloat(),
    body('description').optional().isString().trim().isLength({ max: 3000 }),
    body('amenities').optional().isArray({ max: 30 }),
    body('amenities.*').isString().trim().notEmpty().isLength({ max: 80 }),
    body('images').optional().isArray({ max: 10 }),
    body('images.*').isURL({ protocols: ['http', 'https'], require_protocol: true }).withMessage('Each image must be a valid http(s) URL'),
    body('isFeatured').optional().isBoolean().toBoolean(),
    body('isSponsored').optional().isBoolean().toBoolean(),
    body('lat').optional({ values: 'falsy' }).custom((v, { req }) => {
      if (!isValidCoordinatePair(v, req.body.lng)) {
        throw new Error('Valid non-zero latitude and longitude are required');
      }
      return true;
    }),
    body('lng').optional({ values: 'falsy' }).custom((v, { req }) => {
      if (!isValidCoordinatePair(req.body.lat, v)) {
        throw new Error('Valid non-zero latitude and longitude are required');
      }
      return true;
    }),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      if (!await State.exists({ slug: req.body.stateSlug })) {
        return res.status(400).json({ success: false, message: 'Invalid stateSlug; matching state not found.' });
      }

      const coords = req.body.lat !== undefined && req.body.lat !== '' && req.body.lng !== undefined && req.body.lng !== ''
        ? [Number(req.body.lng), Number(req.body.lat)]
        : [0, 0];

      const hotel = await Hotel.create({
        name: req.body.name,
        stateSlug: req.body.stateSlug,
        city: req.body.city,
        category: req.body.category,
        pricePerNight: req.body.pricePerNight,
        description: req.body.description || '',
        amenities: Array.isArray(req.body.amenities) ? req.body.amenities : [],
        images: normalizeUrlList(req.body.images),
        isFeatured: Boolean(req.body.isFeatured),
        isSponsored: Boolean(req.body.isSponsored),
        location: { type: 'Point', coordinates: coords },
      });

      await recordAudit({
        adminId: req.user._id,
        action: 'hotel_created',
        targetType: 'Hotel',
        targetId: hotel._id,
        summary: `Added hotel "${hotel.name}" (${hotel.city}, ${hotel.stateSlug})`,
      });
      await delByPrefix('hotels:');

      res.status(201).json({ success: true, hotel });
    } catch (err) {
      console.error('Admin hotel creation failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to create hotel.' });
    }
  },
);

adminRouter.patch(
  '/hotels/:id',
  validateObjectId('id', 'Hotel not found'),
  [
    body('name').optional().isString().trim().notEmpty().isLength({ max: 160 }),
    body('stateSlug').optional().isString().trim().notEmpty().isLength({ max: 100 }),
    body('city').optional().isString().trim().notEmpty().isLength({ max: 120 }),
    body('category').optional().isString().trim().notEmpty().isLength({ max: 80 }),
    body('pricePerNight').optional().isFloat({ min: 0, max: 1000000 }).toFloat(),
    body('description').optional().isString().trim().isLength({ max: 3000 }),
    body('amenities').optional().isArray({ max: 30 }),
    body('amenities.*').isString().trim().notEmpty().isLength({ max: 80 }),
    body('images').optional().isArray({ max: 10 }),
    body('images.*').isURL({ protocols: ['http', 'https'], require_protocol: true }),
    body('isFeatured').optional().isBoolean().toBoolean(),
    body('isSponsored').optional().isBoolean().toBoolean(),
    body('lat').optional({ values: 'falsy' }).custom((v, { req }) => {
      if (!isValidCoordinatePair(v, req.body.lng)) throw new Error('Invalid coordinates');
      return true;
    }),
    body('lng').optional({ values: 'falsy' }).custom((v, { req }) => {
      if (!isValidCoordinatePair(req.body.lat, v)) throw new Error('Invalid coordinates');
      return true;
    }),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const hotel = await Hotel.findById(req.params.id);
      if (!hotel) return res.status(404).json({ success: false, message: 'Hotel not found' });

      if (req.body.stateSlug && !await State.exists({ slug: req.body.stateSlug })) {
        return res.status(400).json({ success: false, message: 'Invalid stateSlug; matching state not found.' });
      }

      const fields = ['name', 'stateSlug', 'city', 'category', 'pricePerNight', 'description', 'amenities', 'isFeatured', 'isSponsored'];
      for (const f of fields) {
        if (req.body[f] !== undefined) hotel[f] = req.body[f];
      }
      if (req.body.images !== undefined) hotel.images = normalizeUrlList(req.body.images);
      if (req.body.lat && req.body.lng) {
        hotel.location = { type: 'Point', coordinates: [Number(req.body.lng), Number(req.body.lat)] };
      }

      await hotel.save();
      await recordAudit({
        adminId: req.user._id,
        action: 'hotel_updated',
        targetType: 'Hotel',
        targetId: hotel._id,
        summary: `Updated hotel "${hotel.name}"`,
      });
      await delByPrefix('hotels:');

      res.json({ success: true, hotel });
    } catch (err) {
      console.error('Admin hotel update failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to update hotel.' });
    }
  },
);

adminRouter.delete('/hotels/:id', validateObjectId('id', 'Hotel not found'), async (req, res) => {
  try {
    const hotel = await Hotel.findByIdAndDelete(req.params.id);
    if (!hotel) return res.status(404).json({ success: false, message: 'Hotel not found' });

    await recordAudit({
      adminId: req.user._id,
      action: 'hotel_deleted',
      targetType: 'Hotel',
      targetId: hotel._id,
      summary: `Deleted hotel "${hotel.name}"`,
    });
    await delByPrefix('hotels:');

    res.json({ success: true, deletedId: req.params.id });
  } catch (err) {
    console.error('Admin hotel delete failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to delete hotel.' });
  }
});

// ── 5. Guide Applications, Verification & Profiles ────────────
adminRouter.get('/guides', async (req, res) => {
  try {
    const { status = 'all', q = '', page, limit } = req.query;
    const paging = pagination(page, limit, 12);
    const filter = {};

    if (status === 'approved') {
      filter.isVerified = true;
    } else if (status === 'pending') {
      filter.isVerified = false;
      filter.status = { $ne: 'rejected' };
    } else if (status === 'rejected') {
      filter.status = 'rejected';
    }

    const cleanQ = String(q).trim();
    if (cleanQ) {
      const regex = escapeRegex(cleanQ);
      const userIds = await User.find({
        $or: [{ name: { $regex: regex, $options: 'i' } }, { email: { $regex: regex, $options: 'i' } }],
      }).distinct('_id');
      filter.$or = [
        { city: { $regex: regex, $options: 'i' } },
        { stateSlug: { $regex: regex, $options: 'i' } },
        { serviceType: { $regex: regex, $options: 'i' } },
        ...(userIds.length ? [{ userId: { $in: userIds } }] : []),
      ];
    }

    const [guides, total] = await Promise.all([
      Guide.find(filter)
        .populate('userId', 'name email role avatar')
        .sort({ isVerified: 1, createdAt: -1 })
        .skip(paging.skip)
        .limit(paging.limit)
        .lean(),
      Guide.countDocuments(filter),
    ]);

    res.json({ success: true, guides, total, page: paging.page, pages: Math.ceil(total / paging.limit) });
  } catch (err) {
    console.error('Admin guide list failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load guide applications.' });
  }
});

adminRouter.patch(
  '/guides/:id',
  validateObjectId('id', 'Guide not found'),
  [
    body('status').optional().isIn(['pending', 'approved', 'rejected']),
    body('rejectionReason').optional().isString().trim().isLength({ max: 400 }),
    body('isPremium').optional().isBoolean().toBoolean(),
    body('stateSlug').optional().isString().trim().notEmpty().isLength({ max: 100 }),
    body('city').optional().isString().trim().notEmpty().isLength({ max: 100 }),
    body('serviceType').optional().isString().trim().notEmpty().isLength({ max: 80 }),
    body('pricePerDay').optional().isFloat({ min: 0, max: 10000000 }).toFloat(),
    body('languages').optional().isArray({ max: 20 }),
    body('bio').optional().isString().trim().isLength({ max: 2000 }),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const guide = await Guide.findById(req.params.id);
      if (!guide) return res.status(404).json({ success: false, message: 'Guide not found' });

      if (req.body.stateSlug && !await State.exists({ slug: req.body.stateSlug })) {
        return res.status(400).json({ success: false, message: 'Invalid stateSlug; matching state not found.' });
      }

      const profileFields = ['stateSlug', 'city', 'serviceType', 'pricePerDay', 'languages', 'bio', 'isPremium'];
      for (const f of profileFields) {
        if (req.body[f] !== undefined) guide[f] = req.body[f];
      }

      if (req.body.status) {
        guide.status = req.body.status;
        guide.isVerified = req.body.status === 'approved';
        guide.reviewedBy = req.user._id;
        guide.reviewedAt = new Date();
        guide.rejectionReason = req.body.status === 'rejected' ? (req.body.rejectionReason || '') : undefined;

        const applicant = await User.findById(guide.userId);
        if (applicant && applicant.role !== 'admin') {
          applicant.role = req.body.status === 'approved' ? 'guide' : 'traveler';
          await applicant.save();
        }

        await createNotification({
          userId: guide.userId,
          type: 'guide_application',
          title: req.body.status === 'approved'
            ? 'Guide application approved!'
            : req.body.status === 'rejected'
              ? 'Guide application update'
              : 'Guide application returned to pending review',
          message: req.body.status === 'approved'
            ? `Your profile is now verified in ${guide.city} and visible to travelers.`
            : req.body.rejectionReason || `Your guide application status is now ${req.body.status}.`,
          link: '/guide-portal',
        });
      }

      await guide.save();
      await recordAudit({
        adminId: req.user._id,
        action: `guide_${req.body.status || 'updated'}`,
        targetType: 'Guide',
        targetId: guide._id,
        summary: `Updated guide application (${guide.city}, status: ${guide.status})`,
      });

      const populated = await Guide.findById(guide._id).populate('userId', 'name email role avatar').lean();
      res.json({ success: true, guide: populated });
    } catch (err) {
      console.error('Admin guide update failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to update guide application.' });
    }
  },
);

// ── 6. Review Moderation & Reported Reviews ───────────────────
adminRouter.get('/reviews', async (req, res) => {
  try {
    const { filter = 'reported', page, limit } = req.query;
    const paging = pagination(page, limit, 12);
    const query = {};

    if (filter === 'reported') query.reportStatus = 'reported';
    else if (filter === 'pending') query.status = 'pending';
    else if (filter === 'rejected') query.status = 'rejected';
    else if (filter === 'approved') query.status = 'approved';

    const [reviews, total] = await Promise.all([
      Review.find(query)
        .populate('userId', 'name email')
        .populate('reports.userId', 'name email')
        .sort({ reportedCount: -1, createdAt: -1 })
        .skip(paging.skip)
        .limit(paging.limit)
        .lean(),
      Review.countDocuments(query),
    ]);

    res.json({ success: true, reviews, total, page: paging.page, pages: Math.ceil(total / paging.limit) });
  } catch (err) {
    console.error('Admin review list failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load reviews for moderation.' });
  }
});

adminRouter.patch(
  '/reviews/:id/resolve',
  validateObjectId('id', 'Review not found'),
  [
    body('status').optional().isIn(['approved', 'pending', 'rejected']),
    body('reportStatus').optional().isIn(['none', 'reported', 'resolved']),
    body('moderationNote').optional().isString().trim().isLength({ max: 400 }),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const review = await Review.findById(req.params.id);
      if (!review) return res.status(404).json({ success: false, message: 'Review not found' });

      if (req.body.status !== undefined) review.status = req.body.status;
      if (req.body.reportStatus !== undefined) {
        review.reportStatus = req.body.reportStatus;
        if (req.body.reportStatus === 'resolved') {
          review.resolvedBy = req.user._id;
          review.resolvedAt = new Date();
        }
      }
      if (req.body.moderationNote !== undefined) review.moderationNote = req.body.moderationNote;
      review.moderatedBy = req.user._id;

      await review.save();
      await recalculateTargetRating(review.targetType, review.targetId);

      await createNotification({
        userId: review.userId,
        type: 'review_moderation',
        title: `Review ${review.status}`,
        message: review.moderationNote
          ? `Your review status is ${review.status}: ${review.moderationNote}`
          : `Moderator action completed on your review (${review.status}).`,
        link: review.targetType === 'Place' ? `/places/${review.targetId}` : `/hotels/${review.targetId}`,
      });

      await recordAudit({
        adminId: req.user._id,
        action: 'review_moderated',
        targetType: 'Review',
        targetId: review._id,
        summary: `Moderated review (${review.status}, reportStatus: ${review.reportStatus})`,
        details: { moderationNote: review.moderationNote },
      });

      res.json({ success: true, review });
    } catch (err) {
      console.error('Review resolve failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to resolve review moderation.' });
    }
  },
);

adminRouter.delete('/reviews/:id', validateObjectId('id', 'Review not found'), async (req, res) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) return res.status(404).json({ success: false, message: 'Review not found' });

    const { targetType, targetId, userId } = review;
    await review.deleteOne();
    await recalculateTargetRating(targetType, targetId);

    await createNotification({
      userId,
      type: 'review_moderation',
      title: 'Review removed by moderator',
      message: 'One of your reviews was removed following a community moderation review.',
      link: targetType === 'Place' ? `/places/${targetId}` : `/hotels/${targetId}`,
    });

    await recordAudit({
      adminId: req.user._id,
      action: 'review_removed',
      targetType: 'Review',
      targetId: req.params.id,
      summary: `Removed ${targetType} review (${req.params.id})`,
    });

    res.json({ success: true, deletedId: req.params.id });
  } catch (err) {
    console.error('Admin review delete failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to delete review.' });
  }
});

// ── 7. Admin Audit Trail ──────────────────────────────────────
adminRouter.get('/audit-logs', async (req, res) => {
  try {
    const { page, limit } = req.query;
    const paging = pagination(page, limit, 20);
    const [logs, total] = await Promise.all([
      AdminAuditLog.find()
        .populate('adminId', 'name email')
        .sort({ createdAt: -1 })
        .skip(paging.skip)
        .limit(paging.limit)
        .lean(),
      AdminAuditLog.countDocuments(),
    ]);

    res.json({ success: true, logs, total, page: paging.page, pages: Math.ceil(total / paging.limit) });
  } catch (err) {
    console.error('Audit logs failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load admin audit logs.' });
  }
});

module.exports = adminRouter;
