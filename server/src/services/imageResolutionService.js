const {
  googlePlacesProvider,
  openTripMapProvider,
  unsplashProvider,
} = require('./providers');

function deduplicateMedia(items = []) {
  const seen = new Set();
  const unique = [];
  for (const item of items) {
    if (!item || !item.imageUrl) continue;
    const key = item.photoReference ? `${item.provider}:${item.photoReference}` : item.imageUrl;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique;
}

function normalizeExistingEntityMedia(entity, entityType) {
  const rawMedia = Array.isArray(entity?.media) && entity.media.length
    ? entity.media
    : (Array.isArray(entity?.images) ? entity.images : [])
      .filter((url) => typeof url === 'string' && url.trim())
      .map((url, idx) => ({
        entityType,
        entityId: String(entity._id || entity.slug || idx),
        provider: entity.providerSource && ['google_places', 'opentripmap', 'unsplash', 'user_upload'].includes(entity.providerSource)
          ? entity.providerSource
          : 'curated_catalog',
        photoReference: null,
        imageUrl: url.trim(),
        attribution: Array.isArray(entity.imageAttributions) ? entity.imageAttributions : [],
        verified: true,
        lastVerifiedAt: entity.lastVerifiedAt || null,
      }));

  if (entityType === 'state' && entity?.coverImage && !rawMedia.length) {
    rawMedia.push({
      entityType: 'state',
      entityId: String(entity.slug || entity._id || ''),
      provider: entity.providerSource === 'unsplash' ? 'unsplash' : 'curated_catalog',
      photoReference: entity.providerIds?.unsplashId || null,
      imageUrl: entity.coverImage,
      attribution: entity.imageAttribution ? [entity.imageAttribution] : [],
      verified: true,
      lastVerifiedAt: entity.lastVerifiedAt || null,
    });
  }

  return deduplicateMedia(rawMedia);
}

function nameMatchesEntity(expectedName = '', candidateName = '') {
  const stop = new Set(['hotel', 'the', 'resort', 'palace', 'india', 'pune', 'jaipur', 'goa', 'mumbai', 'delhi']);
  const tokens = String(expectedName)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !stop.has(t));
  if (!tokens.length) return true;
  const hay = String(candidateName || '').toLowerCase();
  return tokens.some((token) => hay.includes(token));
}

async function resolveStateMedia(state, { allowLiveLookup = true } = {}) {
  const existing = normalizeExistingEntityMedia(state, 'state');
  if (existing.length && state?.providerSource === 'unsplash') {
    return {
      entityType: 'state',
      entityId: state.slug,
      media: existing,
      primaryMedia: existing[0],
      dataStatus: state.dataStatus || 'synced_provider',
      attribution: existing[0]?.attribution || [],
      verified: true,
    };
  }

  if (allowLiveLookup && unsplashProvider.isConfigured() && state?.name) {
    try {
      const keywords = [...(state.topTags || []), ...(state.popularCities || []), state.capital].filter(Boolean);
      const result = await unsplashProvider.searchPhotos(`${state.name} India travel landscape`, {
        entityType: 'state',
        entityId: state.slug,
        targetName: state.name,
        extraKeywords: keywords,
        perPage: 6,
      });
      if (result.photos?.length) {
        const deduped = deduplicateMedia(result.photos);
        return {
          entityType: 'state',
          entityId: state.slug,
          media: deduped,
          primaryMedia: deduped[0],
          dataStatus: 'live_provider',
          attribution: deduped[0].attribution || [],
          verified: true,
        };
      }
    } catch {
      // Fall through cleanly to stored state cover image if any
    }
  }

  if (existing.length) {
    return {
      entityType: 'state',
      entityId: state?.slug || '',
      media: existing,
      primaryMedia: existing[0],
      dataStatus: state?.dataStatus || 'static_editorial',
      attribution: existing[0]?.attribution || [],
      verified: Boolean(existing[0]?.verified),
    };
  }

  // Never substitute another state's image or generic India/Taj Mahal image
  return {
    entityType: 'state',
    entityId: state?.slug || '',
    media: [],
    primaryMedia: null,
    dataStatus: 'unavailable',
    attribution: [],
    verified: false,
    message: `No verified cover photograph is available for ${state?.name || 'this state'} yet.`,
  };
}

