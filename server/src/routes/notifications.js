const notificationsRouter = require('express').Router();
const { Notification } = require('../models');
const { authenticate } = require('../middleware/auth');
const { validateObjectId } = require('../utils/validation');
const { syncUserRemindersAndWeatherAlerts } = require('../services/notificationService');

notificationsRouter.get('/', authenticate, async (req, res) => {
  try {
    await syncUserRemindersAndWeatherAlerts(req.user._id);
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
      Notification.countDocuments({ userId: req.user._id, isRead: false }),
    ]);

    res.json({ success: true, notifications, unreadCount });
  } catch (err) {
    console.error('Notifications fetch failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to load notifications.' });
  }
});

notificationsRouter.patch('/read-all', authenticate, async (req, res) => {
  try {
    await Notification.updateMany(
      { userId: req.user._id, isRead: false },
      { $set: { isRead: true } },
    );
    res.json({ success: true, unreadCount: 0 });
  } catch (err) {
    console.error('Mark all notifications read failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to update notifications.' });
  }
});

notificationsRouter.patch('/:id/read', authenticate, validateObjectId('id', 'Notification not found'), async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: { isRead: true } },
      { new: true },
    ).lean();
    if (!notification) return res.status(404).json({ success: false, message: 'Notification not found' });
    res.json({ success: true, notification });
  } catch (err) {
    console.error('Mark notification read failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to update notification.' });
  }
});

notificationsRouter.delete('/:id', authenticate, validateObjectId('id', 'Notification not found'), async (req, res) => {
  try {
    const deleted = await Notification.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!deleted) return res.status(404).json({ success: false, message: 'Notification not found' });
    res.json({ success: true, deletedId: req.params.id });
  } catch (err) {
    console.error('Delete notification failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to delete notification.' });
  }
});

module.exports = notificationsRouter;
