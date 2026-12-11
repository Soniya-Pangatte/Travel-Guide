// ═══════════════════════════════════════════════════
// server/src/routes/ai.js
// ═══════════════════════════════════════════════════
const aiRouter = require('express').Router();
const mongoose = require('mongoose');
const { body } = require('express-validator');
const aiService = require('../services/aiService');
const { enqueueItineraryJob, getItineraryJobStatus } = require('../services/queueService');
const { Itinerary } = require('../models');
const { authenticate } = require('../middleware/auth');
const { sendValidationErrors } = require('../utils/validation');
const { logger } = require('../utils/logger');

function computeTripDays(startDate, endDate, explicitDays) {
  if (startDate && endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return { error: 'Invalid travel dates.' };
    if (end < start) return { error: 'End date must be on or after start date.' };
    const diffDays = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
    if (diffDays < 1 || diffDays > 30) return { error: 'Trip duration must be between 1 and 30 days.' };
    return { days: diffDays };
  }
  const days = Number(explicitDays);
  if (!Number.isInteger(days) || days < 1 || days > 30) {
    return { error: 'Days must be an integer between 1 and 30.' };
  }
  return { days };
}

const itineraryValidators = [
  body('origin').optional({ values: 'falsy' }).isString().trim().isLength({ max: 100 }),
  body('destination').isString().trim().notEmpty().withMessage('Destination is required').isLength({ max: 100 }),
  body('days').optional().isInt({ min: 1, max: 30 }).toInt(),
  body('people').optional().isInt({ min: 1, max: 20 }).toInt(),
  body('budget').optional().isFloat({ min: 0, max: 100000000 }).toFloat(),
  body('budgetCategory').optional().isIn(['budget', 'mid', 'mid-range', 'luxury']),
  body('accommodationPreference').optional().isIn(['budget', 'mid', 'mid-range', 'luxury', 'hostel', 'resort']),
  body('tripType').optional().isString().trim().isLength({ max: 50 }),
  body('travelMode').optional().isIn(['flexible', 'train', 'road', 'flight']),
  body('preferences').optional().isArray({ max: 15 }),
  body('preferences.*').isString().trim().isLength({ max: 50 }),
  body('startDate').optional({ values: 'falsy' }).isISO8601(),
  body('endDate').optional({ values: 'falsy' }).isISO8601(),
  body('strictAI').optional().isBoolean().toBoolean(),
];

aiRouter.post(
  '/itinerary',
  authenticate,
  itineraryValidators,
  async (req, res) => {
    try {
      if (sendValidationErrors(req, res)) return;

      const { days, error: daysError } = computeTripDays(req.body.startDate, req.body.endDate, req.body.days);
      if (daysError) {
        return res.status(400).json({ success: false, message: daysError });
      }

      const params = { ...req.body, days };
      const { itinerary, usage, isFallback } = await aiService.generateItinerary(params, {
        strictAI: Boolean(req.body.strictAI),
      });

      const saved = await Itinerary.create({
        userId: req.user._id,
        title: itinerary.title,
        summary: itinerary.summary,
        origin: req.body.origin,
        states: [req.body.destination],
        tripType: req.body.tripType,
        accommodationPreference: req.body.accommodationPreference,
        days,
        people: req.body.people || 1,
        budget: { total: req.body.budget, category: req.body.budgetCategory },
        startDate: req.body.startDate ? new Date(req.body.startDate) : undefined,
        endDate: req.body.endDate ? new Date(req.body.endDate) : undefined,
        dayPlans: itinerary.dayPlans,
        costBreakdown: itinerary.costBreakdown,
        budgetAnalysis: itinerary.budgetAnalysis,
        groundedReferences: itinerary.groundedReferences,
        highlights: itinerary.highlights,
        travelTips: itinerary.travelTips,
        packingEssentials: itinerary.packingEssentials,
        bestTimeToVisit: itinerary.bestTimeToVisit,
        isAIGenerated: true,
        aiMeta: { ...usage, isFallback },
        aiPrompt: JSON.stringify(params),
      });

      res.json({
        success: true,
        itinerary,
        savedId: saved._id,
        usage,
        isFallback,
      });
    } catch (err) {
      console.error('AI itinerary error:', err.message);
      const status = [502, 503, 504].includes(err.status) ? err.status : 500;
      res.status(status).json({
        success: false,
        message: status === 504
          ? 'AI request timed out. Please try again.'
          : 'AI unavailable. Please try again in a moment.',
      });
    }
  },
);

aiRouter.post(
  '/regenerate-day',
  authenticate,
  [
    body('tripId').isString().trim().notEmpty().withMessage('Trip ID is required'),
    body('dayNumber').isInt({ min: 1, max: 30 }).toInt(),
    body('instructions').optional().isString().trim().isLength({ max: 500 }),
    body('strictAI').optional().isBoolean().toBoolean(),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    if (!mongoose.isValidObjectId(req.body.tripId)) {
      return res.status(404).json({ success: false, message: 'Trip not found' });
    }

    try {
      const trip = await Itinerary.findOne({ _id: req.body.tripId, userId: req.user._id });
      if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });

      const { dayPlan, usage, isFallback } = await aiService.regenerateDay(
        {
          trip,
          dayNumber: req.body.dayNumber,
          instructions: req.body.instructions,
          budgetCategory: trip.budget?.category || 'mid',
          preferences: req.user.preferences || [],
        },
        { strictAI: Boolean(req.body.strictAI) },
      );

      const plans = Array.isArray(trip.dayPlans) ? [...trip.dayPlans] : [];
      const idx = plans.findIndex((d) => Number(d.day) === Number(req.body.dayNumber));
      if (idx >= 0) plans[idx] = dayPlan;
      else plans.push(dayPlan);
      plans.sort((a, b) => Number(a.day) - Number(b.day));

      const { analyzeBudget } = require('../services/budgetService');
      const { costBreakdown, budgetAnalysis } = analyzeBudget({
        dayPlans: plans,
        costBreakdown: trip.costBreakdown || {},
        availableBudget: trip.budget?.total || 0,
        people: trip.people || 1,
      });

      trip.dayPlans = plans;
      trip.days = Math.max(trip.days || 1, plans.length);
      trip.costBreakdown = costBreakdown;
      trip.budgetAnalysis = budgetAnalysis;
      trip.markModified('dayPlans');
      await trip.save();

      const plain = trip.toObject();
      delete plain.aiPrompt;

      res.json({ success: true, dayPlan, trip: plain, usage, isFallback });
    } catch (err) {
      console.error('Day regeneration failed:', err.message);
      const status = [502, 503, 504].includes(err.status) ? err.status : 500;
      res.status(status).json({ success: false, message: 'Unable to regenerate this day right now.' });
    }
  },
);

