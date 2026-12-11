const crypto = require('crypto');
const tripsRouter = require('express').Router();
const mongoose = require('mongoose');
const { body } = require('express-validator');
const { Itinerary, Place } = require('../models');
const { authenticate } = require('../middleware/auth');
const { sendValidationErrors, validateObjectId } = require('../utils/validation');
const { analyzeBudget } = require('../services/budgetService');
const { createNotification } = require('../services/notificationService');

// Public read-only shared itinerary lookup (must be before /:id)
tripsRouter.get('/shared/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim();
    if (!slug || slug.length > 64) {
      return res.status(404).json({ success: false, message: 'Shared itinerary not found' });
    }

    const trip = await Itinerary.findOneAndUpdate(
      { shareSlug: slug, isPublic: true },
      { $inc: { shareViews: 1 } },
      { new: true },
    )
      .select('-aiPrompt')
      .lean();

    if (!trip) {
      return res.status(404).json({ success: false, message: 'Shared itinerary not found or private' });
    }

    if (trip.userId && trip.shareViews === 1) {
      await createNotification({
        userId: trip.userId,
        type: 'trip_shared',
        title: `Shared trip viewed: ${trip.title || 'Itinerary'}`,
        message: 'Someone opened your shared itinerary link.',
        link: `/trips/${trip._id}`,
        dedupeKey: `share-view:${trip._id}`,
      });
    }

    const { userId, ...publicTrip } = trip;
    res.json({ success: true, trip: publicTrip });
  } catch {
    res.status(500).json({ success: false, message: 'Unable to load shared itinerary.' });
  }
});

tripsRouter.get('/', authenticate, async (req, res) => {
  try {
    const q = { userId: req.user._id };
    if (req.query.status && ['planned', 'ongoing', 'completed'].includes(req.query.status)) {
      q.status = req.query.status;
    }
    const trips = await Itinerary.find(q)
      .select('title summary origin states days people budget budgetAnalysis status isPublic shareSlug shareViews startDate endDate createdAt updatedAt isAIGenerated')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, trips, total: trips.length });
  } catch {
    res.status(500).json({ success: false, message: 'Unable to load your trips.' });
  }
});

tripsRouter.post(
  '/',
  authenticate,
  [
    body('title').isString().trim().notEmpty().withMessage('Title is required').isLength({ max: 200 }),
    body('summary').optional().isString().trim().isLength({ max: 2000 }),
    body('origin').optional().isString().trim().isLength({ max: 100 }),
    body('states').optional().isArray({ max: 20 }),
    body('states.*').isString().trim().isLength({ max: 100 }),
    body('tripType').optional().isString().trim().isLength({ max: 50 }),
    body('accommodationPreference').optional().isString().trim().isLength({ max: 50 }),
    body('status').optional().isIn(['planned', 'ongoing', 'completed']),
    body('days').optional().isInt({ min: 1, max: 30 }).toInt(),
    body('people').optional().isInt({ min: 1, max: 50 }).toInt(),
    body('budget').optional(),
    body('startDate').optional({ values: 'falsy' }).isISO8601(),
    body('endDate').optional({ values: 'falsy' }).isISO8601(),
    body('dayPlans').optional().isArray({ max: 30 }),
    body('costBreakdown').optional().isObject(),
    body('budgetAnalysis').optional().isObject(),
    body('groundedReferences').optional().isObject(),
    body('highlights').optional().isArray({ max: 30 }),
    body('travelTips').optional().isArray({ max: 30 }),
    body('packingEssentials').optional().isArray({ max: 50 }),
    body('bestTimeToVisit').optional().isString().trim().isLength({ max: 200 }),
    body('isAIGenerated').optional().isBoolean().toBoolean(),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const allowed = [
        'title',
        'summary',
        'origin',
        'states',
        'tripType',
        'accommodationPreference',
        'status',
        'days',
        'people',
        'budget',
        'startDate',
        'endDate',
        'dayPlans',
        'costBreakdown',
        'budgetAnalysis',
        'groundedReferences',
        'highlights',
        'travelTips',
        'packingEssentials',
        'bestTimeToVisit',
        'isAIGenerated',
      ];
      const payload = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));
      const { costBreakdown, budgetAnalysis } = analyzeBudget({
        dayPlans: payload.dayPlans || [],
        costBreakdown: payload.costBreakdown || {},
        availableBudget: payload.budget?.total || 0,
        people: payload.people || 1,
      });

      const trip = await Itinerary.create({
        ...payload,
        costBreakdown,
        budgetAnalysis,
        days: payload.days || (Array.isArray(payload.dayPlans) && payload.dayPlans.length) || 1,
        people: payload.people || 1,
        userId: req.user._id,
      });

      await createNotification({
        userId: req.user._id,
        type: 'trip_update',
        title: `Trip created: ${trip.title}`,
        message: 'Your itinerary has been saved to My Trips.',
        link: `/trips/${trip._id}`,
      });

      res.status(201).json({ success: true, trip });
    } catch (err) {
      console.error('Trip creation failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to save this trip.' });
    }
  },
);

