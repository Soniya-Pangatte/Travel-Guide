import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ApiState from '../components/common/ApiState';
import Container from '../components/common/Container';
import ItineraryMapSection from '../components/maps/ItineraryMapSection';
import BudgetChart from '../components/planner/BudgetChart';
import ItineraryDayCard from '../components/planner/ItineraryDayCard';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { getSharedTrip } from '../services/api';
import { formatDate, formatRupees } from '../utils/formatters';
import { exportItineraryPdf } from '../utils/pdfExport';

export default function SharedTrip() {
  const { slug } = useParams();
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getSharedTrip(slug)
      .then((data) => {
        if (active) setTrip(data.trip);
      })
      .catch(() => {
        if (active) setError('This shared itinerary is unavailable or has been made private.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const destination = trip?.states?.filter(Boolean).join(', ');

  return (
    <div className="trip-detail-page">
      <Container>
        <Link className="text-link trip-detail-back" to="/">← Explore RoveIndia</Link>
        <ApiState
          loading={loading}
          error={error}
          errorMessage={error}
          empty={!trip}
          loadingMessage="Loading shared itinerary…"
          emptyMessage="This shared itinerary could not be found."
        >
          <>
            <header className="trip-detail-heading">
              <div>
                <p className="bv-section-heading__eyebrow">Shared read-only itinerary</p>
                <h1>{trip?.title || destination || 'Shared Trip'}</h1>
                {trip?.summary && <p>{trip.summary}</p>}
                <div className="itinerary-result__badges">
                  <Badge variant="brand">Public Read-Only View</Badge>
                  {trip?.status && <Badge variant="neutral">{trip.status}</Badge>}
                </div>
              </div>
              <div className="trip-detail-actions">
                <Button type="button" onClick={() => exportItineraryPdf(trip)}>
                  Export PDF
                </Button>
                <Button variant="secondary" type="button" onClick={() => window.print()}>
                  Print
                </Button>
              </div>
            </header>

            <dl className="trip-detail-facts">
              {trip?.origin && <div><dt>Origin</dt><dd>{trip.origin}</dd></div>}
              {destination && <div><dt>Destination</dt><dd>{destination}</dd></div>}
              {Number.isFinite(trip?.days) && <div><dt>Duration</dt><dd>{trip.days} {trip.days === 1 ? 'day' : 'days'}</dd></div>}
              {Number.isFinite(trip?.people) && <div><dt>Travellers</dt><dd>{trip.people}</dd></div>}
              {Number.isFinite(trip?.budget?.total) && <div><dt>Budget</dt><dd>{formatRupees(trip.budget.total)}</dd></div>}
              {formatDate(trip?.startDate) && <div><dt>Start date</dt><dd>{formatDate(trip.startDate)}</dd></div>}
            </dl>

            <section className="trip-detail-section" aria-labelledby="shared-days-title">
              <p className="bv-section-heading__eyebrow">Day by day</p>
              <h2 id="shared-days-title">Schedule</h2>
              <div className="itinerary-days">
                {(trip?.dayPlans || []).map((dayPlan, index) => (
                  <ItineraryDayCard key={`${dayPlan.day || index}`} dayPlan={dayPlan} />
                ))}
              </div>
            </section>

            <BudgetChart costBreakdown={trip?.costBreakdown} budgetAnalysis={trip?.budgetAnalysis} />
            <ItineraryMapSection dayPlans={trip?.dayPlans} groundedReferences={trip?.groundedReferences} />
          </>
        </ApiState>
      </Container>
    </div>
  );
}
