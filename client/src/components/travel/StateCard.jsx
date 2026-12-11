import { Link } from 'react-router-dom';
import VerifiedMedia from '../common/VerifiedMedia';
import { getEntityAttribution, getStateImage } from '../../utils/destinationImages';

export default function StateCard({ state }) {
  const imageSrc = getStateImage(state);
  const attribution = getEntityAttribution(state);

  return (
    <Link className="state-card" to={`/states/${state.slug}`}>
      <VerifiedMedia
        src={imageSrc}
        alt={state.name}
        className="state-card__media"
        entityLabel={state.name}
        fallbackMessage={`No verified photograph for ${state.name} yet`}
        attribution={attribution}
        dataStatus={state.dataStatus}
        decorative={false}
      />
      <span className="state-card__shade" aria-hidden="true" />
      <span className="state-card__content">
        <span className="state-card__region">{state.region}</span>
        <span className="state-card__name">{state.name}</span>
        {state.tagline && <span className="state-card__tagline">{state.tagline}</span>}
      </span>
      <span className="state-card__arrow" aria-hidden="true">↗</span>
    </Link>
  );
}
