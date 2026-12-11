import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { escapeHtml, isValidCoordinates } from '../../utils/geo';

const CATEGORY_COLORS = {
  place: '#134e43',
  hotel: '#b3663e',
  state: '#2b7a69',
  trip: '#0c3930',
};

const CATEGORY_LABELS = {
  place: 'Places',
  hotel: 'Hotels',
  state: 'States',
  trip: 'Trip stops',
};

function createMarkerIcon(category = 'place', labelText = '') {
  const color = CATEGORY_COLORS[category] || CATEGORY_COLORS.place;
  if (labelText) {
    return L.divIcon({
      className: 'bv-map-pin-wrap',
      html: `<span class="bv-map-pin bv-map-pin--numbered" style="background:${color}">${escapeHtml(labelText)}</span>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      popupAnchor: [0, -14],
    });
  }
  return L.divIcon({
    className: 'bv-map-pin-wrap',
    html: `<span class="bv-map-pin" style="background:${color}"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    popupAnchor: [0, -10],
  });
}

export default function MapView({
  markers = [],
  routeGeometry = null,
  center = [22.9734, 78.6569],
  zoom = 5,
  height = '24rem',
  showFilters = false,
  emptyMessage = 'No valid coordinates available to display on the map.',
  className = '',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const [hiddenCategories, setHiddenCategories] = useState([]);

  const validMarkers = useMemo(
    () => (markers || []).filter((m) => m && isValidCoordinates(m.lat, m.lng)),
    [markers],
  );

  const presentCategories = useMemo(
    () => [...new Set(validMarkers.map((m) => m.category || 'place'))],
    [validMarkers],
  );

  const visibleMarkers = useMemo(
    () => validMarkers.filter((m) => !hiddenCategories.includes(m.category || 'place')),
    [validMarkers, hiddenCategories],
  );

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const initialCenter = validMarkers[0]
      ? [Number(validMarkers[0].lat), Number(validMarkers[0].lng)]
      : center;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom,
      preferCanvas: true,
      scrollWheelZoom: false,
      zoomControl: true,
      tapTolerance: 15,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize({ animate: false });
      });
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      if (resizeObserver) resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const boundsPoints = [];

    visibleMarkers.forEach((marker) => {
      const lat = Number(marker.lat);
      const lng = Number(marker.lng);
      boundsPoints.push([lat, lng]);

      const leafletMarker = L.marker([lat, lng], {
        icon: createMarkerIcon(marker.category || 'place', marker.orderLabel || ''),
      });

      const popupParts = [
        `<div class="bv-map-popup">`,
        marker.eyebrow ? `<span class="bv-map-popup__eyebrow">${escapeHtml(marker.eyebrow)}</span>` : '',
        `<strong>${escapeHtml(marker.title || 'Location')}</strong>`,
        marker.subtitle ? `<p>${escapeHtml(marker.subtitle)}</p>` : '',
        marker.meta ? `<p class="bv-map-popup__meta">${escapeHtml(marker.meta)}</p>` : '',
        marker.href ? `<a href="${escapeHtml(marker.href)}">Open details →</a>` : '',
        `</div>`,
      ].join('');

      leafletMarker.bindPopup(popupParts, { maxWidth: 260 });
      leafletMarker.addTo(group);
    });

    const coordsList = Array.isArray(routeGeometry?.coordinates)
      ? routeGeometry.coordinates
      : Array.isArray(routeGeometry)
        ? routeGeometry
        : [];

    const latLngLine = coordsList
      .map((pt) => {
        if (Array.isArray(pt) && pt.length >= 2) {
          return isValidCoordinates(pt[1], pt[0]) ? [Number(pt[1]), Number(pt[0])] : null;
        }
        if (pt && isValidCoordinates(pt.lat, pt.lng)) {
          return [Number(pt.lat), Number(pt.lng)];
        }
        return null;
      })
      .filter(Boolean);

    if (latLngLine.length >= 2) {
      L.polyline(latLngLine, {
        color: '#134e43',
        weight: 4,
        opacity: 0.85,
      }).addTo(group);
      latLngLine.forEach((pt) => boundsPoints.push(pt));
    }

    if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], Math.max(zoom, 11), { animate: false });
    } else if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36], maxZoom: 13, animate: false });
    } else if (isValidCoordinates(center[0], center[1])) {
      map.setView(center, zoom, { animate: false });
    }
  }, [visibleMarkers, routeGeometry, center, zoom]);

  function toggleCategory(cat) {
    setHiddenCategories((current) => (
      current.includes(cat) ? current.filter((c) => c !== cat) : [...current, cat]
    ));
  }

  return (
    <div className={`bv-map-wrapper${className ? ` ${className}` : ''}`}>
      {showFilters && presentCategories.length > 1 && (
        <div className="bv-map-filters" role="group" aria-label="Filter map markers">
          {presentCategories.map((cat) => {
            const active = !hiddenCategories.includes(cat);
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                className={`bv-map-filter-btn${active ? ' bv-map-filter-btn--active' : ''}`}
                onClick={() => toggleCategory(cat)}
              >
                <span className="bv-map-filter-dot" style={{ backgroundColor: CATEGORY_COLORS[cat] || '#134e43' }} />
                {CATEGORY_LABELS[cat] || cat}
              </button>
            );
          })}
        </div>
      )}

      {!validMarkers.length && !routeGeometry ? (
        <div className="bv-map-empty" role="status">{emptyMessage}</div>
      ) : (
        <div
          ref={containerRef}
          className="bv-map-canvas"
          style={{ height }}
          aria-label="Interactive OpenStreetMap view"
        />
      )}
    </div>
  );
}
