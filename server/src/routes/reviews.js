const reviewsRouter = require('express').Router();
const mongoose = require('mongoose');
const { body } = require('express-validator');
const { Review, Place, Hotel, Guide } = require('../models');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const { sendValidationErrors, validateObjectId } = require('../utils/validation');
const { pagination } = require('../utils/query');
const { createNotification } = require('../services/notificationService');
const { delByPrefix } = require('../services/cacheService');

const TARGET_MODELS = {
  Place,
  Hotel,
  Guide,
};

async function recalculateTargetRating(targetType, targetId) {
  const Model = TARGET_MODELS[targetType];
  if (!Model) return;

  const stats = await Review.aggregate([
    {
      $match: {
        targetType,
        targetId: new mongoose.Types.ObjectId(String(targetId)),
        status: 'approved',
      },
    },
    {
      $group: {
        _id: null,
        avgRating: { $avg: '$rating' },
        count: { $sum: 1 },
      },
    },
  ]);

  const count = stats[0]?.count || 0;
  const avg = count ? Number(stats[0].avgRating.toFixed(1)) : 0;
  await Model.updateOne({ _id: targetId }, { $set: { rating: avg, reviewCount: count } });
  if (targetType === 'Place') {
    await Promise.all([delByPrefix('places:'), delByPrefix('states:')]);
  } else if (targetType === 'Hotel') {
    await delByPrefix('hotels:');
  }
}

reviewsRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const { targetType = 'Place', targetId, page, limit } = req.query;
    if (!TARGET_MODELS[targetType] || !mongoose.isValidObjectId(targetId)) {
      return res.status(400).json({ success: false, message: 'Valid targetType and targetId are required.' });
    }

    const paging = pagination(page, limit, 10);
    const objectId = new mongoose.Types.ObjectId(String(targetId));

    const filter = req.user?.role === 'admin'
      ? { targetType, targetId: objectId }
      : req.user
        ? {
            targetType,
            targetId: objectId,
            $or: [{ status: 'approved' }, { userId: req.user._id }],
          }
        : { targetType, targetId: objectId, status: 'approved' };

    const [reviews, total, agg] = await Promise.all([
      Review.find(filter)
        .populate('userId', 'name avatar')
        .sort({ createdAt: -1 })
        .skip(paging.skip)
        .limit(paging.limit)
        .lean(),
      Review.countDocuments(filter),
      Review.aggregate([
        { $match: { targetType, targetId: objectId, status: 'approved' } },
        { $group: { _id: null, averageRating: { $avg: '$rating' }, approvedCount: { $sum: 1 } } },
      ]),
    ]);

    const averageRating = agg[0]?.approvedCount ? Number(agg[0].averageRating.toFixed(1)) : 0;
    const approvedCount = agg[0]?.approvedCount || 0;

    res.json({
      success: true,
      reviews,
      total,
      page: paging.page,
      pages: Math.ceil(total / paging.limit),
      summary: { averageRating, approvedCount },
    });
  } catch (err) {
    console.error('Review listing failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load reviews.' });
  }
});

reviewsRouter.post(
  '/',
  authenticate,
  [
    body('targetType').optional().isIn(['Place', 'Hotel', 'Guide']),
    body('targetId').isString().trim().notEmpty().withMessage('Target ID is required'),
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5').toInt(),
    body('title').optional().isString().trim().isLength({ max: 140 }),
    body('comment').isString().trim().isLength({ min: 5, max: 2000 }).withMessage('Review comment must be 5 to 2000 characters'),
    body('photos').optional().isArray({ max: 5 }),
    body('photos.*').isString().trim().isLength({ max: 500 }),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    const targetType = req.body.targetType || 'Place';
    const { targetId, rating, title, comment, photos } = req.body;

    if (!mongoose.isValidObjectId(targetId)) {
      return res.status(404).json({ success: false, message: `${targetType} not found` });
    }

    try {
      const Model = TARGET_MODELS[targetType];
      if (!await Model.exists({ _id: targetId })) {
        return res.status(404).json({ success: false, message: `${targetType} not found` });
      }

      const existing = await Review.findOne({ userId: req.user._id, targetType, targetId });
      if (existing) {
        return res.status(409).json({ success: false, message: 'You have already reviewed this destination.' });
      }

      const review = await Review.create({
        userId: req.user._id,
        targetType,
        targetId,
        rating,
        title,
        comment,
        photos: photos || [],
        status: 'approved',
      });

      await recalculateTargetRating(targetType, targetId);
      const populated = await Review.findById(review._id).populate('userId', 'name avatar').lean();
      res.status(201).json({ success: true, review: populated });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({ success: false, message: 'You have already reviewed this destination.' });
      }
      console.error('Review creation failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to submit review.' });
    }
  },
);

