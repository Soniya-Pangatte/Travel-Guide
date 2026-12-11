import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Container from '../components/common/Container';
import SectionHeading from '../components/common/SectionHeading';
import ApiState from '../components/common/ApiState';
import Button from '../components/ui/Button';
import MapView from '../components/maps/MapView';
import DestinationCard from '../components/travel/DestinationCard';
import StateCard from '../components/travel/StateCard';
import { getPlaceFacets, getPlaces, getStates } from '../services/api';
import { extractCoordinates } from '../utils/geo';

const pageSize = 12;
const REGIONS = [
  { key: 'north', label: 'North India' },
  { key: 'south', label: 'South India' },
  { key: 'west', label: 'West India' },
  { key: 'east', label: 'East India' },
  { key: 'northeast', label: 'Northeast India' },
  { key: 'central', label: 'Central India' },
];

export default function Explore() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryFromUrl = searchParams.get('q') || '';
  const stateFromUrl = searchParams.get('state') || '';
  const regionFromUrl = searchParams.get('region') || '';
  const typeFromUrl = searchParams.get('type') || '';
  const featuredFromUrl = searchParams.get('featured') === 'true';
  const sortFromUrl = searchParams.get('sort') || 'featured';
  const pageFromUrl = Math.max(1, Number(searchParams.get('page')) || 1);

  const [searchInput, setSearchInput] = useState(queryFromUrl);
  const [searchTerm, setSearchTerm] = useState(queryFromUrl.trim());
  const [selectedState, setSelectedState] = useState(stateFromUrl);
  const [selectedRegion, setSelectedRegion] = useState(regionFromUrl);
  const [selectedType, setSelectedType] = useState(typeFromUrl);
  const [featuredOnly, setFeaturedOnly] = useState(featuredFromUrl);
  const [sortBy, setSortBy] = useState(sortFromUrl);
  const [page, setPage] = useState(pageFromUrl);
  const [states, setStates] = useState([]);
  const [places, setPlaces] = useState([]);
  const [total, setTotal] = useState(0);
  const [placeTypes, setPlaceTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showMap, setShowMap] = useState(true);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    setSearchInput(queryFromUrl);
    setSearchTerm(queryFromUrl.trim());
    setSelectedState(stateFromUrl);
    setSelectedRegion(regionFromUrl);
    setSelectedType(typeFromUrl);
    setFeaturedOnly(featuredFromUrl);
    setSortBy(sortFromUrl);
    setPage(pageFromUrl);
  }, [queryFromUrl, stateFromUrl, regionFromUrl, typeFromUrl, featuredFromUrl, sortFromUrl, pageFromUrl]);

  function syncUrlParams(overrides = {}) {
    const next = {
      q: overrides.q !== undefined ? overrides.q : searchTerm,
      state: overrides.state !== undefined ? overrides.state : selectedState,
      region: overrides.region !== undefined ? overrides.region : selectedRegion,
      type: overrides.type !== undefined ? overrides.type : selectedType,
      featured: overrides.featured !== undefined ? overrides.featured : featuredOnly,
      sort: overrides.sort !== undefined ? overrides.sort : sortBy,
      page: overrides.page !== undefined ? overrides.page : page,
    };
    const params = {};
    if (next.q) params.q = next.q;
    if (next.state) params.state = next.state;
    if (next.region) params.region = next.region;
    if (next.type) params.type = next.type;
    if (next.featured) params.featured = 'true';
    if (next.sort && next.sort !== 'featured') params.sort = next.sort;
    if (next.page > 1) params.page = String(next.page);
    setSearchParams(params, { replace: true });
  }

  useEffect(() => {
    let active = true;
    getStates()
      .then((data) => {
        if (active) setStates(data.states || []);
      })
      .catch(() => {
        if (active) setStates([]);
      });

    getPlaceFacets()
      .then((data) => {
        if (active) setPlaceTypes(data.types || []);
      })
      .catch(() => {
        if (active) setPlaceTypes([]);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    getPlaces({
      ...(selectedState && { state: selectedState }),
      ...(selectedRegion && { region: selectedRegion }),
      ...(selectedType && { type: selectedType }),
      ...(featuredOnly && { featured: 'true' }),
      ...(sortBy && sortBy !== 'featured' && { sort: sortBy }),
      ...(searchTerm && { q: searchTerm }),
      page: String(page),
      limit: String(pageSize),
    })
      .then((placeData) => {
        if (!active) return;
        setPlaces(placeData.places || []);
        setTotal(placeData.total || 0);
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
  }, [selectedState, selectedRegion, selectedType, featuredOnly, sortBy, searchTerm, page, retryKey]);

  const statesBySlug = useMemo(
    () => Object.fromEntries(states.map((state) => [state.slug, state])),
    [states],
  );
  const matchingStates = useMemo(() => {
    const query = searchTerm.toLowerCase();
    if (!query) return [];
    return states.filter((state) => [state.name, state.tagline, state.region, state.topTags?.join(' ')]
      .filter(Boolean).join(' ').toLowerCase().includes(query));
  }, [states, searchTerm]);

  const hasFilters = Boolean(searchTerm || selectedState || selectedRegion || selectedType || featuredOnly);

  const mapMarkers = useMemo(() => {
    const placeMarkers = places
      .map((place) => {
        const coords = extractCoordinates(place);
        if (!coords) return null;
        return {
          id: place._id,
          title: place.name,
          eyebrow: place.type || 'Place',
          subtitle: [place.cityName, statesBySlug[place.stateSlug]?.name].filter(Boolean).join(', '),
          meta: place.rating > 0 ? `★ ${place.rating}` : '',
          category: 'place',
          lat: coords.lat,
          lng: coords.lng,
          href: `/places/${place._id}`,
        };
      })
      .filter(Boolean);

    const stateList = searchTerm
      ? matchingStates
      : hasFilters
        ? (selectedState && statesBySlug[selectedState] ? [statesBySlug[selectedState]] : [])
        : states.slice(0, 12);

    const stateMarkers = stateList
      .map((state) => {
        const coords = extractCoordinates(state);
        if (!coords) return null;
        return {
          id: `state-${state.slug}`,
          title: state.name,
          eyebrow: state.region ? `${state.region} India` : 'State',
          subtitle: state.tagline || state.capital || '',
          category: 'state',
          lat: coords.lat,
          lng: coords.lng,
          href: `/states/${state.slug}`,
        };
      })
      .filter(Boolean);

    return [...placeMarkers, ...stateMarkers];
  }, [places, states, matchingStates, searchTerm, hasFilters, selectedState, statesBySlug]);

  function submitSearch(event) {
    event.preventDefault();
    const query = searchInput.trim();
    setPage(1);
    setSearchTerm(query);
    syncUrlParams({ q: query, page: 1 });
  }

  function clearFilters() {
    setSearchInput('');
    setSearchTerm('');
    setSelectedState('');
    setSelectedRegion('');
    setSelectedType('');
    setFeaturedOnly(false);
    setSortBy('featured');
    setPage(1);
    setSearchParams({}, { replace: true });
  }

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="explore-page">
      <section className="explore-intro" aria-labelledby="explore-title">
        <Container>
          <SectionHeading
            id="explore-title"
            level={1}
            eyebrow="Find your way around India"
            title="Explore destinations"
            description="Search real places and states, then narrow the journey to what you want to see."
          />
          <form className="explore-controls" onSubmit={submitSearch}>
            <label className="explore-search">
              <span>Destination</span>
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search places, cities, or states"
              />
            </label>
            <label className="explore-select">
              <span>State</span>
              <select
                value={selectedState}
                onChange={(event) => {
                  const val = event.target.value;
                  setSelectedState(val);
                  setPage(1);
                  syncUrlParams({ state: val, page: 1 });
                }}
              >
                <option value="">All states</option>
                {states.map((state) => <option key={state.slug} value={state.slug}>{state.name}</option>)}
              </select>
            </label>
            <label className="explore-select">
              <span>Region</span>
              <select
                value={selectedRegion}
                onChange={(event) => {
                  const val = event.target.value;
                  setSelectedRegion(val);
                  setPage(1);
                  syncUrlParams({ region: val, page: 1 });
                }}
              >
                <option value="">All regions</option>
                {REGIONS.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
              </select>
            </label>
            <label className="explore-select">
              <span>Category</span>
              <select
                value={selectedType}
                onChange={(event) => {
                  const val = event.target.value;
                  setSelectedType(val);
                  setPage(1);
                  syncUrlParams({ type: val, page: 1 });
                }}
              >
                <option value="">All categories</option>
                {placeTypes.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </label>
            <label className="explore-select">
              <span>Sort by</span>
              <select
                value={sortBy}
                onChange={(event) => {
                  const val = event.target.value;
                  setSortBy(val);
                  setPage(1);
                  syncUrlParams({ sort: val, page: 1 });
                }}
              >
                <option value="featured">Featured</option>
                <option value="rating">Highest rated</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </label>
            <label className="explore-select">
              <span>Curated</span>
              <select
                value={featuredOnly ? 'true' : ''}
                onChange={(event) => {
                  const val = event.target.value === 'true';
                  setFeaturedOnly(val);
                  setPage(1);
                  syncUrlParams({ featured: val, page: 1 });
                }}
              >
                <option value="">All places</option>
                <option value="true">Featured only</option>
              </select>
            </label>
            <Button type="submit">Search</Button>
          </form>
        </Container>
      </section>

      <section className="explore-results section-space" aria-labelledby="explore-results-title">
        <Container>
          <div className="explore-results__heading">
            <div>
              <p className="bv-section-heading__eyebrow">From the destination guide</p>
              <h2 id="explore-results-title">{searchTerm ? `Results for “${searchTerm}”` : 'Places to discover'}</h2>
            </div>
            <div className="explore-results__toolbar">
              <Button variant="secondary" type="button" onClick={() => setShowMap((v) => !v)}>
                {showMap ? 'Hide Map' : 'Show Map'}
              </Button>
              {(hasFilters || sortBy !== 'featured') && (
                <button className="clear-filter" type="button" onClick={clearFilters}>Clear filters</button>
              )}
            </div>
          </div>

          {showMap && !loading && !error && mapMarkers.length > 0 && (
            <div className="explore-map-panel">
              <MapView markers={mapMarkers} showFilters height="22rem" />
            </div>
          )}

          {searchTerm && matchingStates.length > 0 && (
            <div className="matching-states">
              <h3>Matching states</h3>
              <div className="matching-states__grid">
                {matchingStates.slice(0, 4).map((state) => <StateCard key={state.slug} state={state} />)}
              </div>
            </div>
          )}

          <ApiState
            loading={loading}
            error={error}
            empty={!places.length}
            loadingMessage="Searching the destination guide…"
            emptyMessage={hasFilters
              ? 'No places match these filters. Try another search or clear the filters.'
              : 'No places are available yet.'}
            onRetry={() => setRetryKey((key) => key + 1)}
          >
            <div className="explore-place-grid">
              {places.map((place) => (
                <DestinationCard
                  key={place._id}
                  place={place}
                  state={statesBySlug[place.stateSlug]}
                />
              ))}
            </div>
            {total > pageSize && (
              <nav className="hotel-pagination" aria-label="Place result pages">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    const nextPage = page - 1;
                    setPage(nextPage);
                    syncUrlParams({ page: nextPage });
                  }}
                >
                  Previous
                </button>
                <span>Page {page} of {totalPages}</span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => {
                    const nextPage = page + 1;
                    setPage(nextPage);
                    syncUrlParams({ page: nextPage });
                  }}
                >
                  Next
                </button>
              </nav>
            )}
          </ApiState>
          {!loading && !error && total > 0 && (
            <p className="explore-results__count">
              Showing {places.length} of {total} places.
            </p>
          )}
          <Link className="text-link explore-results__states-link" to="/states">
            Browse all states <span aria-hidden="true">→</span>
          </Link>
        </Container>
      </section>
    </div>
  );
}
