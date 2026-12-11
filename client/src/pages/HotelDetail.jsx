import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Container from '../components/common/Container';
import SectionHeading from '../components/common/SectionHeading';
import ApiState from '../components/common/ApiState';
import VerifiedMedia from '../components/common/VerifiedMedia';
import MapView from '../components/maps/MapView';
import ReviewSection from '../components/reviews/ReviewSection';
import BookingRequestDialog from '../components/travel/BookingRequestDialog';
import PhotoGallery from '../components/travel/PhotoGallery';
import SaveButton from '../components/travel/SaveButton';
import { getHotel, getHotelAvailability, getNearbyPlaces, getState } from '../services/api';
import { formatDataStatusLabel, getEntityAttribution, resolveEntityImage } from '../utils/destinationImages';
import { formatRupees, titleFromSlug } from '../utils/formatters';
import { extractCoordinates } from '../utils/geo';

function HotelDetailSkeleton() {
  return (
    <div className="hotel-detail-skeleton" role="status" aria-label="Loading hotel details">
      <div className="hotel-detail-skeleton__hero" />
      <Container className="hotel-detail-skeleton__content">
        <div className="skeleton-line skeleton-line--short" />
        <div className="hotel-detail-skeleton__columns">
          <div className="hotel-detail-skeleton__main">
            <div className="skeleton-line skeleton-line--title" />
            <div className="skeleton-line" />
            <div className="skeleton-block" />
          </div>
          <div className="skeleton-block hotel-detail-skeleton__sidebar" />
        </div>
      </Container>
    </div>
  );
}

