import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Container from '../components/common/Container';
import SectionHeading from '../components/common/SectionHeading';
import ApiState from '../components/common/ApiState';
import HotelCard from '../components/travel/HotelCard';
import HotelFilters from '../components/travel/HotelFilters';
import { getHotelFacets, getHotels, getStates } from '../services/api';

const emptyFilters = {
  city: '',
  state: '',
  category: '',
  minPrice: '',
  maxPrice: '',
  amenities: [],
  sort: 'featured',
};
const pageSize = 12;

function filtersFromParams(searchParams) {
  const amenitiesParam = searchParams.get('amenities') || '';
  return {
    city: searchParams.get('q') || searchParams.get('city') || '',
    state: searchParams.get('state') || '',
    category: searchParams.get('category') || '',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    amenities: amenitiesParam ? amenitiesParam.split(',').map((s) => s.trim()).filter(Boolean) : [],
    sort: searchParams.get('sort') || 'featured',
  };
}

export default function Hotels() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialFromUrl = filtersFromParams(searchParams);
  const initialPage = Math.max(1, Number(searchParams.get('page')) || 1);

  const [filters, setFilters] = useState(initialFromUrl);
  const [appliedFilters, setAppliedFilters] = useState(initialFromUrl);
  const [states, setStates] = useState([]);
  const [categories, setCategories] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(initialPage);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  function syncUrl(nextFilters, nextPage = 1) {
    const params = {};
    if (nextFilters.city) params.city = nextFilters.city;
    if (nextFilters.state) params.state = nextFilters.state;
    if (nextFilters.category) params.category = nextFilters.category;
    if (nextFilters.minPrice) params.minPrice = nextFilters.minPrice;
    if (nextFilters.maxPrice) params.maxPrice = nextFilters.maxPrice;
    if (nextFilters.amenities?.length) params.amenities = nextFilters.amenities.join(',');
    if (nextFilters.sort && nextFilters.sort !== 'featured') params.sort = nextFilters.sort;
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

    getHotelFacets()
      .then((data) => {
        if (!active) return;
        setCategories(data.categories || []);
        setAmenities(data.amenities || []);
      })
      .catch(() => {
        if (active) {
          setCategories([]);
          setAmenities([]);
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

    getHotels({
      q: appliedFilters.city,
      state: appliedFilters.state,
      category: appliedFilters.category,
      minPrice: appliedFilters.minPrice,
      maxPrice: appliedFilters.maxPrice,
      amenities: appliedFilters.amenities.join(','),
      ...(appliedFilters.sort && appliedFilters.sort !== 'featured' && { sort: appliedFilters.sort }),
      page: String(page),
      limit: String(pageSize),
    })
      .then((data) => {
        if (!active) return;
        setHotels(data.hotels || []);
        setTotal(data.total || 0);
      })
      .catch(() => {
        if (!active) return;
        setHotels([]);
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

  const statesBySlug = Object.fromEntries(states.map((state) => [state.slug, state]));

  function handleFilterChange(nextFilters, applyImmediately = false) {
    setFilters(nextFilters);
    if (applyImmediately) {
      const committed = { ...nextFilters, amenities: [...(nextFilters.amenities || [])] };
      setPage(1);
      setAppliedFilters(committed);
      syncUrl(committed, 1);
    }
  }

  function searchHotels(event) {
    event.preventDefault();
    const committed = { ...filters, amenities: [...filters.amenities] };
    setPage(1);
    setAppliedFilters(committed);
    syncUrl(committed, 1);
  }

  function clearFilters() {
    setFilters(emptyFilters);
    setPage(1);
    setAppliedFilters(emptyFilters);
    setSearchParams({}, { replace: true });
  }

  return (
    <div className="hotels-page">
      <section className="hotels-intro" aria-labelledby="hotels-title">
        <Container>
          <SectionHeading
            id="hotels-title"
            level={1}
            eyebrow="Stay somewhere memorable"
            title="Find your stay"
            description="Search hotels across India and narrow the options by location, price, category, and amenities."
          />
          <HotelFilters
            filters={filters}
            states={states}
            categories={categories}
            amenities={amenities}
            onChange={handleFilterChange}
            onSubmit={searchHotels}
            onClear={clearFilters}
          />
        </Container>
      </section>

      <section className="hotel-results section-space" aria-labelledby="hotel-results-title">
        <Container>
          <div className="hotel-results__heading">
            <div>
              <p className="bv-section-heading__eyebrow">RoveIndia stays</p>
              <h2 id="hotel-results-title">{total ? `${total} stays to explore` : 'Available stays'}</h2>
            </div>
            {!loading && !error && total > 0 && <p>Page {page} of {Math.ceil(total / pageSize)}</p>}
          </div>
          <ApiState
            loading={loading}
            error={error}
            empty={!hotels.length}
            loadingMessage="Searching stays…"
            emptyMessage={Object.entries(appliedFilters).some(([k, value]) => k !== 'sort' && (Array.isArray(value) ? value.length : Boolean(value)))
              ? 'No stays match these filters. Try another search or clear the filters.'
              : 'No hotels are available yet.'}
            onRetry={() => setRetryKey((key) => key + 1)}
          >
            <div className="hotel-results__grid">
              {hotels.map((hotel) => (
                <HotelCard key={hotel._id} hotel={hotel} stateName={statesBySlug[hotel.stateSlug]?.name || hotel.stateSlug} />
              ))}
            </div>
            {total > pageSize && (
              <nav className="hotel-pagination" aria-label="Hotel result pages">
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
                <span>Page {page} of {Math.ceil(total / pageSize)}</span>
                <button
                  type="button"
                  disabled={page >= Math.ceil(total / pageSize)}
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