tripsRouter.get('/:id', authenticate, validateObjectId('id', 'Trip not found'), async (req, res) => {
  try {
    const trip = await Itinerary.findOne({ _id: req.params.id, userId: req.user._id })
      .select('-aiPrompt')
      .lean();
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });
    res.json({ success: true, trip });
  } catch {
    res.status(500).json({ success: false, message: 'Unable to load this trip.' });
  }
});

tripsRouter.patch(
  '/:id',
  authenticate,
  validateObjectId('id', 'Trip not found'),
  [
    body('title').optional().isString().trim().notEmpty().withMessage('Title cannot be empty').isLength({ max: 200 }),
    body('summary').optional().isString().trim().isLength({ max: 2000 }),
    body('status').optional().isIn(['planned', 'ongoing', 'completed']),
    body('days').optional().isInt({ min: 1, max: 30 }).toInt(),
    body('people').optional().isInt({ min: 1, max: 50 }).toInt(),
    body('budget').optional(),
    body('dayPlans').optional().isArray({ max: 30 }),
    body('highlights').optional().isArray({ max: 30 }),
    body('travelTips').optional().isArray({ max: 30 }),
    body('packingEssentials').optional().isArray({ max: 50 }),
    body('bestTimeToVisit').optional().isString().trim().isLength({ max: 200 }),
    body('addPlaceId').optional().isString().trim(),
    body('targetDay').optional().isInt({ min: 1, max: 30 }).toInt(),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const trip = await Itinerary.findOne({ _id: req.params.id, userId: req.user._id });
      if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });

      const updatable = [
        'title',
        'summary',
        'status',
        'days',
        'people',
        'budget',
        'dayPlans',
        'highlights',
        'travelTips',
        'packingEssentials',
        'bestTimeToVisit',
      ];
      let hasChanges = false;
      let shouldRecalculateBudget = false;

      for (const field of updatable) {
        if (req.body[field] !== undefined) {
          trip[field] = req.body[field];
          hasChanges = true;
          if (field === 'dayPlans' || field === 'budget' || field === 'people') {
            shouldRecalculateBudget = true;
          }
        }
      }

      if (req.body.addPlaceId) {
        if (!mongoose.isValidObjectId(req.body.addPlaceId)) {
          return res.status(404).json({ success: false, message: 'Place not found' });
        }
        const place = await Place.findById(req.body.addPlaceId).lean();
        if (!place) {
          return res.status(404).json({ success: false, message: 'Place not found' });
        }

        const dayNum = req.body.targetDay || 1;
        const plans = Array.isArray(trip.dayPlans) ? [...trip.dayPlans] : [];
        let dayIndex = plans.findIndex((d) => Number(d.day) === dayNum);
        if (dayIndex === -1) {
          plans.push({
            day: dayNum,
            title: `Day ${dayNum}`,
            theme: place.type || 'Explore',
            places: [],
            meals: [],
          });
          dayIndex = plans.length - 1;
        }

        const existingPlaces = Array.isArray(plans[dayIndex].places) ? [...plans[dayIndex].places] : [];
        const alreadyIncluded = existingPlaces.some(
          (entry) => String(entry.placeName || '').toLowerCase() === place.name.toLowerCase(),
        );
        if (!alreadyIncluded) {
          const coords = place.location?.coordinates;
          existingPlaces.push({
            placeId: String(place._id),
            placeName: place.name,
            timeSlot: existingPlaces.length === 0 ? 'morning' : existingPlaces.length === 1 ? 'afternoon' : 'evening',
            duration: place.visitTime || '2 hours',
            type: place.type || 'Attraction',
            entryFee: typeof place.entryFee?.adult === 'number' ? place.entryFee.adult : 0,
            isVerifiedCatalog: true,
            coordinates: Array.isArray(coords) && coords.length === 2 ? { lat: coords[1], lng: coords[0] } : null,
            tip: place.tips?.[0] || '',
          });
        }
        plans[dayIndex] = { ...plans[dayIndex], places: existingPlaces };
        trip.dayPlans = plans;
        if (place.stateSlug && !trip.states.includes(place.stateSlug)) {
          trip.states = [...trip.states, place.stateSlug];
        }
        trip.days = Math.max(trip.days || 1, plans.length);
        trip.markModified('dayPlans');
        hasChanges = true;
        shouldRecalculateBudget = true;
      }

      if (!hasChanges) {
        return res.status(400).json({ success: false, message: 'No valid trip updates provided.' });
      }

      if (shouldRecalculateBudget) {
        const { costBreakdown, budgetAnalysis } = analyzeBudget({
          dayPlans: trip.dayPlans || [],
          costBreakdown: trip.costBreakdown || {},
          availableBudget: trip.budget?.total || 0,
          people: trip.people || 1,
        });
        trip.costBreakdown = costBreakdown;
        trip.budgetAnalysis = budgetAnalysis;
        trip.markModified('dayPlans');
      }

      await trip.save();
      await createNotification({
        userId: req.user._id,
        type: 'trip_update',
        title: `Trip updated: ${trip.title || 'Itinerary'}`,
        message: 'Changes to your itinerary have been saved.',
        link: `/trips/${trip._id}`,
      });

      const plain = trip.toObject();
      delete plain.aiPrompt;
      res.json({ success: true, trip: plain });
    } catch (err) {
      console.error('Trip update failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to update this trip.' });
    }
  },
);

