import { Link } from 'react-router-dom';
import SaveButton from './SaveButton';
import VerifiedMedia from '../common/VerifiedMedia';
import { getEntityAttribution, resolveEntityImage } from '../../utils/destinationImages';

export default function DestinationCard({ place, state }) {
  const description = place.tips?.[0]
    || [place.type, place.cityName].filter(Boolean).join(' in ')
    || state?.tagline
    || 'Discover a place in India';
  const stateName = state?.name || place.stateSlug;
  const imageUrl = resolveEntityImage(place);
  const attribution = getEntityAttribution(place);
  const placeId = place._id || place.providerId;
  const placeHref = place._id ? `/places/${place._id}` : `/explore?q=${encodeURIComponent(place.name)}`;

  return (
    <article className="destination-card">
      <Link className="destination-card__image-link" to={placeHref} aria-label={`Explore ${place.name}`}>
        <VerifiedMedia
          src={imageUrl}
          alt={`${place.name}, ${stateName}`}
          className="destination-card__image"
          entityLabel="destination"
          fallbackMessage={`No verified photograph for ${place.name} yet`}
          attribution={attribution}
          dataStatus={place.dataStatus}
          showAttribution={Boolean(attribution)}
          showStatus={place.dataStatus === 'live_provider' || place.dataStatus === 'synced_provider'}
        />
        {place.type && <span className="destination-card__type">{place.type}</span>}
      </Link>
      <div className="destination-card__body">
        <p className="destination-card__state">{stateName}</p>
        <h3>{place.name}</h3>
        <p className="destination-card__description">{description}</p>
        <Link className="text-link" to={placeHref}>
          {place._id ? 'Explore' : 'Search details'} <span aria-hidden="true">→</span>
        </Link>
        {place._id && <SaveButton type="places" item={place} label="place" key={placeId} />}
      </div>
    </article>
  );
}
