import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import Container from '../components/common/Container';
import SectionHeading from '../components/common/SectionHeading';
import ApiState from '../components/common/ApiState';
import VerifiedMedia from '../components/common/VerifiedMedia';
import MapView from '../components/maps/MapView';
import ReviewSection from '../components/reviews/ReviewSection';
import PhotoGallery from '../components/travel/PhotoGallery';
import SaveButton from '../components/travel/SaveButton';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  createTrip,
  getGuides,
  getHotels,
  getNearbyHotels,
  getNearbyPlaces,
  getPlace,
  getPlaceFacets,
  getState,
  getTrips,
  getWeather,
  updateTrip,
} from '../services/api';
import { formatDataStatusLabel, getEntityAttribution, resolveEntityImage } from '../utils/destinationImages';
import { extractCoordinates } from '../utils/geo';

function displayLabel(value) {
  return value.replace(/([A-Z])/g, ' $1').replace(/^./, (letter) => letter.toUpperCase());
}

function formatFee(value) {
  if (typeof value === 'number') return `₹${value.toLocaleString('en-IN')}`;
  if (typeof value === 'string') return value;
  return null;
}

function PlaceDetailSkeleton() {
  return (
    <div className="place-detail-skeleton" role="status" aria-label="Loading place details">
      <div className="place-detail-skeleton__hero" />
      <Container className="place-detail-skeleton__content">
        <div className="skeleton-line skeleton-line--short" />
        <div className="place-detail-skeleton__columns">
          <div className="place-detail-skeleton__main">
            <div className="skeleton-line skeleton-line--title" />
            <div className="skeleton-line" />
            <div className="skeleton-line skeleton-line--medium" />
            <div className="skeleton-block" />
          </div>
          <div className="skeleton-block place-detail-skeleton__sidebar" />
        </div>
      </Container>
    </div>
  );
}

