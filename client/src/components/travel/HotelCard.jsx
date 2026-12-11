import { Link } from 'react-router-dom';
import SaveButton from './SaveButton';
import VerifiedMedia from '../common/VerifiedMedia';
import { getEntityAttribution, resolveEntityImage } from '../../utils/destinationImages';

function formatPrice(price) {
  return `₹${price.toLocaleString('en-IN')}`;
}

export default function HotelCard({ hotel, stateName }) {
  const location = [hotel.city, stateName].filter(Boolean).join(', ');
  const propertyPhoto = resolveEntityImage(hotel);
  const attribution = getEntityAttribution(hotel);

  return (
    <article className="hotel-card">
      <Link className="hotel-card__image" to={`/hotels/${hotel._id}`} aria-label={`View ${hotel.name}`}>
        <VerifiedMedia
          src={propertyPhoto}
          alt={propertyPhoto ? `${hotel.name} in ${location || 'India'}` : ''}
          entityLabel="property"
          fallbackMessage={`No verified property photo for ${hotel.name} yet`}
          attribution={attribution}
          dataStatus={hotel.dataStatus}
          showAttribution={Boolean(attribution)}
          decorative={!propertyPhoto}
        />
        <span>{propertyPhoto ? 'Property photo' : 'Photo unavailable'}</span>
      </Link>
      <div className="hotel-card__body">
        <div className="hotel-card__topline">
          {hotel.category && <span className="hotel-card__category">{hotel.category}</span>}
          {hotel.rating > 0 && (
            <span className="hotel-card__rating" aria-label={`${hotel.rating} out of 5 stars`}>
              ★ {hotel.rating}
              {hotel.reviewCount > 0 && <span> ({hotel.reviewCount.toLocaleString('en-IN')})</span>}
            </span>
          )}
        </div>
        <h2><Link to={`/hotels/${hotel._id}`}>{hotel.name}</Link></h2>
        {location && <p className="hotel-card__location">{location}</p>}
        {Number.isFinite(hotel.pricePerNight) && (
          <p className="hotel-card__price">
            {formatPrice(hotel.pricePerNight)}{' '}
            <span>{hotel.pricingSource === 'live_provider' ? 'live / night' : 'est. / night'}</span>
          </p>
        )}
        {hotel.amenities?.length > 0 && (
          <ul className="hotel-card__amenities" aria-label="Available amenities">
            {hotel.amenities.slice(0, 4).map((amenity) => <li key={amenity}>{amenity}</li>)}
            {hotel.amenities.length > 4 && <li>+{hotel.amenities.length - 4}</li>}
          </ul>
        )}
        <Link className="text-link hotel-card__link" to={`/hotels/${hotel._id}`}>
          View stay <span aria-hidden="true">→</span>
        </Link>
        <SaveButton type="hotels" item={hotel} label="hotel" />
      </div>
    </article>
  );
}