async function resolveDestinationMedia(place, { allowLiveLookup = true } = {}) {
  const existing = normalizeExistingEntityMedia(place, 'destination');
  const placeIdStr = String(place?._id || '');

  if (allowLiveLookup && googlePlacesProvider.isConfigured()) {
    try {
      let gpResult = null;
      if (place?.providerIds?.googlePlaceId) {
        const details = await googlePlacesProvider.getPlaceDetails(place.providerIds.googlePlaceId, 'destination');
        gpResult = details.place;
      } else if (place?.name) {
        const coords = place.location?.coordinates;
        const search = await googlePlacesProvider.textSearch(
          [place.name, place.cityName, place.stateSlug, 'India'].filter(Boolean).join(' '),
          {
            lat: coords?.[1],
            lng: coords?.[0],
            maxResultCount: 3,
            entityType: 'destination',
          },
        );
        gpResult = (search.places || []).find((p) => nameMatchesEntity(place.name, p.name)) || null;
      }

      if (gpResult?.media?.length) {
        const media = deduplicateMedia(gpResult.media.map((m) => ({ ...m, entityId: gpResult.providerId || placeIdStr })));
        return {
          entityType: 'destination',
          entityId: gpResult.providerId || placeIdStr,
          media,
          primaryMedia: media[0],
          dataStatus: 'live_provider',
          attribution: media[0]?.attribution || [],
          verified: true,
          providerPlace: gpResult,
        };
      }
    } catch {
      // Fall through to secondary provider or verified catalog
    }
  }

  if (allowLiveLookup && openTripMapProvider.isConfigured() && place?.providerIds?.openTripMapXid) {
    try {
      const otm = await openTripMapProvider.getPlaceDetails(place.providerIds.openTripMapXid);
      if (otm.place?.media?.length) {
        const media = deduplicateMedia(otm.place.media);
        return {
          entityType: 'destination',
          entityId: otm.place.providerId,
          media,
          primaryMedia: media[0],
          dataStatus: 'live_provider',
          attribution: media[0]?.attribution || [],
          verified: true,
        };
      }
    } catch {
      // Fall through cleanly
    }
  }

  if (allowLiveLookup && !existing.length && unsplashProvider.isConfigured() && place?.name) {
    try {
      const res = await unsplashProvider.searchPhotos(
        [place.name, place.cityName, 'India'].filter(Boolean).join(' '),
        {
          entityType: 'destination',
          entityId: placeIdStr,
          targetName: place.name,
          extraKeywords: [place.cityName, place.type].filter(Boolean),
          perPage: 5,
        },
      );
      if (res.photos?.length) {
        const media = deduplicateMedia(res.photos);
        return {
          entityType: 'destination',
          entityId: placeIdStr,
          media,
          primaryMedia: media[0],
          dataStatus: 'live_provider',
          attribution: media[0]?.attribution || [],
          verified: true,
        };
      }
    } catch {
      // Fall through cleanly
    }
  }

  if (existing.length) {
    return {
      entityType: 'destination',
      entityId: placeIdStr,
      media: existing,
      primaryMedia: existing[0],
      dataStatus: place?.dataStatus || 'static_editorial',
      attribution: existing[0]?.attribution || [],
      verified: Boolean(existing[0]?.verified),
    };
  }

  return {
    entityType: 'destination',
    entityId: placeIdStr,
    media: [],
    primaryMedia: null,
    dataStatus: 'unavailable',
    attribution: [],
    verified: false,
    message: `No verified photograph is available for ${place?.name || 'this destination'} yet.`,
  };
}

async function resolveHotelMedia(hotel, { allowLiveLookup = true } = {}) {
  const existing = normalizeExistingEntityMedia(hotel, 'hotel');
  const hotelIdStr = String(hotel?._id || '');

  if (allowLiveLookup && googlePlacesProvider.isConfigured()) {
    try {
      let gpHotel = null;
      if (hotel?.providerIds?.googlePlaceId) {
        const details = await googlePlacesProvider.getPlaceDetails(hotel.providerIds.googlePlaceId, 'hotel');
        gpHotel = details.place;
      } else if (hotel?.name) {
        const coords = hotel.location?.coordinates;
        const search = await googlePlacesProvider.textSearch(
          [hotel.name, hotel.city, 'hotel India'].filter(Boolean).join(' '),
          {
            includedType: 'lodging',
            lat: coords?.[1],
            lng: coords?.[0],
            maxResultCount: 3,
            entityType: 'hotel',
          },
        );
        // Strict property-name match: never assign another hotel's photo
        gpHotel = (search.places || []).find((candidate) => nameMatchesEntity(hotel.name, candidate.name)) || null;
      }

      if (gpHotel?.media?.length) {
        const media = deduplicateMedia(gpHotel.media.map((m) => ({ ...m, entityId: gpHotel.providerId || hotelIdStr })));
        return {
          entityType: 'hotel',
          entityId: gpHotel.providerId || hotelIdStr,
          media,
          primaryMedia: media[0],
          dataStatus: 'live_provider',
          attribution: media[0]?.attribution || [],
          verified: true,
          providerHotel: gpHotel,
        };
      }
    } catch {
      // Never substitute a regional or other hotel photo
    }
  }

  if (existing.length) {
    return {
      entityType: 'hotel',
      entityId: hotelIdStr,
      media: existing,
      primaryMedia: existing[0],
      dataStatus: hotel?.dataStatus || 'static_editorial',
      attribution: existing[0]?.attribution || [],
      verified: Boolean(existing[0]?.verified),
    };
  }

  return {
    entityType: 'hotel',
    entityId: hotelIdStr,
    media: [],
    primaryMedia: null,
    dataStatus: 'unavailable',
    attribution: [],
    verified: false,
    message: `No verified property photograph is available for ${hotel?.name || 'this property'}.`,
  };
}

module.exports = {
  deduplicateMedia,
  nameMatchesEntity,
  normalizeExistingEntityMedia,
  resolveDestinationMedia,
  resolveHotelMedia,
  resolveStateMedia,
};
