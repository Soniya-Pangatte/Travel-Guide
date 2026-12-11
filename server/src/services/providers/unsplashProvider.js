const { executeDeduplicatedRequest } = require('./httpUtils');

const BASE_URL = 'https://api.unsplash.com';
const DEFAULT_TIMEOUT_MS = Number(process.env.UNSPLASH_TIMEOUT_MS) || 6000;
const UTM_QUERY = 'utm_source=roveindia&utm_medium=referral';

function isConfigured() {
  return Boolean(process.env.UNSPLASH_ACCESS_KEY && process.env.UNSPLASH_ACCESS_KEY.trim());
}

function appendUtm(url) {
  if (!url) return `https://unsplash.com/?${UTM_QUERY}`;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}${UTM_QUERY}`;
}

function buildRelevanceTokens(targetName = '', extraKeywords = []) {
  const stopWords = new Set(['india', 'indian', 'state', 'city', 'pradesh', 'and', 'the', 'of', 'in', 'island', 'islands']);
  return `${targetName} ${extraKeywords.join(' ')}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3 && !stopWords.has(token));
}

function scorePhotoRelevance(photo, targetName, extraKeywords = []) {
  if (!photo || !photo.urls?.regular) return 0;
  const tokens = buildRelevanceTokens(targetName, extraKeywords);
  const haystack = [
    photo.alt_description,
    photo.description,
    photo.location?.name,
    photo.location?.city,
    photo.location?.country,
    ...(Array.isArray(photo.tags) ? photo.tags.map((t) => t?.title) : []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  let score = 0;
  for (const token of tokens) {
    if (haystack.includes(token)) score += 2;
  }
  if (haystack.includes('india')) score += 1;
  return score;
}

function normalizePhoto(photo, { entityType = 'state', entityId = '', targetName = '', extraKeywords = [] } = {}) {
  if (!photo || !photo.id || !photo.urls?.regular) return null;
  const score = scorePhotoRelevance(photo, targetName, extraKeywords);
  if (targetName && score < 2) {
    // Reject visually appealing photos that fail entity/destination relevance checks
    return null;
  }

  const photographerName = photo.user?.name || photo.user?.username || 'Unsplash Photographer';
  const photographerUrl = appendUtm(photo.user?.links?.html || 'https://unsplash.com');

  return {
    id: photo.id,
    entityType,
    entityId: entityId || photo.id,
    provider: 'unsplash',
    photoReference: photo.id,
    imageUrl: photo.urls.regular,
    downloadLocation: photo.links?.download_location || null,
    relevanceScore: score,
    attribution: [
      {
        displayName: `Photo by ${photographerName} on Unsplash`,
        url: photographerUrl,
        provider: 'unsplash',
      },
    ],
    verified: true,
    lastVerifiedAt: new Date(),
  };
}

async function searchPhotos(query, { entityType = 'state', entityId = '', targetName = '', extraKeywords = [], perPage = 8, orientation = 'landscape' } = {}) {
  if (!isConfigured()) {
    return { configured: false, photos: [] };
  }
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) return { configured: true, photos: [] };

  const key = `unsplash:${cleanQuery.toLowerCase()}:${perPage}:${orientation}`;
  const raw = await executeDeduplicatedRequest(
    key,
    async (http) => {
      const response = await http.get(`${BASE_URL}/search/photos`, {
        timeout: DEFAULT_TIMEOUT_MS,
        params: {
          query: cleanQuery,
          per_page: Math.min(20, Math.max(1, Number(perPage) || 8)),
          orientation,
          content_filter: 'high',
        },
        headers: {
          Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}`,
          'Accept-Version': 'v1',
        },
      });
      return response.data;
    },
    { providerName: 'Unsplash API' },
  );

  const photos = (raw?.results || [])
    .map((item) => normalizePhoto(item, { entityType, entityId, targetName: targetName || cleanQuery, extraKeywords }))
    .filter(Boolean)
    .sort((a, b) => b.relevanceScore - a.relevanceScore);

  return { configured: true, photos };
}

async function triggerDownload(downloadLocation) {
  if (!isConfigured() || !downloadLocation || !/^https:\/\/api\.unsplash\.com\//i.test(downloadLocation)) {
    return false;
  }
  try {
    await executeDeduplicatedRequest(
      `unsplash:dl:${downloadLocation}`,
      async (http) => {
        await http.get(downloadLocation, {
          timeout: DEFAULT_TIMEOUT_MS,
          headers: { Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}` },
        });
      },
      { providerName: 'Unsplash Download Tracking' },
    );
    return true;
  } catch {
    return false;
  }
}

module.exports = {
  appendUtm,
  isConfigured,
  normalizePhoto,
  scorePhotoRelevance,
  searchPhotos,
  triggerDownload,
};