tripsRouter.post('/:id/duplicate', authenticate, validateObjectId('id', 'Trip not found'), async (req, res) => {
  try {
    const source = await Itinerary.findOne({ _id: req.params.id, userId: req.user._id }).lean();
    if (!source) return res.status(404).json({ success: false, message: 'Trip not found' });

    const {
      _id,
      createdAt,
      updatedAt,
      shareSlug,
      isPublic,
      sharedAt,
      shareViews,
      ...rest
    } = source;

    const duplicated = await Itinerary.create({
      ...rest,
      userId: req.user._id,
      title: `${source.title || 'Itinerary'} (Copy)`.slice(0, 200),
      status: 'planned',
      isPublic: false,
      shareViews: 0,
    });

    await createNotification({
      userId: req.user._id,
      type: 'trip_update',
      title: `Trip duplicated: ${duplicated.title}`,
      message: 'A new copy of your itinerary is ready to customize.',
      link: `/trips/${duplicated._id}`,
    });

    const plain = duplicated.toObject();
    delete plain.aiPrompt;
    res.status(201).json({ success: true, trip: plain });
  } catch (err) {
    console.error('Trip duplication failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to duplicate this trip.' });
  }
});

tripsRouter.post(
  '/:id/share',
  authenticate,
  validateObjectId('id', 'Trip not found'),
  [body('isPublic').optional().isBoolean().toBoolean()],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const trip = await Itinerary.findOne({ _id: req.params.id, userId: req.user._id });
      if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });

      const makePublic = req.body.isPublic !== undefined ? Boolean(req.body.isPublic) : true;
      trip.isPublic = makePublic;
      if (makePublic) {
        if (!trip.shareSlug) {
          trip.shareSlug = crypto.randomBytes(8).toString('hex');
        }
        trip.sharedAt = new Date();
      }
      await trip.save();

      if (makePublic) {
        await createNotification({
          userId: req.user._id,
          type: 'trip_shared',
          title: `Share link active: ${trip.title || 'Itinerary'}`,
          message: 'Your itinerary is now viewable via its public share link.',
          link: `/shared/${trip.shareSlug}`,
        });
      }

      res.json({
        success: true,
        isPublic: trip.isPublic,
        shareSlug: trip.shareSlug || null,
        sharePath: trip.isPublic && trip.shareSlug ? `/shared/${trip.shareSlug}` : null,
      });
    } catch (err) {
      console.error('Trip share failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to update sharing settings.' });
    }
  },
);

tripsRouter.delete('/:id/share', authenticate, validateObjectId('id', 'Trip not found'), async (req, res) => {
  try {
    const trip = await Itinerary.findOne({ _id: req.params.id, userId: req.user._id });
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });

    trip.isPublic = false;
    trip.shareSlug = undefined;
    trip.sharedAt = undefined;
    await trip.save();

    res.json({ success: true, isPublic: false, shareSlug: null });
  } catch (err) {
    console.error('Revoke share failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to revoke share link.' });
  }
});

tripsRouter.delete('/:id', authenticate, validateObjectId('id', 'Trip not found'), async (req, res) => {
  try {
    const trip = await Itinerary.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });
    res.json({ success: true, deletedId: trip._id });
  } catch {
    res.status(500).json({ success: false, message: 'Unable to delete this trip.' });
  }
});

module.exports = tripsRouter;
