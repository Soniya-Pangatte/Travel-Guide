import { Link } from 'react-router-dom';
import SaveButton from './SaveButton';

function titleFromSlug(slug = '') {
  return slug.split('-').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
}

function formatPrice(price) {
  return `₹${price.toLocaleString('en-IN')}`;
}

export default function GuideCard({ guide, stateName }) {
  const name = guide.userId?.name || 'Local guide';
  const location = [guide.city, stateName || titleFromSlug(guide.stateSlug)].filter(Boolean).join(', ');
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

  return (
    <article className="guide-card">
      <div className="guide-card__top">
        {guide.userId?.avatar ? (
          <img className="guide-card__avatar" src={guide.userId.avatar} alt={`${name} profile`} loading="lazy" />
        ) : (
          <span className="guide-card__avatar guide-card__avatar--initials" aria-label={`${name} profile placeholder`}>
            {initials || '?'}
          </span>
        )}
        <div className="guide-card__identity">
          {guide.isVerified && <span className="guide-card__verified">Verified guide</span>}
          <h2>{name}</h2>
          {location && <p>{location}</p>}
        </div>
        {guide.rating > 0 && <span className="guide-card__rating">★ {guide.rating}</span>}
      </div>
      {guide.serviceType && <p className="guide-card__service">{guide.serviceType}</p>}
      {guide.languages?.length > 0 && (
        <p className="guide-card__languages"><span>Languages</span>{guide.languages.join(' · ')}</p>
      )}
      {guide.bio && <p className="guide-card__bio">{guide.bio}</p>}
      <div className="guide-card__footer">
        {Number.isFinite(guide.pricePerDay) && (
          <p className="guide-card__price">{formatPrice(guide.pricePerDay)} <span>per day</span></p>
        )}
        <Link className="bv-button bv-button--secondary" to={`/guides/${guide._id}`}>View Profile</Link>
        <SaveButton type="guides" item={guide} label="guide" />
      </div>
    </article>
  );
}