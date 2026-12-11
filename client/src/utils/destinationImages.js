const curatedStateEditorialImages = {
  rajasthan: 'https://images.unsplash.com/photo-1599661046827-dacff0c0f09a?auto=format&fit=crop&w=1000&q=82',
  kerala: 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1000&q=82',
  goa: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1000&q=82',
  'himachal-pradesh': 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1000&q=82',
  'uttar-pradesh': 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=1000&q=82',
  maharashtra: 'https://images.unsplash.com/photo-1570168007204-dfb528c6958f?auto=format&fit=crop&w=1000&q=82',
  punjab: 'https://images.unsplash.com/photo-1609947017136-9daf32a5eb16?auto=format&fit=crop&w=1000&q=82',
};

export const heroImage = 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=1800&q=85';

/**
 * Returns only state-specific verified photography; never returns an unrelated India/Taj Mahal image for another state.
 */
export function getStateImage(stateOrSlug) {
  if (stateOrSlug && typeof stateOrSlug === 'object') {
    const verifiedUrl = stateOrSlug.media?.[0]?.imageUrl || stateOrSlug.coverImage;
    if (verifiedUrl) return verifiedUrl;
    return curatedStateEditorialImages[stateOrSlug.slug] || null;
  }
  return curatedStateEditorialImages[stateOrSlug] || null;
}

/**
 * Strictly returns entity-matched imagery for places and hotels without cross-entity substitution.
 */
export function resolveEntityImage(entity) {
  if (!entity || typeof entity !== 'object') return null;
  return entity.media?.[0]?.imageUrl || entity.primaryImage || entity.images?.[0] || null;
}

export function getEntityAttribution(entity) {
  if (!entity || typeof entity !== 'object') return null;
  return entity.media?.[0]?.attribution?.[0]
    || entity.imageAttributions?.[0]
    || entity.imageAttribution
    || null;
}

export function formatDataStatusLabel(status) {
  switch (status) {
    case 'live_provider':
      return 'Live provider';
    case 'synced_provider':
      return 'Synced catalog';
    case 'static_editorial':
      return 'Editorial catalog';
    case 'unavailable':
      return 'Unavailable';
    default:
      return 'Editorial catalog';
  }
}
