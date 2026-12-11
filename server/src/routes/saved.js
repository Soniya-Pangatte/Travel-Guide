const savedRouter = require('express').Router();
const mongoose = require('mongoose');
const { User, Place, Hotel, Guide } = require('../models');
const { authenticate } = require('../middleware/auth');

const resources = {
  places: { field: 'savedPlaces', model: Place },
  hotels: { field: 'savedHotels', model: Hotel },
  guides: { field: 'savedGuides', model: Guide },
};

savedRouter.get('/', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('savedPlaces')
      .populate('savedHotels')
      .populate({ path: 'savedGuides', populate: { path: 'userId', select: 'name avatar' } })
      .lean();

    res.json({
      success: true,
      saved: {
        places: (user?.savedPlaces || []).filter(Boolean),
        hotels: (user?.savedHotels || []).filter(Boolean),
        guides: (user?.savedGuides || []).filter(Boolean),
      },
    });
  } catch {
    res.status(500).json({ success: false, message: 'Unable to load saved items.' });
  }
});

savedRouter.put('/:type/:id', authenticate, async (req, res) => {
  const resource = resources[req.params.type];
  if (!resource || !mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Saved item not found' });
  }

  try {
    if (!await resource.model.exists({ _id: req.params.id })) {
      return res.status(404).json({ success: false, message: 'Saved item not found' });
    }
    await User.updateOne(
      { _id: req.user._id },
      { $addToSet: { [resource.field]: req.params.id } },
    );
    res.json({ success: true, saved: true, type: req.params.type, id: req.params.id });
  } catch {
    res.status(500).json({ success: false, message: 'Unable to save this item.' });
  }
});

savedRouter.delete('/:type/:id', authenticate, async (req, res) => {
  const resource = resources[req.params.type];
  if (!resource || !mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Saved item not found' });
  }

  try {
    await User.updateOne(
      { _id: req.user._id },
      { $pull: { [resource.field]: req.params.id } },
    );
    res.json({ success: true, saved: false, type: req.params.type, id: req.params.id });
  } catch {
    res.status(500).json({ success: false, message: 'Unable to remove this saved item.' });
  }
});

module.exports = savedRouter;