const { Notification, Itinerary } = require('../models');
const { weatherCache } = require('./cacheService');

async function createNotification({ userId, type, title, message, link = '', dedupeKey = '', meta = null }) {
  if (!userId || !type || !title || !message) return null;

  if (dedupeKey) {
    const existing = await Notification.findOne({ userId, dedupeKey }).lean();
    if (existing) return existing;
  }

  return Notification.create({
    userId,
    type,
    title: String(title).slice(0, 140),
    message: String(message).slice(0, 500),
    link: String(link || '').slice(0, 240),
    dedupeKey: dedupeKey || undefined,
    meta: meta || undefined,
  });
}

async function syncUserRemindersAndWeatherAlerts(userId) {
  const now = new Date();
  const sevenDaysAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const upcomingTrips = await Itinerary.find({
    userId,
    status: { $in: ['planned', 'ongoing'] },
    startDate: { $gte: now, $lte: sevenDaysAhead },
  })
    .select('title states startDate')
    .lean();

  for (const trip of upcomingTrips) {
    const dayKey = new Date(trip.startDate).toISOString().slice(0, 10);
    const dest = trip.states?.[0] || 'India';

    await createNotification({
      userId,
      type: 'itinerary_reminder',
      title: `Upcoming trip: ${trip.title || dest}`,
      message: `Your trip to ${dest} begins on ${dayKey}. Review your itinerary and packing notes.`,
      link: `/trips/${trip._id}`,
      dedupeKey: `reminder:${trip._id}:${dayKey}`,
    });

    // Generate weather alerts only when real cached weather data exists
    const cachedWeather = weatherCache.get(String(dest).toLowerCase());
    if (cachedWeather) {
      const desc = String(cachedWeather.description || '').toLowerCase();
      const severe = cachedWeather.temp >= 40
        || cachedWeather.wind >= 12
        || desc.includes('thunderstorm')
        || desc.includes('heavy rain');

      if (severe) {
        await createNotification({
          userId,
          type: 'weather_alert',
          title: `Weather alert for ${cachedWeather.city}`,
          message: `Current forecast in ${cachedWeather.city}: ${Math.round(cachedWeather.temp)}°C, ${cachedWeather.description} (wind ${cachedWeather.wind} m/s).`,
          link: `/trips/${trip._id}`,
          dedupeKey: `weather:${cachedWeather.city.toLowerCase()}:${new Date().toISOString().slice(0, 10)}`,
        });
      }
    }
  }
}

module.exports = {
  createNotification,
  syncUserRemindersAndWeatherAlerts,
};
