import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ApiState from '../components/common/ApiState';
import Container from '../components/common/Container';
import SectionHeading from '../components/common/SectionHeading';
import TripCard from '../components/travel/TripCard';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { useToast } from '../context/ToastContext';
import { deleteTrip, duplicateTrip, getTrips } from '../services/api';

const STATUS_TABS = [
  { key: '', label: 'All Trips' },
  { key: 'planned', label: 'Planned' },
  { key: 'ongoing', label: 'Ongoing' },
  { key: 'completed', label: 'Completed' },
];

export default function Trips() {
  const [trips, setTrips] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [deletingId, setDeletingId] = useState('');
  const [duplicatingId, setDuplicatingId] = useState('');
  const [confirmTripId, setConfirmTripId] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const { notify } = useToast();

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getTrips()
      .then((data) => {
        if (active) setTrips(data.trips || []);
      })
      .catch(() => {
        if (active) {
          setTrips([]);
          setError('unavailable');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [retryKey]);

  const filteredTrips = useMemo(() => (
    statusFilter ? trips.filter((t) => (t.status || 'planned') === statusFilter) : trips
  ), [trips, statusFilter]);

  const handleDuplicate = useCallback(async (id) => {
    setDuplicatingId(id);
    setActionError('');
    try {
      const data = await duplicateTrip(id);
      setTrips((current) => [data.trip, ...current]);
      notify('Trip duplicated.', 'success');
    } catch {
      setActionError("We couldn't duplicate this trip. Please try again.");
      notify("We couldn't duplicate this trip.", 'error');
    } finally {
      setDuplicatingId('');
    }
  }, [notify]);

  const confirmDelete = useCallback(async () => {
    if (!confirmTripId) return;
    setDeletingId(confirmTripId);
    setActionError('');
    try {
      await deleteTrip(confirmTripId);
      setTrips((current) => current.filter((trip) => trip._id !== confirmTripId));
      setConfirmTripId('');
      notify('Trip deleted.', 'info');
    } catch {
      setActionError("We couldn't delete this trip. Please try again.");
      notify("We couldn't delete this trip.", 'error');
    } finally {
      setDeletingId('');
    }
  }, [confirmTripId, notify]);

  const tripToDelete = trips.find((trip) => trip._id === confirmTripId);

  return (
    <div className="trips-page">
      <Container>
        <div className="trips-page__heading">
          <SectionHeading
            eyebrow="Your saved journeys"
            title="My Trips"
            level={1}
            description="Manage planned, ongoing, and completed itineraries, duplicate routes, or share with friends."
          />
          <Link className="bv-button bv-button--primary" to="/planner">Plan another trip</Link>
        </div>

        <div className="region-filter-bar" role="tablist" aria-label="Filter trips by status">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key || 'all'}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.key}
              className={`region-pill${statusFilter === tab.key ? ' region-pill--active' : ''}`}
              onClick={() => setStatusFilter(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {actionError && <p className="trips-action-error" role="alert">{actionError}</p>}
        <ApiState
          loading={loading}
          error={error}
          empty={!filteredTrips.length}
          loadingMessage="Loading your trips…"
          emptyMessage={
            statusFilter
              ? `No ${statusFilter} trips yet.`
              : 'No trips saved yet. Generate an itinerary in the AI planner and it will appear here.'
          }
          onRetry={() => setRetryKey((key) => key + 1)}
        >
          <div className="trips-grid">
            {filteredTrips.map((trip) => (
              <TripCard
                key={trip._id}
                trip={trip}
                deleting={deletingId === trip._id}
                duplicating={duplicatingId === trip._id}
                onDelete={(id) => setConfirmTripId(id)}
                onDuplicate={handleDuplicate}
              />
            ))}
          </div>
        </ApiState>

        <Modal
          open={Boolean(confirmTripId)}
          eyebrow="Confirm removal"
          title="Delete this trip?"
          onClose={() => !deletingId && setConfirmTripId('')}
          actions={(
            <>
              <Button variant="secondary" type="button" disabled={Boolean(deletingId)} onClick={() => setConfirmTripId('')}>
                Cancel
              </Button>
              <Button variant="danger" type="button" disabled={Boolean(deletingId)} onClick={confirmDelete}>
                {deletingId ? 'Deleting…' : 'Delete Trip'}
              </Button>
            </>
          )}
        >
          <p>
            Are you sure you want to permanently remove{' '}
            <strong>{tripToDelete?.title || 'this itinerary'}</strong>? This action cannot be undone.
          </p>
        </Modal>
      </Container>
    </div>
  );
}
