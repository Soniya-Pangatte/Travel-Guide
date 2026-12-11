import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Container from '../components/common/Container';
import SectionHeading from '../components/common/SectionHeading';
import ApiState from '../components/common/ApiState';
import DestinationCard from '../components/travel/DestinationCard';
import VerifiedMedia from '../components/common/VerifiedMedia';
import { getState, getWeather } from '../services/api';
import { formatDataStatusLabel, getEntityAttribution, getStateImage } from '../utils/destinationImages';
import { formatRupees } from '../utils/formatters';

export default function StateDetail() {
  const { slug } = useParams();
  const [state, setState] = useState(null);
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [weather, setWeather] = useState(null);
  const [weatherError, setWeatherError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    getState(slug)
      .then((data) => {
        if (!active) return;
        setState(data.state);
        setPlaces(data.places || []);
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
  }, [slug, retryKey]);

  useEffect(() => {
    if (!state?.capital) {
      setWeather(null);
      setWeatherError('');
      return undefined;
    }
    let active = true;
    setWeatherError('');
    getWeather(state.capital)
      .then((data) => {
        if (active) setWeather(data.weather || null);
      })
      .catch((err) => {
        if (active) setWeatherError(err?.message || 'Live weather unavailable');
      });
    return () => {
      active = false;
    };
  }, [state?.capital]);

  if (loading || error || !state) {
    return (
      <Container className="detail-page">
        <Link className="text-link detail-back" to="/states">← All states</Link>
        <h1 className="detail-state-title">State details</h1>
        <ApiState
          loading={loading}
          error={error}
          empty={!loading && !error && !state}
          loadingMessage="Loading state details…"
          emptyMessage="This state could not be found."
          onRetry={() => setRetryKey((key) => key + 1)}
        />
      </Container>
    );
  }

  const budgetTiers = [
    { key: 'budget', label: 'Budget / day', value: state.avgBudget?.budget },
    { key: 'mid', label: 'Mid-range / day', value: state.avgBudget?.mid },
    { key: 'luxury', label: 'Luxury / day', value: state.avgBudget?.luxury },
  ].filter((tier) => Number.isFinite(tier.value));

  const coverUrl = getStateImage(state);
  const attribution = getEntityAttribution(state);

  return (
    <div className="state-detail-page">
      <section className="state-detail-hero" aria-labelledby="state-detail-title">
        <VerifiedMedia
          src={coverUrl}
          alt={state.name}
          className="verified-media--hero"
          entityLabel={state.name}
          fallbackMessage={`No verified cover photograph for ${state.name} yet`}
          fetchPriority="high"
          decorative={!coverUrl}
        />
        <div className="state-detail-hero__shade" aria-hidden="true" />
        <Container className="state-detail-hero__content">
          <Link className="detail-back detail-back--light" to="/states">← All destinations</Link>
          {state.region && <p className="hero__eyebrow">{state.region} India{state.type === 'union_territory' ? ' · Union Territory' : ''}</p>}
          <h1 id="state-detail-title">{state.name}</h1>
          {state.tagline && <p>{state.tagline}</p>}
          {attribution?.displayName && (
            <p className="hero-attribution">
              Photo:{' '}
              {attribution.url ? (
                <a href={attribution.url} target="_blank" rel="noopener noreferrer">{attribution.displayName}</a>
              ) : attribution.displayName}
            </p>
          )}
          <div className="state-detail-hero__actions">
            <Link className="bv-button bv-button--light" to={`/planner?destination=${encodeURIComponent(state.name)}`}>
              Plan a trip to {state.name} →
            </Link>
          </div>
        </Container>
      </section>

      <Container className="state-detail-content">
        <div className="provenance-bar" role="note">
          <strong>Source:</strong> {formatDataStatusLabel(state.dataStatus)}
          {state.bestTimeSource && <span>· Season data: {state.bestTimeSource}</span>}
          {state.lastVerifiedAt && <span>· Verified {new Date(state.lastVerifiedAt).toLocaleDateString()}</span>}
        </div>
        <section className="state-overview" aria-label={`${state.name} overview`}>
          {(state.description || state.climate) && (
            <p className="state-overview__description">
              {state.description || state.climate}
              {state.description && state.climate ? ` ${state.climate}` : ''}
            </p>
          )}
          <dl className="state-facts">
            {state.capital && <div><dt>Capital</dt><dd>{state.capital}</dd></div>}
            {state.language && <div><dt>Language</dt><dd>{state.language}</dd></div>}
            {state.bestSeason && <div><dt>Best season</dt><dd>{state.bestSeason}</dd></div>}
            {state.rating > 0 && <div><dt>Traveler rating</dt><dd>★ {state.rating}</dd></div>}
            {weather && <div><dt>Current in {weather.city}</dt><dd>{Math.round(weather.temp)}°C · {weather.description}</dd></div>}
            {!weather && weatherError && state.capital && <div><dt>{state.capital} weather</dt><dd>Unavailable ({weatherError})</dd></div>}
          </dl>
          {state.popularCities?.length > 0 && (
            <p className="state-overview__description">
              <strong>Popular cities:</strong> {state.popularCities.join(', ')}
            </p>
          )}
          {state.culturalHighlights?.length > 0 && (
            <p className="state-overview__description">
              <strong>Cultural highlights:</strong> {state.culturalHighlights.join(' · ')}
            </p>
          )}
          {budgetTiers.length > 0 && (
            <div className="state-budget-strip" aria-label="Typical daily budget">
              {budgetTiers.map((tier) => (
                <div className="state-budget-pill" key={tier.key}>
                  <span>{tier.label}</span>
                  <strong>{formatRupees(tier.value)}</strong>
                </div>
              ))}
            </div>
          )}
          {state.topTags?.length > 0 && (
            <ul className="state-tags" aria-label="State highlights">
              {state.topTags.map((tag) => <li key={tag}>{tag}</li>)}
            </ul>
          )}
        </section>

        <section className="state-places" aria-labelledby="state-places-title">
          <SectionHeading
            id="state-places-title"
            eyebrow="Explore the region"
            title={`Places in ${state.name}`}
            description={`${places.length} ${places.length === 1 ? 'place' : 'places'} from the destination guide.`}
          />
          <ApiState
            loading={false}
            error=""
            empty={!places.length}
            emptyMessage={`There are no listed places in ${state.name} yet.`}
          >
            <div className="explore-place-grid">
              {places.map((place) => (
                <DestinationCard key={place._id} place={place} state={state} />
              ))}
            </div>
          </ApiState>
        </section>
      </Container>
    </div>
  );
}