export default function PlaceDetail() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { notify } = useToast();

  const [place, setPlace] = useState(null);
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  const [nearbyPlaces, setNearbyPlaces] = useState([]);
  const [nearbyPlacesLoading, setNearbyPlacesLoading] = useState(false);
  const [nearbyPlacesError, setNearbyPlacesError] = useState('');
  const [nearbyRadius, setNearbyRadius] = useState('40');
  const [nearbyCategory, setNearbyCategory] = useState('');
  const [placeCategories, setPlaceCategories] = useState([]);

  const [hotels, setHotels] = useState([]);
  const [hotelsLoading, setHotelsLoading] = useState(false);
  const [hotelsError, setHotelsError] = useState('');
  const [hotelsRetry, setHotelsRetry] = useState(0);

  const [guides, setGuides] = useState([]);
  const [guidesLoading, setGuidesLoading] = useState(false);
  const [guidesError, setGuidesError] = useState('');
  const [guidesRetry, setGuidesRetry] = useState(0);

  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState('');
  const [weatherRetry, setWeatherRetry] = useState(0);

  const [tripModalOpen, setTripModalOpen] = useState(false);
  const [userTrips, setUserTrips] = useState([]);
  const [tripsLoading, setTripsLoading] = useState(false);
  const [selectedTripId, setSelectedTripId] = useState('__new__');
  const [newTripTitle, setNewTripTitle] = useState('');
  const [targetDay, setTargetDay] = useState('1');
  const [savingToTrip, setSavingToTrip] = useState(false);
  const [tripModalError, setTripModalError] = useState('');

  useEffect(() => {
    getPlaceFacets()
      .then((data) => setPlaceCategories(data.types || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setPlace(null);
    setState(null);

    getPlace(id)
      .then((data) => {
        if (active) setPlace(data.place);
      })
      .catch(() => {
        if (active) setError('unavailable');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, retryKey]);

  useEffect(() => {
    if (!place?.stateSlug) return undefined;
    let active = true;

    getState(place.stateSlug)
      .then((data) => {
        if (active) setState(data.state);
      })
      .catch(() => {
        if (active) setState(null);
      });

    return () => {
      active = false;
    };
  }, [place?.stateSlug]);

  const placeCoords = useMemo(() => extractCoordinates(place), [place]);

  useEffect(() => {
    if (!place?._id || !placeCoords) {
      setNearbyPlaces([]);
      return undefined;
    }

    let active = true;
    setNearbyPlacesLoading(true);
    setNearbyPlacesError('');

    getNearbyPlaces({
      lat: placeCoords.lat,
      lng: placeCoords.lng,
      radius: nearbyRadius,
      ...(nearbyCategory && { type: nearbyCategory }),
      excludeId: place._id,
      limit: '6',
    })
      .then((data) => {
        if (active) setNearbyPlaces(data.places || []);
      })
      .catch(() => {
        if (active) setNearbyPlacesError('unavailable');
      })
      .finally(() => {
        if (active) setNearbyPlacesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [place?._id, placeCoords, nearbyRadius, nearbyCategory]);

  useEffect(() => {
    if (!place?.stateSlug) return undefined;
    let active = true;
    setHotelsLoading(true);
    setHotelsError('');

    const hotelRequest = placeCoords
      ? getNearbyHotels({ lat: placeCoords.lat, lng: placeCoords.lng, radius: nearbyRadius, limit: '4' })
      : getHotels({ state: place.stateSlug, city: place.cityName, limit: '4' });

    hotelRequest
      .then((data) => {
        if (active) setHotels(data.hotels || []);
      })
      .catch(() => {
        if (active) setHotelsError('unavailable');
      })
      .finally(() => {
        if (active) setHotelsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [place?.stateSlug, place?.cityName, placeCoords, nearbyRadius, hotelsRetry]);

  useEffect(() => {
    if (!place?.stateSlug) return undefined;
    let active = true;
    setGuidesLoading(true);
    setGuidesError('');

    getGuides({ state: place.stateSlug, limit: '4' })
      .then((data) => {
        if (active) setGuides(data.guides || []);
      })
      .catch(() => {
        if (active) setGuidesError('unavailable');
      })
      .finally(() => {
        if (active) setGuidesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [place?.stateSlug, guidesRetry]);

  useEffect(() => {
    if (!place?.cityName) {
      setWeather(null);
      setWeatherError('');
      setWeatherLoading(false);
      return undefined;
    }

    let active = true;
    setWeatherLoading(true);
    setWeatherError('');

    getWeather(place.cityName)
      .then((data) => {
        if (active) setWeather(data.weather);
      })
      .catch((err) => {
        if (active) setWeatherError(err?.message || 'Weather service unavailable');
      })
      .finally(() => {
        if (active) setWeatherLoading(false);
      });

    return () => {
      active = false;
    };
  }, [place?.cityName, weatherRetry]);

  const mapMarkers = useMemo(() => {
    const markers = [];
    if (place && placeCoords) {
      markers.push({
        id: place._id,
        title: place.name,
        eyebrow: place.type || 'Selected Place',
        subtitle: place.cityName || '',
        category: 'trip',
        orderLabel: '★',
        lat: placeCoords.lat,
        lng: placeCoords.lng,
      });
    }
    for (const p of nearbyPlaces) {
      const coords = extractCoordinates(p);
      if (coords) {
        markers.push({
          id: p._id,
          title: p.name,
          eyebrow: p.type || 'Nearby Place',
          subtitle: Number.isFinite(p.distanceKm) ? `${p.distanceKm} km away` : p.cityName,
          category: 'place',
          lat: coords.lat,
          lng: coords.lng,
          href: `/places/${p._id}`,
        });
      }
    }
    for (const h of hotels) {
      const coords = extractCoordinates(h);
      if (coords) {
        markers.push({
          id: h._id,
          title: h.name,
          eyebrow: h.category || 'Hotel',
          subtitle: Number.isFinite(h.distanceKm) ? `${h.distanceKm} km away` : h.city,
          category: 'hotel',
          lat: coords.lat,
          lng: coords.lng,
          href: `/hotels/${h._id}`,
        });
      }
    }
    return markers;
  }, [place, placeCoords, nearbyPlaces, hotels]);

  async function openAddToTrip() {
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setTripModalError('');
    setNewTripTitle(`${place.name} Trip`);
    setTargetDay('1');
    setTripModalOpen(true);
    setTripsLoading(true);
    try {
      const data = await getTrips();
      const loadedTrips = data.trips || [];
      setUserTrips(loadedTrips);
      setSelectedTripId(loadedTrips[0]?._id || '__new__');
    } catch {
      setUserTrips([]);
      setSelectedTripId('__new__');
    } finally {
      setTripsLoading(false);
    }
  }

  async function submitAddToTrip(event) {
    event.preventDefault();
    if (!place?._id) return;
    setSavingToTrip(true);
    setTripModalError('');
    try {
      let tripId = selectedTripId;
      if (selectedTripId === '__new__') {
        const created = await createTrip({
          title: newTripTitle.trim() || `${place.name} Trip`,
          states: [place.stateSlug].filter(Boolean),
          days: 1,
          people: 1,
          dayPlans: [],
          isAIGenerated: false,
        });
        tripId = created.trip._id;
      }
      await updateTrip(tripId, { addPlaceId: place._id, targetDay: Number(targetDay) || 1 });
      setTripModalOpen(false);
      notify(`${place.name} added to your trip.`, 'success');
    } catch (requestError) {
      setTripModalError(requestError?.message || 'Unable to add this place to your trip.');
    } finally {
      setSavingToTrip(false);
    }
  }

  if (loading || error || !place) {
    return (
      <div className="place-detail-page">
        {loading ? (
          <PlaceDetailSkeleton />
        ) : (
          <Container className="detail-page">
            <Link className="text-link detail-back" to="/explore">← Back to Explore</Link>
            <h1 className="detail-state-title">Place details</h1>
            <ApiState
              loading={false}
              error={error}
              empty={!error && !place}
              emptyMessage="This place is not available in the destination guide."
              onRetry={() => setRetryKey((key) => key + 1)}
            />
          </Container>
        )}
      </div>
    );
  }

  const feeEntries = place.entryFee && typeof place.entryFee === 'object'
    ? Object.entries(place.entryFee).map(([label, value]) => ({ label: displayLabel(label), value: formatFee(value) })).filter((entry) => entry.value)
    : [{ label: 'Entry fee', value: formatFee(place.entryFee) }].filter((entry) => entry.value);
  const openingHours = place.openingHours;
  const stateName = state?.name || place.stateSlug;
  const placeImageUrl = resolveEntityImage(place);
  const attribution = getEntityAttribution(place);

  return (
    <div className="place-detail-page">
      <section className="place-detail-hero" aria-labelledby="place-detail-title">
        <VerifiedMedia
          src={placeImageUrl}
          alt={placeImageUrl ? `${place.name}, ${stateName}` : ''}
          className="verified-media--hero"
          entityLabel="destination"
          fallbackMessage={`No verified photograph for ${place.name} yet`}
          fetchPriority="high"
          decorative={!placeImageUrl}
        />
        <div className="place-detail-visual__shade" aria-hidden="true" />
        <Container className="place-detail-hero__content">
          <Link className="detail-back detail-back--light" to={`/states/${place.stateSlug}`}>
            ← {stateName}
          </Link>
          <p className="detail-eyebrow">{[place.type, place.cityName, stateName].filter(Boolean).join(' · ')}</p>
          <h1 id="place-detail-title">{place.name}</h1>
          {place.rating > 0 && (
            <p className="place-rating place-rating--hero">
              <span aria-label={`${place.rating} out of 5 stars`}>★ {place.rating}</span>
              {place.reviewCount > 0 && <span>{place.reviewCount.toLocaleString('en-IN')} reviews</span>}
            </p>
          )}
          {attribution?.displayName && (
            <p className="hero-attribution">
              Photo:{' '}
              {attribution.url ? (
                <a href={attribution.url} target="_blank" rel="noopener noreferrer">{attribution.displayName}</a>
              ) : attribution.displayName}
            </p>
          )}
        </Container>
      </section>

      <Container className="place-detail-content">
        <div className="provenance-bar" role="note">
          <strong>Data status:</strong> {formatDataStatusLabel(place.dataStatus)}
          {place.address && <span>· {place.address}</span>}
          {place.mapsUrl && (
            <a className="text-link" href={place.mapsUrl} target="_blank" rel="noopener noreferrer">
              Open in Google Maps ↗
            </a>
          )}
        </div>
        <div className="place-detail-layout">
          <article className="place-detail-main">
            {place.description && (
              <section className="place-description" aria-labelledby="place-description-title">
                <h2 id="place-description-title">About {place.name}</h2>
                <p>{place.description}</p>
              </section>
            )}
            {place.tips?.length > 0 && (
              <section className="place-tips" aria-labelledby="place-tips-title">
                <h2 id="place-tips-title">Local tips</h2>
                <ul>{place.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
              </section>
            )}
            {place.nearbyPlaces?.length > 0 && (
              <section className="nearby-places" aria-labelledby="nearby-places-title">
                <h2 id="nearby-places-title">Related places in {stateName}</h2>
                <ul>
                  {place.nearbyPlaces.map((nearby) => (
                    <li key={nearby._id || nearby.name}>
                      {nearby._id ? <Link to={`/places/${nearby._id}`}>{nearby.name}</Link> : nearby.name}
                      {nearby.type && <span>{nearby.type}</span>}
                      {nearby.rating > 0 && <span>★ {nearby.rating}</span>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </article>

          <div className="place-detail-sidebar">
            <aside className="place-facts" aria-label="Place information">
              <SectionHeading title="At a glance" level={3} />
              <dl>
                {place.visitTime && <div><dt>Suggested visit</dt><dd>{place.visitTime}</dd></div>}
                {Number.isFinite(place.distFromCity) && <div><dt>Distance from city</dt><dd>{place.distFromCity} km</dd></div>}
                {openingHours?.open && <div><dt>Opens</dt><dd>{openingHours.open}</dd></div>}
                {openingHours?.close && <div><dt>Closes</dt><dd>{openingHours.close}</dd></div>}
                {openingHours?.closedOn?.length > 0 && <div><dt>Closed</dt><dd>{openingHours.closedOn.join(', ')}</dd></div>}
                {feeEntries.map((entry) => <div key={entry.label}><dt>{entry.label} fee</dt><dd>{entry.value}</dd></div>)}
              </dl>
              <div className="place-actions">
                <Button type="button" onClick={openAddToTrip}>Add to Trip</Button>
                <SaveButton type="places" item={place} label="place" />
                <p>Save this place to your collection or add it directly to one of your trips.</p>
              </div>
            </aside>
          </div>
        </div>

        {placeCoords && (
          <section className="place-related-section" aria-labelledby="place-map-title">
            <div className="nearby-section-header">
              <SectionHeading
                id="place-map-title"
                eyebrow="Geospatial discovery"
                title="Map & nearby attractions"
                description={`Attractions and stays within ${nearbyRadius} km of ${place.name}.`}
              />
              <div className="nearby-controls-row">
                <label className="nearby-filter-control">
                  <span>Radius</span>
                  <select className="bv-input" value={nearbyRadius} onChange={(e) => setNearbyRadius(e.target.value)}>
                    <option value="15">15 km</option>
                    <option value="40">40 km</option>
                    <option value="80">80 km</option>
                    <option value="150">150 km</option>
                  </select>
                </label>
                <label className="nearby-filter-control">
                  <span>Category</span>
                  <select className="bv-input" value={nearbyCategory} onChange={(e) => setNearbyCategory(e.target.value)}>
                    <option value="">All types</option>
                    {placeCategories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                </label>
              </div>
            </div>

            <MapView markers={mapMarkers} showFilters height="22rem" />

            <ApiState
              loading={nearbyPlacesLoading}
              error={nearbyPlacesError}
              empty={!nearbyPlaces.length}
              loadingMessage="Searching nearby attractions…"
              emptyMessage={`No other attractions found within ${nearbyRadius} km.`}
            >
              <div className="related-card-grid nearby-grid-spaced">
                {nearbyPlaces.map((item) => (
                  <article className="related-card" key={item._id}>
                    {item.type && <p className="related-card__eyebrow">{item.type}</p>}
                    <h3><Link to={`/places/${item._id}`}>{item.name}</Link></h3>
                    {Number.isFinite(item.distanceKm) && (
                      <p className="related-card__distance">{item.distanceKm} km away</p>
                    )}
                    {item.rating > 0 && <p className="related-card__rating">★ {item.rating}</p>}
                    <div className="related-card__actions">
                      <Link className="text-link" to={`/places/${item._id}`}>Explore →</Link>
                      <SaveButton type="places" item={item} label="place" />
                    </div>
                  </article>
                ))}
              </div>
            </ApiState>
          </section>
        )}

        {place.cityName && (
          <section className="place-related-section" aria-labelledby="place-weather-title">
            <SectionHeading
              id="place-weather-title"
              eyebrow="Conditions in the area"
              title={`Weather in ${place.cityName}`}
              description="Current conditions and 5-day forecast from OpenWeatherMap."
            />
            <ApiState
              loading={weatherLoading}
              error={weatherError}
              errorMessage={weatherError || 'Weather is unavailable right now.'}
              empty={!weather}
              loadingMessage="Loading local weather…"
              emptyMessage="Weather is not available for this location."
              onRetry={() => setWeatherRetry((key) => key + 1)}
            >
              <div className="weather-panel">
                <div className="weather-panel__current">
                  {weather?.icon && <img src={`https://openweathermap.org/img/wn/${weather.icon}@2x.png`} alt={weather.description || 'Weather'} />}
                  <div>
                    <p>{weather?.city}</p>
                    <strong>{weather ? `${Math.round(weather.temp)}°C` : ''}</strong>
                    {weather?.description && <span>{weather.description}</span>}
                  </div>
                </div>
                <dl className="weather-panel__facts">
                  {Number.isFinite(weather?.feelsLike) && <div><dt>Feels like</dt><dd>{Math.round(weather.feelsLike)}°C</dd></div>}
                  {Number.isFinite(weather?.humidity) && <div><dt>Humidity</dt><dd>{weather.humidity}%</dd></div>}
                  {Number.isFinite(weather?.wind) && <div><dt>Wind</dt><dd>{weather.wind} m/s</dd></div>}
                </dl>
                {weather?.forecast?.length > 0 && (
                  <div className="weather-forecast">
                    {weather.forecast.map((day) => (
                      <div className="weather-forecast__day" key={day.date}>
                        <strong>{new Date(`${day.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' })}</strong>
                        {day.icon && <img src={`https://openweathermap.org/img/wn/${day.icon}.png`} alt={day.description || ''} />}
                        <span>{Math.round(day.tempMax)}° / {Math.round(day.tempMin)}°</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </ApiState>
          </section>
        )}

        <section className="place-related-section" aria-labelledby="place-hotels-title">
          <SectionHeading
            id="place-hotels-title"
            eyebrow="Stay nearby"
            title="Hotels in the area"
            description={placeCoords ? `Stays within ${nearbyRadius} km of ${place.name}.` : `Places to stay in ${stateName}.`}
          />
          <ApiState
            loading={hotelsLoading}
            error={hotelsError}
            empty={!hotels.length}
            loadingMessage="Finding nearby stays…"
            emptyMessage="No hotels are listed within this radius yet."
            onRetry={() => setHotelsRetry((key) => key + 1)}
          >
            <div className="related-card-grid">
              {hotels.map((hotel) => (
                <article className="related-card" key={hotel._id}>
                  {hotel.category && <p className="related-card__eyebrow">{hotel.category}</p>}
                  <h3><Link to={`/hotels/${hotel._id}`}>{hotel.name}</Link></h3>
                  {Number.isFinite(hotel.distanceKm)
                    ? <p className="related-card__distance">{hotel.distanceKm} km away</p>
                    : hotel.city && <p>{hotel.city}</p>}
                  {Number.isFinite(hotel.pricePerNight) && <p className="related-card__price">{formatFee(hotel.pricePerNight)} <span>per night</span></p>}
                  {hotel.rating > 0 && <p className="related-card__rating">★ {hotel.rating}{hotel.reviewCount > 0 && ` · ${hotel.reviewCount.toLocaleString('en-IN')} reviews`}</p>}
                  {hotel.amenities?.length > 0 && <p className="related-card__detail">{hotel.amenities.slice(0, 4).join(' · ')}</p>}
                  <div className="related-card__actions">
                    <Link className="text-link" to={`/hotels/${hotel._id}`}>View stay →</Link>
                    <SaveButton type="hotels" item={hotel} label="hotel" />
                  </div>
                </article>
              ))}
            </div>
          </ApiState>
        </section>

        <section className="place-related-section" aria-labelledby="place-guides-title">
          <SectionHeading
            id="place-guides-title"
            eyebrow="Know the place, know the people"
            title="Local guides"
            description={`Verified guides available in ${stateName}.`}
          />
          <ApiState
            loading={guidesLoading}
            error={guidesError}
            empty={!guides.length}
            loadingMessage="Finding local guides…"
            emptyMessage="No verified guides are listed for this area yet."
            onRetry={() => setGuidesRetry((key) => key + 1)}
          >
            <div className="related-card-grid">
              {guides.map((guide) => (
                <article className="related-card guide-card" key={guide._id}>
                  {guide.userId?.avatar && <img className="guide-card__avatar" src={guide.userId.avatar} alt="" loading="lazy" />}
                  {guide.serviceType && <p className="related-card__eyebrow">{guide.serviceType}</p>}
                  <h3><Link to={`/guides/${guide._id}`}>{guide.userId?.name || 'Guide profile'}</Link></h3>
                  {guide.city && <p>{guide.city}</p>}
                  {guide.languages?.length > 0 && <p className="related-card__detail">{guide.languages.join(' · ')}</p>}
                  {Number.isFinite(guide.pricePerDay) && <p className="related-card__price">{formatFee(guide.pricePerDay)} <span>per day</span></p>}
                  {guide.rating > 0 && <p className="related-card__rating">★ {guide.rating}</p>}
                  <div className="related-card__actions">
                    <Link className="text-link" to={`/guides/${guide._id}`}>View profile →</Link>
                    <SaveButton type="guides" item={guide} label="guide" />
                  </div>
                </article>
              ))}
            </div>
          </ApiState>
        </section>

        <PhotoGallery targetType="Place" targetId={place._id} targetName={place.name} />
        <ReviewSection targetType="Place" targetId={place._id} targetName={place.name} />
      </Container>

      <Modal
        open={tripModalOpen}
        eyebrow="Trip planner"
        title={`Add ${place.name} to a trip`}
        onClose={() => !savingToTrip && setTripModalOpen(false)}
      >
        {tripsLoading ? (
          <p>Loading your trips…</p>
        ) : (
          <form className="booking-dialog__form" onSubmit={submitAddToTrip}>
            <label>
              <span>Choose a trip</span>
              <select
                className="bv-input"
                value={selectedTripId}
                onChange={(event) => setSelectedTripId(event.target.value)}
              >
                {userTrips.map((trip) => (
                  <option key={trip._id} value={trip._id}>
                    {trip.title || trip.states?.join(', ') || 'Saved itinerary'}
                  </option>
                ))}
                <option value="__new__">+ Create a new trip</option>
              </select>
            </label>
            {selectedTripId === '__new__' && (
              <label>
                <span>New trip title</span>
                <input
                  required
                  maxLength={200}
                  value={newTripTitle}
                  onChange={(event) => setNewTripTitle(event.target.value)}
                />
              </label>
            )}
            <label>
              <span>Day number</span>
              <input
                type="number"
                min="1"
                max="30"
                required
                value={targetDay}
                onChange={(event) => setTargetDay(event.target.value)}
              />
            </label>
            {tripModalError && <p className="auth-form__error" role="alert">{tripModalError}</p>}
            <Button type="submit" disabled={savingToTrip}>
              {savingToTrip ? 'Adding…' : 'Add to Trip'}
            </Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
