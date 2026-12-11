import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import StateCard from '../components/travel/StateCard';
import SectionHeading from '../components/common/SectionHeading';
import ApiState from '../components/common/ApiState';
import { getStates } from '../services/api';

const regions = [
  { key: '', label: 'All Regions' },
  { key: 'north', label: 'North' },
  { key: 'south', label: 'South' },
  { key: 'west', label: 'West' },
  { key: 'east', label: 'East' },
  { key: 'northeast', label: 'Northeast' },
  { key: 'central', label: 'Central' },
];

export default function States() {
  const [searchParams, setSearchParams] = useSearchParams();
  const regionFromUrl = searchParams.get('region') || '';
  const featuredFromUrl = searchParams.get('featured') === 'true';
  const searchFromUrl = searchParams.get('search') || '';

  const [states, setStates] = useState([]);
  const [search, setSearch] = useState(searchFromUrl);
  const [appliedSearch, setAppliedSearch] = useState(searchFromUrl);
  const [activeRegion, setActiveRegion] = useState(regionFromUrl);
  const [featuredOnly, setFeaturedOnly] = useState(featuredFromUrl);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    setActiveRegion(regionFromUrl);
    setFeaturedOnly(featuredFromUrl);
    setSearch(searchFromUrl);
    setAppliedSearch(searchFromUrl);
  }, [regionFromUrl, featuredFromUrl, searchFromUrl]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedSearch(search.trim());
    }, 180);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    getStates({
      ...(activeRegion && { region: activeRegion }),
      ...(featuredOnly && { featured: 'true' }),
      ...(appliedSearch && { search: appliedSearch }),
    })
      .then((data) => {
        if (active) setStates(data.states || []);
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
  }, [activeRegion, featuredOnly, appliedSearch, retryKey]);

  const filteredStates = useMemo(() => states, [states]);

  function updateParams(next = {}) {
    const region = next.region !== undefined ? next.region : activeRegion;
    const featured = next.featured !== undefined ? next.featured : featuredOnly;
    const q = next.search !== undefined ? next.search : search.trim();
    const params = {};
    if (region) params.region = region;
    if (featured) params.featured = 'true';
    if (q) params.search = q;
    setSearchParams(params, { replace: true });
  }

  function selectRegion(regionKey) {
    setActiveRegion(regionKey);
    updateParams({ region: regionKey });
  }

  function toggleFeatured() {
    const next = !featuredOnly;
    setFeaturedOnly(next);
    updateParams({ featured: next });
  }

  function clearFilters() {
    setActiveRegion('');
    setFeaturedOnly(false);
    setSearch('');
    setAppliedSearch('');
    setSearchParams({}, { replace: true });
  }

  const hasFilters = Boolean(activeRegion || featuredOnly || search.trim());

  return (
    <section className="states-page" aria-labelledby="states-title">
      <div className="states-page__header">
        <SectionHeading
          id="states-title"
          level={1}
          eyebrow="One country, many worlds"
          title="Explore Indian destinations"
          description="Browse states and union territories across India and open any destination to see places, climate, and budget insights."
        />
        <div className="states-toolbar">
          <div className="region-filter-bar" role="tablist" aria-label="Filter states by region">
            {regions.map((region) => (
              <button
                key={region.key || 'all'}
                type="button"
                role="tab"
                aria-selected={activeRegion === region.key}
                className={`region-pill${activeRegion === region.key ? ' region-pill--active' : ''}`}
                onClick={() => selectRegion(region.key)}
              >
                {region.label}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={featuredOnly}
              className={`region-pill${featuredOnly ? ' region-pill--active' : ''}`}
              onClick={toggleFeatured}
            >
              Featured only
            </button>
            {hasFilters && (
              <button className="clear-filter" type="button" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
          <label className="states-search">
            <span className="visually-hidden">Filter states by name</span>
            <input
              className="bv-input"
              type="search"
              value={search}
              onChange={(event) => {
                const val = event.target.value;
                setSearch(val);
                updateParams({ search: val.trim() });
              }}
              placeholder="Filter states, capitals, or tags…"
            />
          </label>
        </div>
      </div>
      <ApiState
        loading={loading}
        error={error}
        empty={!filteredStates.length}
        loadingMessage="Loading states…"
        emptyMessage={hasFilters ? 'No destinations match your filter.' : 'No states are available yet.'}
        onRetry={() => setRetryKey((key) => key + 1)}
      >
        <div className="state-grid state-grid--listing">
          {filteredStates.map((state) => <StateCard key={state.slug} state={state} />)}
        </div>
      </ApiState>
    </section>
  );
}
