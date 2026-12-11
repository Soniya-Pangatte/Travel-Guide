// ═══════════════════════════════════════════════════
// server/src/routes/guides.js
// ═══════════════════════════════════════════════════
const guidesRouter = require('express').Router();
const { body } = require('express-validator');
const { Guide, State, User } = require('../models');
const { authenticate } = require('../middleware/auth');
const { sendValidationErrors, validateObjectId } = require('../utils/validation');
const { escapeRegex, pagination } = require('../utils/query');

guidesRouter.get('/facets', async (req, res) => {
  try {
    const [serviceTypes, languages] = await Promise.all([
      Guide.distinct('serviceType', { isVerified: true }),
      Guide.distinct('languages', { isVerified: true }),
    ]);
    res.json({
      success: true,
      serviceTypes: serviceTypes.filter(Boolean).sort(),
      languages: languages.filter(Boolean).sort(),
    });
  } catch (err) {
    console.error('Guide facets failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load guide filters.' });
  }
});

guidesRouter.get('/', async (req, res) => {
  try {
    const { state, serviceType, language, minPrice, maxPrice, sort = 'recommended', q: searchQuery, search, page, limit } = req.query;
    const paging = pagination(page, limit, 12);
    const q = { isVerified: true };
    if (state) q.stateSlug = state;
    if (serviceType) q.serviceType = serviceType;
    if (language) q.languages = language;
    if (minPrice || maxPrice) {
      q.pricePerDay = {};
      if (minPrice) {
        const value = Number(minPrice);
        if (!Number.isFinite(value) || value < 0) return res.status(400).json({ success: false, message: 'Invalid minimum price.' });
        q.pricePerDay.$gte = value;
      }
      if (maxPrice) {
        const value = Number(maxPrice);
        if (!Number.isFinite(value) || value < 0) return res.status(400).json({ success: false, message: 'Invalid maximum price.' });
        q.pricePerDay.$lte = value;
      }
    }

    const rawSearch = typeof searchQuery === 'string' ? searchQuery : typeof search === 'string' ? search : '';
    const textSearch = rawSearch.trim();
    if (textSearch) {
      const regex = escapeRegex(textSearch);
      const matchingUsers = await User.find({ name: { $regex: regex, $options: 'i' } }).distinct('_id');
      q.$or = [
        { city: { $regex: regex, $options: 'i' } },
        { stateSlug: { $regex: regex, $options: 'i' } },
        { serviceType: { $regex: regex, $options: 'i' } },
        { bio: { $regex: regex, $options: 'i' } },
        { languages: { $regex: regex, $options: 'i' } },
        ...(matchingUsers.length ? [{ userId: { $in: matchingUsers } }] : []),
      ];
    }

    const sortSpec = sort === 'price_asc'
      ? { pricePerDay: 1, rating: -1 }
      : sort === 'price_desc'
        ? { pricePerDay: -1, rating: -1 }
        : sort === 'rating'
          ? { rating: -1, isPremium: -1 }
          : { isPremium: -1, rating: -1 };

    const [guides, total] = await Promise.all([
      Guide.find(q).populate('userId', 'name avatar').sort(sortSpec).skip(paging.skip).limit(paging.limit).lean(),
      Guide.countDocuments(q),
    ]);
    res.json({ success: true, guides, total, page: paging.page, pages: Math.ceil(total / paging.limit) });
  } catch (err) {
    console.error('Guide listing failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load guides.' });
  }
});

guidesRouter.get('/me', authenticate, async (req, res) => {
  try {
    const guide = await Guide.findOne({ userId: req.user._id }).populate('userId', 'name email role avatar').lean();
    res.json({ success: true, guide: guide || null });
  } catch (err) {
    console.error('Guide profile lookup failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load your guide application.' });
  }
});