aiRouter.post(
  '/chat',
  authenticate,
  [
    body('messages').isArray({ min: 1, max: 20 }),
    body('messages.*.role').isIn(['user', 'assistant']),
    body('messages.*.content').isString().trim().notEmpty().isLength({ max: 4000 }),
    body('context').optional().isObject(),
    body('context.state').optional().isString().trim().isLength({ max: 100 }),
    body('context.destination').optional().isString().trim().isLength({ max: 100 }),
    body('context.startDate').optional({ values: 'falsy' }).isString().trim().isLength({ max: 40 }),
    body('context.endDate').optional({ values: 'falsy' }).isString().trim().isLength({ max: 40 }),
    body('context.budget').optional().isLength({ max: 50 }),
    body('context.itineraryId').optional({ values: 'falsy' }).isString().trim(),
    body('context.preferences').optional().isArray({ max: 20 }),
    body('strictAI').optional().isBoolean().toBoolean(),
  ],
  async (req, res) => {
    try {
      if (sendValidationErrors(req, res)) return;

      const context = { ...(req.body.context || {}) };
      if (!context.preferences?.length && req.user?.preferences?.length) {
        context.preferences = req.user.preferences;
      }

      if (context.itineraryId && mongoose.isValidObjectId(context.itineraryId)) {
        const itinerary = await Itinerary.findOne({ _id: context.itineraryId, userId: req.user._id })
          .select('-aiPrompt')
          .lean();
        if (itinerary) {
          context.itinerary = itinerary;
          if (!context.destination && itinerary.states?.[0]) {
            context.destination = itinerary.states[0];
          }
          if (!context.budget && itinerary.budget?.total) {
            context.budget = itinerary.budget.total;
          }
        }
      }

      const result = await aiService.chatMessage(req.body.messages, context, {
        strictAI: Boolean(req.body.strictAI),
      });
      res.json({
        success: true,
        reply: result.reply,
        groundedReferences: result.groundedReferences,
        usage: result.usage,
        isFallback: result.isFallback,
      });
    } catch (err) {
      const status = [502, 503, 504].includes(err.status) ? err.status : 500;
      res.status(status).json({ success: false, message: 'AI chat unavailable.' });
    }
  },
);

aiRouter.post(
  '/budget',
  [
    body('days').optional().isInt({ min: 1, max: 365 }).toInt(),
    body('people').optional().isInt({ min: 1, max: 100 }).toInt(),
    body('travelMode').optional().isIn(['road', 'train', 'flight', 'flexible']),
    body('budgetCategory').optional().isIn(['budget', 'mid', 'mid-range', 'luxury']),
  ],
  async (req, res) => {
    try {
      if (sendValidationErrors(req, res)) return;
      const category = req.body.budgetCategory === 'mid-range' ? 'mid' : req.body.budgetCategory;
      const mode = req.body.travelMode === 'flexible' ? 'train' : req.body.travelMode;
      const estimate = aiService.estimateBudget({ ...req.body, budgetCategory: category, travelMode: mode });
      res.json({
        success: true,
        estimate: {
          ...estimate,
          destination: req.body.destination,
          days: req.body.days || 1,
          people: req.body.people || 1,
        },
      });
    } catch (err) {
      console.error('Budget estimate failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to estimate this budget.' });
    }
  },
);

aiRouter.post('/itinerary/async', authenticate, itineraryValidators, async (req, res) => {
  try {
    if (sendValidationErrors(req, res)) return;
    const { days, error: daysError } = computeTripDays(req.body.startDate, req.body.endDate, req.body.days);
    if (daysError) {
      return res.status(400).json({ success: false, message: daysError });
    }
    const job = await enqueueItineraryJob({ ...req.body, days }, req.user._id);
    res.status(202).json({ success: true, ...job });
  } catch (err) {
    logger.error({ err: err.message }, 'Failed to enqueue AI itinerary job');
    res.status(500).json({ success: false, message: 'Unable to queue itinerary job.' });
  }
});

aiRouter.get('/jobs/:jobId', authenticate, async (req, res) => {
  try {
    const status = await getItineraryJobStatus(req.params.jobId, req.user._id);
    if (!status) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }
    res.json({ success: true, job: status });
  } catch (err) {
    logger.error({ err: err.message, jobId: req.params.jobId }, 'AI job lookup failed');
    res.status(500).json({ success: false, message: 'Unable to inspect job status.' });
  }
});

aiRouter.get('/usage', authenticate, (req, res) => {
  res.json({ success: true, usage: aiService.getAIUsageStats() });
});

module.exports = aiRouter;
