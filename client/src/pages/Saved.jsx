import { useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import ApiState from '../components/common/ApiState';
import Container from '../components/common/Container';
import SectionHeading from '../components/common/SectionHeading';
import DestinationCard from '../components/travel/DestinationCard';
import GuideCard from '../components/travel/GuideCard';
import HotelCard from '../components/travel/HotelCard';
import { useSavedItems } from '../context/SavedItemsContext';

const categories = [
  { key: 'places', label: 'Saved Places', empty: 'No saved places yet.' },
  { key: 'hotels', label: 'Saved Hotels', empty: 'No saved hotels yet.' },
  { key: 'guides', label: 'Saved Guides', empty: 'No saved guides yet.' },
];

function titleFromSlug(slug = '') {
  return slug.split('-').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
}

export default function Saved() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabsRef = useRef(null);
  const { items, loading, error, retry } = useSavedItems();
  const requestedCategory = searchParams.get('type');
  const activeCategory = categories.some((category) => category.key === requestedCategory) ? requestedCategory : 'places';
  const active = categories.find((category) => category.key === activeCategory);

  function selectCategory(category) {
    const params = new URLSearchParams(searchParams);
    params.set('type', category);
    setSearchParams(params, { replace: true });
  }

  function handleTabKeyDown(event) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const currentIndex = categories.findIndex((category) => category.key === activeCategory);
    const nextIndex = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? categories.length - 1
        : (currentIndex + (event.key === 'ArrowRight' ? 1 : categories.length - 1)) % categories.length;
    const nextCategory = categories[nextIndex];
    selectCategory(nextCategory.key);
    tabsRef.current?.querySelector(`#saved-tab-${nextCategory.key}`)?.focus();
  }

  return (
    <div className="saved-page">
      <Container>
        <SectionHeading
          eyebrow="Your collection"
          title="Saved items"
          level={1}
          description="Places, stays, and local guides you want to remember."
        />

        <div className="saved-tabs" role="tablist" aria-label="Saved item categories" ref={tabsRef}>
          {categories.map((category) => (
            <button
              id={`saved-tab-${category.key}`}
              aria-controls={`saved-panel-${category.key}`}
              aria-selected={activeCategory === category.key}
              className={activeCategory === category.key ? 'saved-tab saved-tab--active' : 'saved-tab'}
              key={category.key}
              role="tab"
              type="button"
              onKeyDown={handleTabKeyDown}
              onClick={() => selectCategory(category.key)}
            >
              {category.label} <span>{items[category.key]?.length || 0}</span>
            </button>
          ))}
        </div>

        <section
          id={`saved-panel-${activeCategory}`}
          aria-labelledby={`saved-tab-${activeCategory}`}
          className="saved-panel"
          role="tabpanel"
          tabIndex="0"
        >
          <ApiState
            loading={loading}
            error={error}
            empty={!items[activeCategory]?.length}
            loadingMessage="Loading your saved items…"
            emptyMessage={active.empty}
            onRetry={retry}
          >
            <div className={`saved-grid saved-grid--${activeCategory}`}>
              {activeCategory === 'places' && items.places.map((place) => (
                <DestinationCard
                  key={place._id}
                  place={place}
                  state={{ slug: place.stateSlug, name: titleFromSlug(place.stateSlug) }}
                />
              ))}
              {activeCategory === 'hotels' && items.hotels.map((hotel) => (
                <HotelCard key={hotel._id} hotel={hotel} stateName={titleFromSlug(hotel.stateSlug)} />
              ))}
              {activeCategory === 'guides' && items.guides.map((guide) => (
                <GuideCard key={guide._id} guide={guide} stateName={titleFromSlug(guide.stateSlug)} />
              ))}
            </div>
          </ApiState>
        </section>
      </Container>
    </div>
  );
}