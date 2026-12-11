const { State, Place, Hotel } = require('../models');
const { delByPrefix } = require('./cacheService');
const { logger } = require('../utils/logger');
const {
  googlePlacesProvider,
  openTripMapProvider,
  unsplashProvider,
} = require('./providers');

/**
 * Persist storable provider metadata for a state cover photo (Unsplash permits hotlinking URLs & attribution).
 */
async function syncStateEditorialPhoto(stateDoc) {
  if (!unsplashProvider.isConfigured() || !stateDoc?.name) return { updated: false, reason: 'unconfigured' };
  const query = `${stateDoc.name} ${(stateDoc.topTags || []).slice(0, 2).join(' ')} India`;
  const result = await unsplashProvider.searchPhotos(query, {
    entityType: 'state',
    entityId: stateDoc.slug,
    targetName: stateDoc.name,
    extraKeywords: [...(stateDoc.topTags || []), ...(stateDoc.popularCities || []), stateDoc.capital],
    perPage: 6,
  });
  const top = result.photos?.[0];
  if (!top) return { updated: false, reason: 'no_relevant_match' };

  const now = new Date();
  await State.updateOne(
    { _id: stateDoc._id },
    {
      $set: {
        coverImage: top.imageUrl,
        imageAttribution: top.attribution?.[0] || null,
        media: result.photos.slice(0, 3).map((p) => ({
          entityType: 'state',
          entityId: stateDoc.slug,
          provider: 'unsplash',
          photoReference: p.photoReference,
          imageUrl: p.imageUrl,
          attribution: p.attribution,
          verified: true,
          lastVerifiedAt: now,
        })),
        providerSource: 'unsplash',
        'providerIds.unsplashId': top.photoReference,
        dataStatus: 'synced_provider',
        lastFetchedAt: now,
        lastVerifiedAt: now,
      },
    },
  );
  await delByPrefix('states:');
  return { updated: true, imageUrl: top.imageUrl };
}

/**
 * Sync non-prohibited destination metadata by stable provider IDs without touching user/trip collections.
 * Google Places photo URIs are NOT permanently stored (fetched dynamically on demand via photoReference / proxy).
 */
async function syncAttractionsForState(stateSlug, { limit = 6 } = {}) {
  const state = await State.findOne({ slug: stateSlug }).lean();
  if (!state) return { synced: 0, stateSlug, reason: 'state_not_found' };

  const now = new Date();
  let synced = 0;

  if (googlePlacesProvider.isConfigured()) {
    const search = await googlePlacesProvider.textSearch(
      `top tourist attractions in ${state.capital || state.name}, ${state.name}, India`,
      {
        lat: state.coordinates?.lat,
        lng: state.coordinates?.lng,
        maxResultCount: limit,
        entityType: 'destination',
      },
    );

    for (const item of search.places || []) {
      const existing = await Place.findOne({
        $or: [
          { 'providerIds.googlePlaceId': item.providerId },
          { stateSlug: state.slug, name: item.name },
        ],
      }).lean();

      const updateFields = {
        stateSlug: state.slug,
        cityName: existing?.cityName || state.capital || '',
        address: item.address || existing?.address || '',
        description: item.description || existing?.description || `Tourist attraction in ${state.name}.`,
        location: item.location,
        rating: item.rating || existing?.rating || 0,
        reviewCount: item.reviewCount || existing?.reviewCount || 0,
        openingHours: item.openingHours || existing?.openingHours || null,
        mapsUrl: item.mapsUrl,
        providerSource: 'google_places',
        'providerIds.googlePlaceId': item.providerId,
        // Respect Google Places policy: do not persist temporary media binary URIs permanently
        dataStatus: 'synced_provider',
        lastFetchedAt: now,
        lastVerifiedAt: now,
      };

      if (existing) {
        await Place.updateOne({ _id: existing._id }, { $set: updateFields });
      } else {
        await Place.create({
          name: item.name,
          type: 'Heritage',
          ...updateFields,
        });
      }
      synced += 1;
    }
  } else if (openTripMapProvider.isConfigured() && state.coordinates?.lat && state.coordinates?.lng) {
    const otm = await openTripMapProvider.searchAttractions({
      lat: state.coordinates.lat,
      lng: state.coordinates.lng,
      limit,
    });
    for (const item of otm.places || []) {
      const existing = await Place.findOne({
        $or: [
          { 'providerIds.openTripMapXid': item.providerId },
          { stateSlug: state.slug, name: item.name },
        ],
      }).lean();

      const updateFields = {
        stateSlug: state.slug,
        cityName: item.cityName || existing?.cityName || state.capital || '',
        address: item.address || existing?.address || '',
        description: item.description || existing?.description || `Attraction in ${state.name}.`,
        location: item.location,
        mapsUrl: item.mapsUrl,
        images: item.images?.length ? item.images : (existing?.images || []),
        imageAttributions: item.imageAttributions?.length ? item.imageAttributions : (existing?.imageAttributions || []),
        providerSource: 'opentripmap',
        'providerIds.openTripMapXid': item.providerId,
        dataStatus: 'synced_provider',
        lastFetchedAt: now,
        lastVerifiedAt: now,
      };

      if (existing) {
        await Place.updateOne({ _id: existing._id }, { $set: updateFields });
      } else {
        await Place.create({
          name: item.name,
          type: 'Heritage',
          ...updateFields,
        });
      }
      synced += 1;
    }
  }

  if (synced > 0) {
    await delByPrefix('places:');
  }
  return { synced, stateSlug };
}

let syncTimer = null;

function startScheduledSync() {
  if (process.env.ENABLE_PROVIDER_SYNC !== 'true' || syncTimer) return null;
  const intervalMs = Math.max(60 * 60 * 1000, Number(process.env.PROVIDER_SYNC_INTERVAL_MS) || 12 * 60 * 60 * 1000);
  syncTimer = setInterval(async () => {
    try {
      const featuredStates = await State.find({ featured: true }).limit(5).lean();
      for (const state of featuredStates) {
        await syncStateEditorialPhoto(state).catch(() => {});
      }
    } catch (err) {
      logger.warn({ err: err.message }, 'Scheduled provider sync cycle skipped');
    }
  }, intervalMs);
  if (typeof syncTimer.unref === 'function') syncTimer.unref();
  return syncTimer;
}

function stopScheduledSync() {
  if (syncTimer) {
    clearInterval(syncTimer);
    syncTimer = null;
  }
}

module.exports = {
  startScheduledSync,
  stopScheduledSync,
  syncAttractionsForState,
  syncStateEditorialPhoto,
};
