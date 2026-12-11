// ═══════════════════════════════════════════════════
// server/src/routes/weather.js
// ═══════════════════════════════════════════════════
const weatherRouter = require('express').Router();
const axios = require('axios');
const { weatherCache } = require('../services/cacheService');
const { logger } = require('../utils/logger');

const WEATHER_TTL_MS = 20 * 60 * 1000;
let httpClient = null;

weatherRouter.setHttpClientForTest = (client) => {
  httpClient = client;
};

function getHttp() {
  return httpClient || axios;
}

weatherRouter.get('/', async (req, res) => {
  try {
    const rawCity = typeof req.query.city === 'string' ? req.query.city.trim() : '';
    if (!rawCity || rawCity.length > 100) {
      return res.status(400).json({ success: false, message: 'Valid city parameter is required' });
    }

    const cacheKey = rawCity.toLowerCase();
    const cachedWeather = weatherCache.get(cacheKey);
    if (cachedWeather) {
      return res.json({ success: true, weather: cachedWeather, cached: true });
    }

    const key = process.env.OPENWEATHER_API_KEY;
    if (!key) {
      return res.status(503).json({ success: false, message: 'Weather service is not configured.' });
    }

    const client = getHttp();
    const [cur, fore] = await Promise.all([
      client.get(`https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(rawCity)},IN&appid=${key}&units=metric`, { timeout: 6000 }),
      client.get(`https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(rawCity)},IN&appid=${key}&units=metric&cnt=40`, { timeout: 6000 }),
    ]);

    const c = cur.data;
    const days = [];
    const seen = new Set();
    for (const item of fore.data?.list || []) {
      const d = item.dt_txt?.split(' ')[0];
      if (d && !seen.has(d) && days.length < 5) {
        seen.add(d);
        days.push({
          date: d,
          tempMin: item.main.temp_min,
          tempMax: item.main.temp_max,
          description: item.weather?.[0]?.description || '',
          icon: item.weather?.[0]?.icon || '',
          humidity: item.main.humidity,
        });
      }
    }

    const weather = {
      city: c.name || rawCity,
      temp: c.main.temp,
      feelsLike: c.main.feels_like,
      humidity: c.main.humidity,
      description: c.weather?.[0]?.description || '',
      icon: c.weather?.[0]?.icon || '',
      wind: c.wind?.speed ?? 0,
      forecast: days,
    };

    weatherCache.set(cacheKey, weather, WEATHER_TTL_MS);
    res.json({ success: true, weather, cached: false });
  } catch (err) {
    if (err.response?.status === 404) {
      return res.status(404).json({ success: false, message: 'City not found' });
    }
    if (err.code === 'ECONNABORTED' || err.response?.status === 429) {
      return res.status(503).json({ success: false, message: 'Weather service temporarily unavailable.' });
    }
    logger.error({ requestId: req.requestId, city: req.query.city, status: err.response?.status, err: err.message }, 'Weather request failed');
    res.status(502).json({ success: false, message: 'Weather service error' });
  }
});

module.exports = weatherRouter;
