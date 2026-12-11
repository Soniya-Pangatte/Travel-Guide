const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const mongoose = require('mongoose');
const { TravelPhoto, Place, Hotel } = require('../models');
const { authenticate } = require('../middleware/auth');
const { validateObjectId } = require('../utils/validation');

const uploadsRouter = express.Router();

const UPLOAD_DIR = path.join(__dirname, '../../uploads/photos');
const MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
const TARGET_MODELS = { Place, Hotel };

function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89
    && buffer[1] === 0x50
    && buffer[2] === 0x4e
    && buffer[3] === 0x47
    && buffer[4] === 0x0d
    && buffer[5] === 0x0a
    && buffer[6] === 0x1a
    && buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: 'png' };
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF'
    && buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', ext: 'webp' };
  }
  return null;
}

uploadsRouter.get('/photos', async (req, res) => {
  try {
    const { targetType = 'Place', targetId, limit = 24 } = req.query;
    if (!TARGET_MODELS[targetType] || !mongoose.isValidObjectId(targetId)) {
      return res.status(400).json({ success: false, message: 'Valid targetType and targetId are required.' });
    }
    const capped = Math.min(50, Math.max(1, Number(limit) || 24));
    const photos = await TravelPhoto.find({ targetType, targetId })
      .populate('userId', 'name avatar')
      .sort({ createdAt: -1 })
      .limit(capped)
      .lean();
    res.json({ success: true, photos });
  } catch (err) {
    console.error('Photo listing failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load destination photos.' });
  }
});

uploadsRouter.post(
  '/photo',
  authenticate,
  express.raw({ type: '*/*', limit: MAX_SIZE_BYTES + 1024 }),
  async (req, res) => {
    try {
      const targetType = String(req.query.targetType || 'Place');
      const targetId = String(req.query.targetId || '');
      const caption = typeof req.query.caption === 'string' ? req.query.caption.trim().slice(0, 240) : '';

      if (!TARGET_MODELS[targetType] || !mongoose.isValidObjectId(targetId)) {
        return res.status(400).json({ success: false, message: 'Valid targetType (Place/Hotel) and targetId are required.' });
      }
      if (!await TARGET_MODELS[targetType].exists({ _id: targetId })) {
        return res.status(404).json({ success: false, message: `${targetType} not found` });
      }

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        return res.status(400).json({ success: false, message: 'Image file data is required.' });
      }
      if (req.body.length > MAX_SIZE_BYTES) {
        return res.status(413).json({ success: false, message: 'Image must be 2 MB or smaller.' });
      }

      const detected = detectImageType(req.body);
      if (!detected) {
        return res.status(400).json({ success: false, message: 'Only valid JPEG, PNG, or WebP images are allowed.' });
      }

      const maxPerUser = Number(process.env.MAX_PHOTOS_PER_USER) || 20;
      const maxPerTarget = Number(process.env.MAX_PHOTOS_PER_TARGET) || 5;

      const [userTotal, userTargetTotal] = await Promise.all([
        TravelPhoto.countDocuments({ userId: req.user._id }),
        TravelPhoto.countDocuments({ userId: req.user._id, targetType, targetId }),
      ]);

      if (userTotal >= maxPerUser) {
        return res.status(429).json({ success: false, message: `Upload limit reached (max ${maxPerUser} photos per account).` });
      }
      if (userTargetTotal >= maxPerTarget) {
        return res.status(429).json({ success: false, message: `You can upload at most ${maxPerTarget} photos for this location.` });
      }

      await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });
      const filename = `${crypto.randomUUID()}.${detected.ext}`;
      const diskPath = path.join(UPLOAD_DIR, filename);
      await fs.promises.writeFile(diskPath, req.body);

      const photo = await TravelPhoto.create({
        userId: req.user._id,
        targetType,
        targetId,
        url: `/uploads/photos/${filename}`,
        filename,
        mimeType: detected.mimeType,
        sizeBytes: req.body.length,
        caption,
      });

      const populated = await TravelPhoto.findById(photo._id).populate('userId', 'name avatar').lean();
      res.status(201).json({ success: true, photo: populated });
    } catch (err) {
      console.error('Photo upload failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to upload photo right now.' });
    }
  },
);

uploadsRouter.delete('/photos/:id', authenticate, validateObjectId('id', 'Photo not found'), async (req, res) => {
  try {
    const photo = await TravelPhoto.findById(req.params.id);
    if (!photo) return res.status(404).json({ success: false, message: 'Photo not found' });

    const isOwner = photo.userId.equals(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'You can only delete your own photos.' });
    }

    const diskPath = path.join(UPLOAD_DIR, path.basename(photo.filename));
    await photo.deleteOne();
    await fs.promises.unlink(diskPath).catch(() => {});

    res.json({ success: true, deletedId: req.params.id });
  } catch (err) {
    console.error('Photo delete failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to delete photo.' });
  }
});

module.exports = uploadsRouter;
