import { useEffect, useMemo, useState } from 'react';
import Badge from '../ui/Badge';
import MapView from './MapView';
import { planRoute } from '../../services/api';
import { extractCoordinates, formatDuration, isValidCoordinates } from '../../utils/geo';

export default function ItineraryMapSection({ dayPlans = [], groundedReferences = null }) {
  const [route, setRoute] = useState(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState('');
  const [profile, setProfile] = useState('driving');

  const { markers, waypoints } = useMemo(() => {
    const markerList = [];
    const waypointList = [];
    const seenCoords = new Set();
    let stopOrder = 0;

    for (const day of dayPlans || []) {
      for (const place of day.places || []) {
        const coords = extractCoordinates(place);
        if (coords && isValidCoordinates(coords.lat, coords.lng)) {
          stopOrder += 1;
          markerList.push({
            id: `${day.day}-${place.placeName}-${stopOrder}`,
            title: place.placeName,
            eyebrow: `Day ${day.day} · ${place.timeSlot || 'Stop'}`,
            subtitle: place.type || 'Attraction',
            meta: place.duration || '',
            category: 'trip',
            orderLabel: String(stopOrder),
            lat: coords.lat,
            lng: coords.lng,
            href: place.placeId ? `/places/${place.placeId}` : '',
          });

          const key = `${coords.lat.toFixed(4)},${coords.lng.toFixed(4)}`;
          if (!seenCoords.has(key)) {
            seenCoords.add(key);
            waypointList.push({ name: place.placeName, lat: coords.lat, lng: coords.lng });
          }
        }
      }

      if (day.hotelSuggestion) {
        const hCoords = extractCoordinates(day.hotelSuggestion);
        if (hCoords && isValidCoordinates(hCoords.lat, hCoords.lng)) {
          markerList.push({
            id: `hotel-${day.day}-${day.hotelSuggestion.name}`,
            title: day.hotelSuggestion.name,
            eyebrow: `Day ${day.day} Stay`,
            subtitle: day.hotelSuggestion.area || day.hotelSuggestion.category || 'Hotel',
            category: 'hotel',
            lat: hCoords.lat,
            lng: hCoords.lng,
            href: day.hotelSuggestion.hotelId ? `/hotels/${day.hotelSuggestion.hotelId}` : '',
          });
        }
      }
    }

    // Also include grounded catalog refs if stops lacked direct coordinates
    if (!markerList.length && groundedReferences) {
      for (const p of groundedReferences.places || []) {
        const coords = extractCoordinates(p);
        if (coords) {
          stopOrder += 1;
          markerList.push({
            id: p.id,
            title: p.name,
            eyebrow: p.type || 'Catalog Place',
            subtitle: p.cityName || '',
            category: 'place',
            orderLabel: String(stopOrder),
            lat: coords.lat,
            lng: coords.lng,
            href: `/places/${p.id}`,
          });
          waypointList.push({ name: p.name, lat: coords.lat, lng: coords.lng });
        }
      }
      for (const h of groundedReferences.hotels || []) {
        const coords = extractCoordinates(h);
        if (coords) {
          markerList.push({
            id: h.id,
            title: h.name,
            eyebrow: h.category || 'Hotel',
            subtitle: h.city || '',
            category: 'hotel',
            lat: coords.lat,
            lng: coords.lng,
            href: `/hotels/${h.id}`,
          });
        }
      }
    }

    return { markers: markerList, waypoints: waypointList };
  }, [dayPlans, groundedReferences]);

  useEffect(() => {
    if (waypoints.length < 2) {
      setRoute(null);
      setRouteError('');
      return undefined;
    }

    let active = true;
    setLoadingRoute(true);
    setRouteError('');
    planRoute(waypoints.slice(0, 20), profile)
      .then((data) => {
        if (active) setRoute(data.route);
      })
      .catch(() => {
        if (active) setRouteError('Unable to compute route right now.');
      })
      .finally(() => {
        if (active) setLoadingRoute(false);
      });

    return () => {
      active = false;
    };
  }, [waypoints, profile]);

  if (!markers.length) return null;

  return (
    <section className="itinerary-map-section" aria-labelledby="itinerary-map-title">
      <div className="itinerary-map-section__header">
        <div>
          <p className="bv-section-heading__eyebrow">Geospatial route overview</p>
          <h2 id="itinerary-map-title">Itinerary map &amp; estimated route</h2>
        </div>
        {waypoints.length >= 2 && (
          <label className="itinerary-map-profile">
            <span>Travel profile</span>
            <select className="bv-input" value={profile} onChange={(event) => setProfile(event.target.value)}>
              <option value="driving">Driving / Cab</option>
              <option value="cycling">Cycling</option>
              <option value="walking">Walking</option>
            </select>
          </label>
        )}
      </div>

      <MapView
        markers={markers}
        routeGeometry={route?.geometry}
        showFilters
        height="24rem"
      />

      {loadingRoute && <p className="itinerary-map-status">Calculating approximate route…</p>}
      {routeError && <p className="itinerary-map-status" role="alert">{routeError}</p>}

      {route && (
        <div className="itinerary-route-summary">
          <div className="itinerary-route-summary__top">
            <div>
              <span>Total estimated distance</span>
              <strong>{route.totalDistanceKm} km</strong>
            </div>
            <div>
              <span>Estimated travel time</span>
              <strong>{formatDuration(route.totalDurationMinutes)}</strong>
            </div>
            <Badge variant={route.provider === 'osrm-public' ? 'brand' : 'accent'}>
              {route.provider === 'osrm-public' ? 'OSRM / OpenStreetMap Estimate' : 'Straight-line Estimate'}
            </Badge>
          </div>
          {route.legs?.length > 0 && (
            <ol className="itinerary-route-legs">
              {route.legs.map((leg, idx) => (
                <li key={`${leg.from}-${leg.to}-${idx}`}>
                  <span>{leg.from} → {leg.to}</span>
                  <strong>{leg.distanceKm} km · {formatDuration(leg.durationMinutes)}</strong>
                </li>
              ))}
            </ol>
          )}
          <p className="budget-disclaimer">{route.limitation}</p>
        </div>
      )}
    </section>
  );
}