reviewsRouter.patch(
  '/:id',
  authenticate,
  validateObjectId('id', 'Review not found'),
  [
    body('rating').optional().isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5').toInt(),
    body('title').optional().isString().trim().isLength({ max: 140 }),
    body('comment').optional().isString().trim().isLength({ min: 5, max: 2000 }).withMessage('Comment must be 5 to 2000 characters'),
    body('photos').optional().isArray({ max: 5 }),
    body('photos.*').isString().trim().isLength({ max: 500 }),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const review = await Review.findById(req.params.id);
      if (!review) return res.status(404).json({ success: false, message: 'Review not found' });

      if (!review.userId.equals(req.user._id)) {
        return res.status(403).json({ success: false, message: 'You can only edit your own reviews.' });
      }

      const fields = ['rating', 'title', 'comment', 'photos'];
      let changed = false;
      for (const f of fields) {
        if (req.body[f] !== undefined) {
          review[f] = req.body[f];
          changed = true;
        }
      }
      if (!changed) {
        return res.status(400).json({ success: false, message: 'No valid review updates provided.' });
      }

      await review.save();
      await recalculateTargetRating(review.targetType, review.targetId);
      const populated = await Review.findById(review._id).populate('userId', 'name avatar').lean();
      res.json({ success: true, review: populated });
    } catch (err) {
      console.error('Review update failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to update review.' });
    }
  },
);

reviewsRouter.patch(
  '/:id/moderate',
  authenticate,
  requireRole('admin'),
  validateObjectId('id', 'Review not found'),
  [
    body('status').isIn(['approved', 'pending', 'rejected']).withMessage('Invalid moderation status'),
    body('moderationNote').optional().isString().trim().isLength({ max: 400 }),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const review = await Review.findById(req.params.id);
      if (!review) return res.status(404).json({ success: false, message: 'Review not found' });

      review.status = req.body.status;
      if (req.body.moderationNote !== undefined) review.moderationNote = req.body.moderationNote;
      review.moderatedBy = req.user._id;
      await review.save();
      await recalculateTargetRating(review.targetType, review.targetId);

      await createNotification({
        userId: review.userId,
        type: 'review_moderation',
        title: `Review ${review.status}`,
        message: review.moderationNote
          ? `Your review status is now ${review.status}: ${review.moderationNote}`
          : `Your review status was updated to ${review.status}.`,
        link: review.targetType === 'Place' ? `/places/${review.targetId}` : `/hotels/${review.targetId}`,
      });

      res.json({ success: true, review });
    } catch (err) {
      console.error('Review moderation failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to moderate review.' });
    }
  },
);

reviewsRouter.post(
  '/:id/report',
  authenticate,
  validateObjectId('id', 'Review not found'),
  [
    body('reason').isString().trim().isLength({ min: 4, max: 300 }).withMessage('Report reason must be 4 to 300 characters'),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const review = await Review.findById(req.params.id);
      if (!review) return res.status(404).json({ success: false, message: 'Review not found' });

      if (review.userId.equals(req.user._id)) {
        return res.status(400).json({ success: false, message: 'You cannot report your own review.' });
      }

      const alreadyReported = (review.reports || []).some((r) => r.userId.equals(req.user._id));
      if (alreadyReported) {
        return res.status(409).json({ success: false, message: 'You have already reported this review.' });
      }

      review.reports.push({ userId: req.user._id, reason: req.body.reason });
      review.reportedCount = review.reports.length;
      review.reportStatus = 'reported';
      await review.save();

      res.json({
        success: true,
        message: 'Review reported for moderator inspection.',
        reportedCount: review.reportedCount,
      });
    } catch (err) {
      console.error('Review report failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to report review.' });
    }
  },
);

reviewsRouter.delete('/:id', authenticate, validateObjectId('id', 'Review not found'), async (req, res) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) return res.status(404).json({ success: false, message: 'Review not found' });

    const isOwner = review.userId.equals(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'You can only delete your own reviews.' });
    }

    const { targetType, targetId } = review;
    await review.deleteOne();
    await recalculateTargetRating(targetType, targetId);
    res.json({ success: true, deletedId: req.params.id });
  } catch (err) {
    console.error('Review delete failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to delete review.' });
  }
});

reviewsRouter.recalculateTargetRating = recalculateTargetRating;
module.exports = reviewsRouter;
