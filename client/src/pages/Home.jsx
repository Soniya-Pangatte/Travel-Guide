import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Container from '../components/common/Container';
import SectionHeading from '../components/common/SectionHeading';
import ApiState from '../components/common/ApiState';
import Reveal from '../components/common/Reveal';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import DestinationCard from '../components/travel/DestinationCard';
import ExploreCategoryCard from '../components/travel/ExploreCategoryCard';
import HotelCard from '../components/travel/HotelCard';
import StateCard from '../components/travel/StateCard';
import VerifiedMedia from '../components/common/VerifiedMedia';
import { getHotels, getPlaces, getStates } from '../services/api';
import { getStateImage, heroImage } from '../utils/destinationImages';

const categories = [
  { index: '01', name: 'Mountains', terms: ['mountain', 'trek', 'snow', 'alpine', 'scenic'] },
  { index: '02', name: 'Beaches', terms: ['beach', 'coastal', 'backwater', 'waterfront'] },
  { index: '03', name: 'Heritage', terms: ['heritage', 'fort', 'palace', 'history', 'mughal'] },
  { index: '04', name: 'Wildlife', terms: ['wildlife', 'tiger', 'forest', 'nature', 'park'] },
  { index: '05', name: 'Spiritual', terms: ['spiritual', 'temple', 'monastery', 'pilgrimage'] },
  { index: '06', name: 'Adventure', terms: ['adventure', 'trek', 'rafting', 'safari', 'watersports'] },
];

const regions = [
  { key: '', label: 'All Regions' },
  { key: 'north', label: 'North' },
  { key: 'south', label: 'South' },
  { key: 'west', label: 'West' },
  { key: 'east', label: 'East' },
  { key: 'northeast', label: 'Northeast' },
  { key: 'central', label: 'Central' },
];

const quickSearches = ['Rajasthan', 'Kerala', 'Goa', 'Ladakh'];

const inspirationStories = [
  {
    eyebrow: 'Heritage Trail',
    title: 'Forts, stepwells & pink sandstone mornings',
    description: 'Pair Amber Fort and City Palace with quiet rooftop breakfasts in old Jaipur.',
    image: getStateImage('rajasthan'),
    to: '/explore?q=Rajasthan',
  },
  {
    eyebrow: 'Slow Waters',
    title: 'Houseboats, spices & coastal backwaters',
    description: 'Drift past Alleppey palms and misty Munnar tea ridges at an unhurried pace.',
    image: getStateImage('kerala'),
    to: '/explore?q=Kerala',
  },
  {
    eyebrow: 'High Passes',
    title: 'Himalayan valleys, pine trails & snow peaks',
    description: 'Plan altitude-aware routes across Shimla, Solang Valley, and Manali ridges.',
    image: getStateImage('himachal-pradesh'),
    to: '/explore?q=Himachal',
  },
];

