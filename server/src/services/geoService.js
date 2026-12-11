const mongoose = require('mongoose');
const { Place, Hotel } = require('../models');
const { routeCache } = require('./cacheService');

const ROUTE_LIMITATION = 'Route distance and travel duration are estimates from OpenStreetMap/OSRM (or straight-line fallback) and do not reflect live traffic, road closures, or public transit availability.';
const OSRM_BASE_URL = process.env.OSRM_BASE_URL || 'https://router.project-osrm.org';
const OSRM_TIMEOUT_MS = Number(process.env.OSRM_TIMEOUT_MS) || 5000;

let fetchImplementation = null;
function setFetchForTest(fn) {
  fetchImplementation = fn;
}

function getFetch() {
  return fetchImplementation || global.fetch;
}

function isValidCoordinatePair(lat, lng) {
  if (lat === null || lat === undefined || lng === null || lng === undefined) return false;
  if (typeof lat === 'boolean' || typeof lng === 'boolean') return false;
  if (typeof lat === 'string' && lat.trim() === '') return false;
  if (typeof lng === 'string' && lng.trim() === '') return false;
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return false;
  if (latitude === 0 && longitude === 0) return false;
  return true;
}

function haversineDistanceKm(a, b) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

async function findNearbyDocuments(Model, { lat, lng, radiusKm = 30, query = {}, limit = 20, excludeId = '' }) {
  const latitude = Number(lat);
  const longitude = Number(lng);
  const maxDistance = Math.min(500, Math.max(1, Number(radiusKm) || 30)) * 1000;
  const cappedLimit = Math.min(100, Math.max(1, Number(limit) || 20));

  const matchQuery = { ...query };
  if (excludeId && mongoose.isValidObjectId(excludeId)) {
    matchQuery._id = { $ne: new mongoose.Types.ObjectId(excludeId) };
  }

  const pipeline = [
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [longitude, latitude] },
        distanceField: 'distanceMeters',
        maxDistance,
        spherical: true,
        query: matchQuery,
      },
    },
    {
      $addFields: {
        distanceKm: { $round: [{ $divide: ['$distanceMeters', 1000] }, 2] },
      },
    },
    { $limit: cappedLimit },
  ];

  return Model.aggregate(pipeline);
}

async function findNearbyPlaces(options) {
  return findNearbyDocuments(Place, options);
}

async function findNearbyHotels(options) {
  return findNearbyDocuments(Hotel, options);
}

function buildHaversineRoute(waypoints, profile = 'driving') {
  const speedKmh = profile === 'walking' ? 4.5 : profile === 'cycling' ? 15 : 45;
  const roadMultiplier = profile === 'walking' ? 1.15 : 1.25;
  const legs = [];
  let totalDistanceKm = 0;
  let totalDurationMinutes = 0;

  for (let i = 0; i < waypoints.length - 1; i += 1) {
    const from = waypoints[i];
    const to = waypoints[i + 1];
    const straightKm = haversineDistanceKm(from, to);
    const estKm = Number((straightKm * roadMultiplier).toFixed(2));
    const estMins = Math.max(1, Math.round((estKm / speedKmh) * 60));
    totalDistanceKm += estKm;
    totalDurationMinutes += estMins;
    legs.push({
      from: from.name || `Stop ${i + 1}`,
      to: to.name || `Stop ${i + 2}`,
      distanceKm: estKm,
      durationMinutes: estMins,
    });
  }

  return {
    provider: 'haversine-fallback',
    profile,
    isEstimated: true,
    limitation: ROUTE_LIMITATION,
    totalDistanceKm: Number(totalDistanceKm.toFixed(2)),
    totalDurationMinutes,
    geometry: {
      type: 'LineString',
      coordinates: waypoints.map((w) => [Number(w.lng), Number(w.lat)]),
    },
    legs,
  };
}

async function planRoute(waypoints = [], profile = 'driving') {
  const cleanWaypoints = waypoints.map((w, idx) => ({
    name: String(w.name || `Stop ${idx + 1}`).slice(0, 120),
    lat: Number(w.lat),
    lng: Number(w.lng),
  }));

  const cacheKey = `${profile}:${cleanWaypoints.map((w) => `${w.lat.toFixed(4)},${w.lng.toFixed(4)}`).join(';')}`;
  const cached = routeCache.get(cacheKey);
  if (cached) return { ...cached, cached: true };

  const coordString = cleanWaypoints.map((w) => `${w.lng},${w.lat}`).join(';');
  const osrmProfile = profile === 'walking' ? 'foot' : profile === 'cycling' ? 'bike' : 'driving';
  const url = `${OSRM_BASE_URL}/route/v1/${osrmProfile}/${coordString}?overview=full&geometries=geojson`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OSRM_TIMEOUT_MS);

  try {
    const res = await getFetch()(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
    const data = await res.json();
    const route = data?.routes?.[0];
    if (data?.code !== 'Ok' || !route || !Array.isArray(route.geometry?.coordinates)) {
      throw new Error('OSRM returned no route');
    }

    const legs = (route.legs || []).map((leg, i) => ({
      from: cleanWaypoints[i]?.name || `Stop ${i + 1}`,
      to: cleanWaypoints[i + 1]?.name || `Stop ${i + 2}`,
      distanceKm: Number(((leg.distance || 0) / 1000).toFixed(2)),
      durationMinutes: Math.max(1, Math.round((leg.duration || 0) / 60)),
    }));

    const result = {
      provider: 'osrm-public',
      profile,
      isEstimated: true,
      limitation: ROUTE_LIMITATION,
      totalDistanceKm: Number(((route.distance || 0) / 1000).toFixed(2)),
      totalDurationMinutes: Math.max(1, Math.round((route.duration || 0) / 60)),
      geometry: route.geometry,
      legs,
      cached: false,
    };
    routeCache.set(cacheKey, result, 30 * 60 * 1000);
    return result;
  } catch {
    clearTimeout(timer);
    const fallback = buildHaversineRoute(cleanWaypoints, profile);
    routeCache.set(cacheKey, fallback, 10 * 60 * 1000);
    return { ...fallback, cached: false };
  }
}

module.exports = {
  ROUTE_LIMITATION,
  isValidCoordinatePair,
  haversineDistanceKm,
  findNearbyPlaces,
  findNearbyHotels,
  buildHaversineRoute,
  planRoute,
  setFetchForTest,
};
