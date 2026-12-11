import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Container from '../components/common/Container';
import SectionHeading from '../components/common/SectionHeading';
import ApiState from '../components/common/ApiState';
import GuideCard from '../components/travel/GuideCard';
import GuideFilters from '../components/travel/GuideFilters';
import { getGuideFacets, getGuides, getStates } from '../services/api';

const emptyFilters = {
  search: '',
  state: '',
  serviceType: '',
  language: '',
  minPrice: '',
  maxPrice: '',
  sort: 'recommended',
};
const pageSize = 12;

function filtersFromParams(searchParams) {
  return {
    search: searchParams.get('q') || '',
    state: searchParams.get('state') || '',
    serviceType: searchParams.get('serviceType') || '',
    language: searchParams.get('language') || '',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    sort: searchParams.get('sort') || 'recommended',
  };
}

export default function Guides() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialFilters = filtersFromParams(searchParams);
  const initialPage = Math.max(1, Number(searchParams.get('page')) || 1);

  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [states, setStates] = useState([]);
  const [serviceTypes, setServiceTypes] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [guides, setGuides] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(initialPage);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  function syncUrl(nextFilters, nextPage = 1) {
    const params = {};
    if (nextFilters.search) params.q = nextFilters.search;
    if (nextFilters.state) params.state = nextFilters.state;
    if (nextFilters.serviceType) params.serviceType = nextFilters.serviceType;
    if (nextFilters.language) params.language = nextFilters.language;
    if (nextFilters.minPrice) params.minPrice = nextFilters.minPrice;
    if (nextFilters.maxPrice) params.maxPrice = nextFilters.maxPrice;
    if (nextFilters.sort && nextFilters.sort !== 'recommended') params.sort = nextFilters.sort;
    if (nextPage > 1) params.page = String(nextPage);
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

    getGuideFacets()
      .then((data) => {
        if (!active) return;
        setServiceTypes(data.serviceTypes || []);
        setLanguages(data.languages || []);
      })
      .catch(() => {
        if (active) {
          setServiceTypes([]);
          setLanguages([]);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    getGuides({
      q: appliedFilters.search,
      state: appliedFilters.state,
      serviceType: appliedFilters.serviceType,
      language: appliedFilters.language,
      minPrice: appliedFilters.minPrice,
      maxPrice: appliedFilters.maxPrice,
      ...(appliedFilters.sort && appliedFilters.sort !== 'recommended' && { sort: appliedFilters.sort }),
      page: String(page),
      limit: String(pageSize),
    })
      .then((data) => {
        if (!active) return;
        setGuides(data.guides || []);
        setTotal(data.total || 0);
      })
      .catch(() => {
        if (!active) return;
        setGuides([]);
        setTotal(0);
        setError('unavailable');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [appliedFilters, page, retryKey]);

  const statesBySlug = useMemo(
    () => Object.fromEntries(states.map((state) => [state.slug, state.name])),
    [states],
  );
  const resultPages = Math.ceil(total / pageSize);

  function handleFilterChange(nextFilters, applyImmediately = false) {
    setFilters(nextFilters);
    if (applyImmediately) {
      setPage(1);
      setAppliedFilters({ ...nextFilters });
      syncUrl(nextFilters, 1);
    }
  }

  function submitSearch(event) {
    event.preventDefault();
    setPage(1);
    const committed = { ...filters };
    setAppliedFilters(committed);
    syncUrl(committed, 1);
  }

  function clearFilters() {
    setFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
    setPage(1);
    setSearchParams({}, { replace: true });
  }

  const hasFilters = Object.entries(appliedFilters).some(([k, v]) => k !== 'sort' && Boolean(v));

  return (
    <div className="guides-page">
      <section className="guides-intro" aria-labelledby="guides-title">
        <Container>
          <SectionHeading
            id="guides-title"
            level={1}
            eyebrow="Meet the people who know"
            title="Find a local guide"
            description="Discover verified local guides by destination, service, language, and daily rate."
          />
          <GuideFilters
            filters={filters}
            states={states}
            serviceTypes={serviceTypes}
            languages={languages}
            onChange={handleFilterChange}
            onSubmit={submitSearch}
            onClear={clearFilters}
          />
        </Container>
      </section>

      <section className="guide-results section-space" aria-labelledby="guide-results-title">
        <Container>
          <div className="guide-results__heading">
            <div>
              <p className="bv-section-heading__eyebrow">Local knowledge, personal perspective</p>
              <h2 id="guide-results-title">{total ? `${total} verified guides` : 'Available guides'}</h2>
            </div>
            <div className="guide-results__right">
              {!loading && !error && total > 0 && <p>Page {page} of {resultPages}</p>}
              <Link className="bv-button bv-button--secondary" to="/guide-portal">
                Become / Manage Guide Profile
              </Link>
            </div>
          </div>
          <ApiState
            loading={loading}
            error={error}
            empty={!guides.length}
            loadingMessage="Finding local guides…"
            emptyMessage={hasFilters
              ? 'No guides match these filters. Try a different search or clear the filters.'
              : 'No verified guides are available yet.'}
            onRetry={() => setRetryKey((key) => key + 1)}
          >
            <div className="guide-results__grid">
              {guides.map((guide) => (
                <GuideCard key={guide._id} guide={guide} stateName={statesBySlug[guide.stateSlug]} />
              ))}
            </div>
            {total > pageSize && (
              <nav className="guide-pagination" aria-label="Guide result pages">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    const nextPage = page - 1;
                    setPage(nextPage);
                    syncUrl(appliedFilters, nextPage);
                  }}
                >
                  Previous
                </button>
                <span>Page {page} of {resultPages}</span>
                <button
                  type="button"
                  disabled={page >= resultPages}
                  onClick={() => {
                    const nextPage = page + 1;
                    setPage(nextPage);
                    syncUrl(appliedFilters, nextPage);
                  }}
                >
                  Next
                </button>
              </nav>
            )}
          </ApiState>
        </Container>
      </section>
    </div>
  );
}