export default function Home() {
  const navigate = useNavigate();
  const [states, setStates] = useState([]);
  const [places, setPlaces] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [statesLoading, setStatesLoading] = useState(true);
  const [placesLoading, setPlacesLoading] = useState(true);
  const [hotelsLoading, setHotelsLoading] = useState(true);
  const [statesError, setStatesError] = useState('');
  const [placesError, setPlacesError] = useState('');
  const [hotelsError, setHotelsError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('');
  const [activeRegion, setActiveRegion] = useState('');

  useEffect(() => {
    let isCurrent = true;
    setStatesLoading(true);
    setPlacesLoading(true);
    setHotelsLoading(true);
    setStatesError('');
    setPlacesError('');
    setHotelsError('');

    getStates()
      .then((data) => {
        if (!data.success) throw new Error(data.message || 'Unable to load states');
        if (isCurrent) setStates(data.states || []);
      })
      .catch(() => {
        if (isCurrent) setStatesError('unavailable');
      })
      .finally(() => {
        if (isCurrent) setStatesLoading(false);
      });

    getHotels({ limit: '4' })
      .then((data) => {
        if (!data.success) throw new Error(data.message || 'Unable to load hotels');
        if (isCurrent) setHotels(data.hotels || []);
      })
      .catch(() => {
        if (isCurrent) setHotelsError('unavailable');
      })
      .finally(() => {
        if (isCurrent) setHotelsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [retryKey]);

  const normalizedSearch = search.trim().toLowerCase();
  const selectedCategory = categories.find((category) => category.name === activeCategory);

  useEffect(() => {
    let isCurrent = true;
    const timer = setTimeout(() => {
      setPlacesLoading(true);
      setPlacesError('');

      const queryValue = normalizedSearch || (selectedCategory ? selectedCategory.name : '');
      getPlaces({
        ...(queryValue && { q: queryValue }),
        limit: queryValue ? '12' : '6',
      })
        .then((data) => {
          if (!data.success) throw new Error(data.message || 'Unable to load places');
          if (isCurrent) setPlaces(data.places || []);
        })
        .catch(() => {
          if (isCurrent) setPlacesError('unavailable');
        })
        .finally(() => {
          if (isCurrent) setPlacesLoading(false);
        });
    }, normalizedSearch ? 180 : 0);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [normalizedSearch, activeCategory, retryKey]);

  const statesBySlug = Object.fromEntries(states.map((state) => [state.slug, state]));
  const visiblePlaces = places.slice(0, 6);

  const regionStates = (activeRegion
    ? states.filter((state) => state.region?.toLowerCase() === activeRegion)
    : states
  ).slice(0, 8);

  function exploreSearch(event) {
    event.preventDefault();
    const query = search.trim();
    navigate(`/explore${query ? `?q=${encodeURIComponent(query)}` : ''}`);
  }

  function selectCategory(categoryName) {
    setActiveCategory((current) => current === categoryName ? '' : categoryName);
    document.getElementById('destinations')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="home-page">
      <section className="hero" id="home" aria-labelledby="hero-title">
        <img className="hero__image" src={heroImage} alt="The Taj Mahal at sunrise in Agra, India" fetchPriority="high" />
        <div className="hero__shade" aria-hidden="true" />
        <Container className="hero__content">
          <p className="hero__eyebrow">Curated Journeys Across India</p>
          <h1 id="hero-title">Discover India,<br />thoughtfully planned.</h1>
          <p className="hero__description">
            Explore authentic destinations, compare handpicked stays, and shape day-by-day itineraries with AI built for Indian travel.
          </p>
          <form className="hero-search" onSubmit={exploreSearch}>
            <label className="visually-hidden" htmlFor="destination-search">Where do you want to go?</label>
            <input
              id="destination-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search Jaipur, Kerala, Ladakh, temples, beaches…"
            />
            <Button type="submit">Explore Destinations</Button>
          </form>
          <div className="hero-quick-links" aria-label="Popular searches">
            <span>Popular:</span>
            {quickSearches.map((item) => (
              <Link key={item} to={`/explore?q=${encodeURIComponent(item)}`} className="hero-quick-chip">
                {item}
              </Link>
            ))}
          </div>
          <div className="hero__actions">
            <Link className="hero__planner-link" to="/planner">
              Open AI Trip Planner <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </Container>
      </section>

      <Reveal as="section" className="quick-exploration section-space" aria-labelledby="categories-title">
        <Container>
          <div className="section-intro section-intro--row">
            <SectionHeading
              id="categories-title"
              eyebrow="Find your kind of India"
              title="Browse by experience"
              description="Filter popular attractions by the pace and landscape you love."
            />
            {activeCategory && (
              <button className="clear-filter" type="button" onClick={() => setActiveCategory('')}>
                Clear selection
              </button>
            )}
          </div>
          <div className="category-grid">
            {categories.map((category) => (
              <ExploreCategoryCard
                key={category.name}
                category={category}
                active={activeCategory === category.name}
                onSelect={() => selectCategory(category.name)}
              />
            ))}
          </div>
        </Container>
      </Reveal>

      <Reveal as="section" className="popular-section section-space" id="destinations" aria-labelledby="popular-title">
        <Container>
          <div className="section-intro section-intro--row">
            <SectionHeading
              id="popular-title"
              eyebrow="Places worth the journey"
              title={normalizedSearch || activeCategory ? 'Matching attractions' : 'Popular tourist attractions'}
              description="Iconic monuments, natural wonders, and practical tips directly from our destination guide."
            />
            <Link className="text-link section-intro__link" to="/explore">
              Explore all places <span aria-hidden="true">→</span>
            </Link>
          </div>
          <ApiState
            loading={placesLoading}
            error={placesError}
            empty={!places.length || !visiblePlaces.length}
            loadingMessage="Discovering destinations…"
            emptyMessage={places.length ? 'No destinations match that search. Try another place or experience.' : 'No destinations are available yet.'}
            onRetry={() => setRetryKey((key) => key + 1)}
          >
            <div className="destination-grid">
              {visiblePlaces.map((place) => (
                <DestinationCard
                  key={place._id || place.name}
                  place={place}
                  state={statesBySlug[place.stateSlug]}
                />
              ))}
            </div>
          </ApiState>
        </Container>
      </Reveal>

      <Reveal as="section" className="india-section section-space" aria-labelledby="india-title">
        <Container>
          <div className="section-intro section-intro--row">
            <SectionHeading
              id="india-title"
              eyebrow="Explore by region"
              title="Featured Indian destinations"
              description="Select a region to narrow down states and union territories across the country."
            />
            <Link className="text-link section-intro__link" to={activeRegion ? `/states?region=${activeRegion}` : '/states'}>
              View all states <span aria-hidden="true">→</span>
            </Link>
          </div>
          <div className="region-filter-bar" role="tablist" aria-label="Filter destinations by region">
            {regions.map((region) => (
              <button
                key={region.key || 'all'}
                type="button"
                role="tab"
                aria-selected={activeRegion === region.key}
                className={`region-pill${activeRegion === region.key ? ' region-pill--active' : ''}`}
                onClick={() => setActiveRegion(region.key)}
              >
                {region.label}
              </button>
            ))}
          </div>
          <ApiState
            loading={statesLoading}
            error={statesError}
            empty={!regionStates.length}
            loadingMessage="Loading Indian destinations…"
            emptyMessage="No destinations match this region yet."
            onRetry={() => setRetryKey((key) => key + 1)}
          >
            <div className="state-grid">
              {regionStates.map((state) => <StateCard key={state.slug} state={state} />)}
            </div>
          </ApiState>
        </Container>
      </Reveal>

      <Reveal as="section" className="planner-section section-space" id="planner" aria-labelledby="planner-title">
        <Container className="planner-panel">
          <div className="planner-panel__copy">
            <p className="planner-panel__eyebrow">AI Trip Planner &amp; Assistant</p>
            <h2 id="planner-title">Shape a real itinerary around your budget and pace</h2>
            <p>
              Enter your destination, days, travellers, and INR budget to generate a structured day-by-day route with local meal suggestions and cost breakdowns.
            </p>
            <ul className="planner-factors" aria-label="Trip details the planner can use">
              <li>Day-wise schedule</li>
              <li>INR budget split</li>
              <li>Meal &amp; stay ideas</li>
              <li>Local tips</li>
            </ul>
            <div className="planner-panel__cta-row">
              <Link className="bv-button bv-button--light" to="/planner">
                Build My Itinerary <span aria-hidden="true">→</span>
              </Link>
              <Link className="planner-panel__secondary-link" to="/assistant">
                Ask AI Assistant
              </Link>
            </div>
          </div>
          <div className="planner-panel__preview" aria-hidden="true">
            <div className="planner-preview-card">
              <div className="planner-preview-card__top">
                <Badge variant="brand">Sample 5-Day Plan</Badge>
                <span>₹32,000 est.</span>
              </div>
              <strong>Jaipur &amp; Udaipur Heritage Route</strong>
              <ul>
                <li><span>Day 01</span> Amber Fort sunrise &amp; Old City walk</li>
                <li><span>Day 02</span> Hawa Mahal, Jantar Mantar &amp; Bapu Bazaar</li>
                <li><span>Day 03</span> Overnight train to Lake Pichola</li>
              </ul>
            </div>
          </div>
        </Container>
      </Reveal>

      <Reveal as="section" className="inspiration-section section-space" aria-labelledby="inspiration-title">
        <Container>
          <SectionHeading
            id="inspiration-title"
            eyebrow="Travel inspiration"
            title="Curated ways to experience India"
            description="Start from a regional mood and jump directly into matching places."
          />
          <div className="inspiration-grid">
            {inspirationStories.map((story) => (
              <Link className="inspiration-card" key={story.title} to={story.to}>
                <div className="inspiration-card__media">
                  <VerifiedMedia src={story.image} alt={story.title} entityLabel="region" loading="lazy" />
                </div>
                <div className="inspiration-card__body">
                  <p className="inspiration-card__eyebrow">{story.eyebrow}</p>
                  <h3>{story.title}</h3>
                  <p>{story.description}</p>
                  <span className="text-link">Discover places <span aria-hidden="true">→</span></span>
                </div>
              </Link>
            ))}
          </div>
        </Container>
      </Reveal>

      <Reveal as="section" className="featured-hotels-section section-space" id="stays" aria-labelledby="featured-hotels-title">
        <Container>
          <div className="section-intro section-intro--row">
            <SectionHeading
              id="featured-hotels-title"
              eyebrow="Curated stays"
              title="Featured hotels across India"
              description="Heritage palaces, lakeside resorts, and trusted backpacker hostels."
            />
            <Link className="text-link section-intro__link" to="/hotels">
              Explore all hotels <span aria-hidden="true">→</span>
            </Link>
          </div>
          <ApiState
            loading={hotelsLoading}
            error={hotelsError}
            empty={!hotels.length}
            loadingMessage="Loading featured stays…"
            emptyMessage="No hotels are available yet."
            onRetry={() => setRetryKey((key) => key + 1)}
          >
            <div className="featured-hotels-grid">
              {hotels.map((hotel) => (
                <HotelCard
                  key={hotel._id}
                  hotel={hotel}
                  stateName={statesBySlug[hotel.stateSlug]?.name || hotel.stateSlug}
                />
              ))}
            </div>
          </ApiState>
        </Container>
      </Reveal>

      <Reveal as="section" className="services-section section-space" aria-labelledby="services-title">
        <Container>
          <div className="service-grid" id="guides">
            <article className="service-card service-card--stay">
              <img src="https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=82" alt="Quiet, warmly lit hotel room" loading="lazy" />
              <div className="service-card__shade" aria-hidden="true" />
              <div className="service-card__content">
                <p>Compare by budget &amp; amenities</p>
                <h3>Find your stay</h3>
                <Link className="bv-button bv-button--light" to="/hotels">Browse Hotels <span aria-hidden="true">→</span></Link>
              </div>
            </article>
            <article className="service-card service-card--guide">
              <img src="https://images.unsplash.com/photo-1530789253388-582c481c54b0?auto=format&fit=crop&w=1200&q=82" alt="Travelers exploring a mountain destination" loading="lazy" />
              <div className="service-card__shade" aria-hidden="true" />
              <div className="service-card__content">
                <p>Go beyond the guidebook</p>
                <h3>Discover local guides</h3>
                <Link className="bv-button bv-button--light" to="/guides">Find Guides <span aria-hidden="true">→</span></Link>
              </div>
            </article>
          </div>
        </Container>
      </Reveal>
    </div>
  );
}