export default function HotelDetail() {
  const { id } = useParams();
  const [hotel, setHotel] = useState(null);
  const [stateName, setStateName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [nearbyPlaces, setNearbyPlaces] = useState([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyRadius, setNearbyRadius] = useState('40');
  const [availabilityInfo, setAvailabilityInfo] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setHotel(null);
    setStateName('');

    getHotel(id)
      .then((data) => {
        if (active) setHotel(data.hotel);
      })
      .catch(() => {
        if (active) setError('unavailable');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    getHotelAvailability(id)
      .then((data) => {
        if (active) setAvailabilityInfo(data);
      })
      .catch(() => {
        if (active) setAvailabilityInfo(null);
      });

    return () => {
      active = false;
    };
  }, [id, retryKey]);

  useEffect(() => {
    if (!hotel?.stateSlug) return undefined;
    let active = true;
    getState(hotel.stateSlug)
      .then((data) => {
        if (active) setStateName(data.state?.name || titleFromSlug(hotel.stateSlug));
      })
      .catch(() => {
        if (active) setStateName(titleFromSlug(hotel.stateSlug));
      });
    return () => {
      active = false;
    };
  }, [hotel?.stateSlug]);

  const hotelCoords = useMemo(() => extractCoordinates(hotel), [hotel]);

  useEffect(() => {
    if (!hotelCoords) {
      setNearbyPlaces([]);
      return undefined;
    }
    let active = true;
    setNearbyLoading(true);
    getNearbyPlaces({
      lat: hotelCoords.lat,
      lng: hotelCoords.lng,
      radius: nearbyRadius,
      limit: '6',
    })
      .then((data) => {
        if (active) setNearbyPlaces(data.places || []);
      })
      .catch(() => {
        if (active) setNearbyPlaces([]);
      })
      .finally(() => {
        if (active) setNearbyLoading(false);
      });

    return () => {
      active = false;
    };
  }, [hotelCoords, nearbyRadius]);

  const mapMarkers = useMemo(() => {
    if (!hotelCoords || !hotel) return [];
    const list = [
      {
        id: hotel._id,
        title: hotel.name,
        eyebrow: hotel.category || 'Hotel',
        subtitle: hotel.city || stateName,
        meta: Number.isFinite(hotel.pricePerNight) ? `${formatRupees(hotel.pricePerNight)} / night` : '',
        category: 'hotel',
        lat: hotelCoords.lat,
        lng: hotelCoords.lng,
      },
    ];
    for (const p of nearbyPlaces) {
      const pCoords = extractCoordinates(p);
      if (pCoords) {
        list.push({
          id: p._id,
          title: p.name,
          eyebrow: p.type || 'Attraction',
          subtitle: Number.isFinite(p.distanceKm) ? `${p.distanceKm} km away` : p.cityName,
          category: 'place',
          lat: pCoords.lat,
          lng: pCoords.lng,
          href: `/places/${p._id}`,
        });
      }
    }
    return list;
  }, [hotel, hotelCoords, stateName, nearbyPlaces]);

  if (loading || error || !hotel) {
    return (
      <div className="hotel-detail-page">
        {loading ? (
          <HotelDetailSkeleton />
        ) : (
          <Container className="hotel-detail-empty">
            <Link className="text-link detail-back" to="/hotels">← Back to hotels</Link>
            <h1 className="detail-state-title">Hotel details</h1>
            <ApiState
              loading={false}
              error={error}
              empty={!error && !hotel}
              emptyMessage="This hotel is not available in the stay listings."
              onRetry={() => setRetryKey((key) => key + 1)}
            />
          </Container>
        )}
      </div>
    );
  }

  const location = [hotel.city, stateName || titleFromSlug(hotel.stateSlug)].filter(Boolean).join(', ');
  const propertyPhoto = resolveEntityImage(hotel);
  const attribution = getEntityAttribution(hotel);

  return (
    <div className="hotel-detail-page">
      <section className="hotel-detail-hero" aria-labelledby="hotel-detail-title">
        <VerifiedMedia
          src={propertyPhoto}
          alt={propertyPhoto ? `${hotel.name} in ${location}` : ''}
          className="verified-media--hero"
          entityLabel="property"
          fallbackMessage={`No verified property photograph is available for ${hotel.name}`}
          fetchPriority="high"
          decorative={!propertyPhoto}
        />
        <div className="hotel-detail-hero__shade" aria-hidden="true" />
        <Container className="hotel-detail-hero__content">
          <Link className="detail-back detail-back--light" to="/hotels">← All hotels</Link>
          <p className="hotel-detail-hero__location">{location}</p>
          <h1 id="hotel-detail-title">{hotel.name}</h1>
          {hotel.category && <p className="hotel-detail-hero__category">{hotel.category}</p>}
          <span className="hotel-detail-hero__image-label">
            {propertyPhoto ? 'Verified property photo' : 'No property photo available'}
          </span>
          {attribution?.displayName && propertyPhoto && (
            <p className="hero-attribution">
              Photo:{' '}
              {attribution.url ? (
                <a href={attribution.url} target="_blank" rel="noopener noreferrer">{attribution.displayName}</a>
              ) : attribution.displayName}
            </p>
          )}
        </Container>
      </section>

      <Container className="hotel-detail-content">
        <div className="provenance-bar" role="note">
          <strong>Listing source:</strong> {formatDataStatusLabel(hotel.dataStatus)}
          {hotel.address && <span>· {hotel.address}</span>}
          {hotel.mapsUrl && (
            <a className="text-link" href={hotel.mapsUrl} target="_blank" rel="noopener noreferrer">
              View on Google Maps ↗
            </a>
          )}
        </div>
        <div className="hotel-detail-layout">
          <article className="hotel-detail-main">
            {hotel.rating > 0 && (
              <p className="hotel-detail-rating">
                <strong>★ {hotel.rating}</strong>
                {hotel.reviewCount > 0 && <span>{hotel.reviewCount.toLocaleString('en-IN')} reviews</span>}
              </p>
            )}
            {hotel.description && (
              <section className="hotel-description" aria-labelledby="hotel-description-title">
                <SectionHeading id="hotel-description-title" eyebrow="About the stay" title={hotel.name} />
                <p>{hotel.description}</p>
              </section>
            )}
            {hotel.amenities?.length > 0 && (
              <section className="hotel-amenities" aria-labelledby="hotel-amenities-title">
                <SectionHeading id="hotel-amenities-title" eyebrow="At the property" title="Amenities" />
                <ul>{hotel.amenities.map((amenity) => <li key={amenity}>{amenity}</li>)}</ul>
              </section>
            )}
          </article>

          <aside className="hotel-booking-panel" aria-label="Hotel pricing and booking request">
            <SectionHeading title="Your stay" level={3} />
            <p className="hotel-booking-panel__location">{location}</p>
            {Number.isFinite(hotel.pricePerNight) && (
              <p className="hotel-booking-panel__price">
                {formatRupees(hotel.pricePerNight)}{' '}
                <span>{hotel.pricingSource === 'live_provider' ? 'live / night' : 'estimated / night'}</span>
              </p>
            )}
            <div className="availability-note" role="status">
              <strong>Live availability:</strong>{' '}
              {availabilityInfo?.status === 'live_provider'
                ? (availabilityInfo.available ? 'Rooms confirmed via Amadeus' : 'No rooms available for selected dates')
                : (availabilityInfo?.message || 'Live room availability & real-time pricing are currently unavailable.')}
            </div>
            {hotel.rating > 0 && <p className="hotel-booking-panel__rating">★ {hotel.rating}{hotel.reviewCount > 0 && ` · ${hotel.reviewCount.toLocaleString('en-IN')} reviews`}</p>}
            <BookingRequestDialog hotelName={hotel.name} />
            <SaveButton type="hotels" item={hotel} label="hotel" />
            <p className="hotel-booking-panel__note">Estimated catalog rates only unless live Amadeus offers are confirmed. No payment is processed.</p>
          </aside>
        </div>

        {hotelCoords && (
          <section className="place-related-section" aria-labelledby="hotel-map-title">
            <div className="nearby-section-header">
              <SectionHeading
                id="hotel-map-title"
                eyebrow="Location & surroundings"
                title="Map & nearby attractions"
                description={`Explore tourist attractions within ${nearbyRadius} km of ${hotel.name}.`}
              />
              <label className="nearby-filter-control">
                <span>Radius</span>
                <select className="bv-input" value={nearbyRadius} onChange={(event) => setNearbyRadius(event.target.value)}>
                  <option value="15">15 km</option>
                  <option value="40">40 km</option>
                  <option value="80">80 km</option>
                  <option value="150">150 km</option>
                </select>
              </label>
            </div>

            <MapView markers={mapMarkers} showFilters height="22rem" />

            <ApiState
              loading={nearbyLoading}
              error=""
              empty={!nearbyPlaces.length}
              loadingMessage="Searching nearby attractions…"
              emptyMessage={`No attractions found within ${nearbyRadius} km.`}
            >
              <div className="related-card-grid nearby-grid-spaced">
                {nearbyPlaces.map((place) => (
                  <article className="related-card" key={place._id}>
                    {place.type && <p className="related-card__eyebrow">{place.type}</p>}
                    <h3><Link to={`/places/${place._id}`}>{place.name}</Link></h3>
                    {Number.isFinite(place.distanceKm) && (
                      <p className="related-card__distance">{place.distanceKm} km away</p>
                    )}
                    {place.rating > 0 && <p className="related-card__rating">★ {place.rating}</p>}
                    <div className="related-card__actions">
                      <Link className="text-link" to={`/places/${place._id}`}>Explore place →</Link>
                      <SaveButton type="places" item={place} label="place" />
                    </div>
                  </article>
                ))}
              </div>
            </ApiState>
          </section>
        )}

        <PhotoGallery targetType="Hotel" targetId={hotel._id} targetName={hotel.name} />
        <ReviewSection targetType="Hotel" targetId={hotel._id} targetName={hotel.name} />
      </Container>
    </div>
  );
}
