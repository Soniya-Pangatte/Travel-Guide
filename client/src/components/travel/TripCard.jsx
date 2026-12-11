import { Link } from 'react-router-dom';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import { formatDate, formatRupees } from '../../utils/formatters';

export default function TripCard({ trip, deleting, duplicating, onDelete, onDuplicate }) {
  const destination = trip.states?.filter(Boolean).join(', ');
  const budget = trip.budget?.total;
  const createdDate = formatDate(trip.createdAt);

  return (
    <article className="trip-card">
      <div className="trip-card__topline">
        <span>{destination || 'India journey'}</span>
        <div className="trip-card__badges">
          {trip.status && <Badge variant={trip.status === 'completed' ? 'brand' : 'neutral'}>{trip.status}</Badge>}
          {trip.isPublic && <Badge variant="brand">Shared</Badge>}
        </div>
      </div>
      <h2>{trip.title || destination || 'Saved itinerary'}</h2>
      {createdDate && <p className="trip-card__date">Created {createdDate}</p>}
      <dl className="trip-card__facts">
        {Number.isFinite(trip.days) && <div><dt>Duration</dt><dd>{trip.days} {trip.days === 1 ? 'day' : 'days'}</dd></div>}
        {Number.isFinite(budget) && <div><dt>Budget</dt><dd>{formatRupees(budget)}</dd></div>}
      </dl>
      <div className="trip-card__actions">
        <Link className="bv-button bv-button--primary" to={`/trips/${trip._id}`}>View Trip</Link>
        {onDuplicate && (
          <Button variant="secondary" type="button" disabled={duplicating || deleting} onClick={() => onDuplicate(trip._id)}>
            {duplicating ? 'Copying…' : 'Duplicate'}
          </Button>
        )}
        <Button variant="secondary" type="button" disabled={deleting || duplicating} onClick={() => onDelete(trip._id)}>
          {deleting ? 'Deleting…' : 'Delete'}
        </Button>
      </div>
    </article>
  );
}