guidesRouter.get('/:id', validateObjectId('id', 'Guide not found'), async (req, res) => {
  try {
    const guide = await Guide.findOne({ _id: req.params.id, isVerified: true }).populate('userId', 'name avatar').lean();
    if (!guide) return res.status(404).json({ success: false, message: 'Guide not found' });
    res.json({ success: true, guide });
  } catch (err) {
    console.error('Guide detail failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load this guide.' });
  }
});

guidesRouter.post(
  '/register',
  authenticate,
  [
    body('stateSlug').isString().trim().notEmpty().withMessage('State is required').isLength({ max: 100 }),
    body('city').isString().trim().notEmpty().withMessage('City is required').isLength({ max: 100 }),
    body('serviceType').isString().trim().notEmpty().withMessage('Service type is required').isLength({ max: 80 }),
    body('languages').optional().isArray({ max: 20 }),
    body('languages.*').isString().trim().notEmpty().isLength({ max: 40 }),
    body('pricePerDay').isFloat({ min: 0, max: 10000000 }).withMessage('Valid daily rate is required').toFloat(),
    body('bio').isString().trim().notEmpty().withMessage('Bio is required').isLength({ max: 2000 }),
    body('profileUrl').optional({ values: 'falsy' }).isURL({ protocols: ['http', 'https'], require_protocol: true }).isLength({ max: 2048 }),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const stateExists = await State.exists({ slug: req.body.stateSlug });
      if (!stateExists) {
        return res.status(400).json({ success: false, message: 'Please select a valid Indian state.' });
      }
      const exists = await Guide.findOne({ userId: req.user._id });
      if (exists) return res.status(409).json({ success: false, message: 'Already registered' });
      const fields = ['stateSlug', 'city', 'serviceType', 'languages', 'pricePerDay', 'bio', 'profileUrl'];
      const profile = Object.fromEntries(Object.entries(req.body).filter(([key]) => fields.includes(key)));
      const guide = await Guide.create({
        ...profile,
        userId: req.user._id,
        status: 'pending',
        isVerified: false,
      });
      res.status(201).json({ success: true, guide });
    } catch (err) {
      if (err.code === 11000) return res.status(409).json({ success: false, message: 'Already registered' });
      console.error('Guide registration failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to register as a guide.' });
    }
  },
);

guidesRouter.patch(
  '/me',
  authenticate,
  [
    body('stateSlug').optional().isString().trim().notEmpty().isLength({ max: 100 }),
    body('city').optional().isString().trim().notEmpty().isLength({ max: 100 }),
    body('serviceType').optional().isString().trim().notEmpty().isLength({ max: 80 }),
    body('languages').optional().isArray({ max: 20 }),
    body('languages.*').isString().trim().notEmpty().isLength({ max: 40 }),
    body('pricePerDay').optional().isFloat({ min: 0, max: 10000000 }).toFloat(),
    body('bio').optional().isString().trim().notEmpty().isLength({ max: 2000 }),
    body('profileUrl').optional({ values: 'falsy' }).isURL({ protocols: ['http', 'https'], require_protocol: true }).isLength({ max: 2048 }),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const guide = await Guide.findOne({ userId: req.user._id });
      if (!guide) return res.status(404).json({ success: false, message: 'Guide application not found' });

      if (req.body.stateSlug && !await State.exists({ slug: req.body.stateSlug })) {
        return res.status(400).json({ success: false, message: 'Please select a valid Indian state.' });
      }

      const fields = ['stateSlug', 'city', 'serviceType', 'languages', 'pricePerDay', 'bio', 'profileUrl'];
      const updates = Object.fromEntries(Object.entries(req.body).filter(([key]) => fields.includes(key)));
      if (!Object.keys(updates).length) {
        return res.status(400).json({ success: false, message: 'No valid guide fields provided.' });
      }

      Object.assign(guide, updates);
      if (guide.status === 'rejected') {
        guide.status = 'pending';
        guide.rejectionReason = undefined;
      }
      await guide.save();
      res.json({ success: true, guide });
    } catch (err) {
      console.error('Guide self-update failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to update guide profile.' });
    }
  },
);

module.exports = guidesRouter;
