import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ApiState from '../components/common/ApiState';
import Container from '../components/common/Container';
import BudgetChart from '../components/planner/BudgetChart';
import ItineraryDayCard from '../components/planner/ItineraryDayCard';
import ItineraryMapSection from '../components/maps/ItineraryMapSection';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { useToast } from '../context/ToastContext';
import {
  deleteTrip,
  duplicateTrip,
  getTrip,
  regenerateItineraryDay,
  revokeTripShare,
  shareTrip,
  updateTrip,
} from '../services/api';
import { formatDate, formatRupees } from '../utils/formatters';
import { exportItineraryPdf } from '../utils/pdfExport';

export default function TripDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { notify } = useToast();
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [savingTitle, setSavingTitle] = useState(false);

  const [editMode, setEditMode] = useState(false);
  const [draftPlans, setDraftPlans] = useState([]);
  const [savingEdits, setSavingEdits] = useState(false);
  const [regeneratingDay, setRegeneratingDay] = useState(null);

  const [addModalDay, setAddModalDay] = useState(null);
  const [replaceIndex, setReplaceIndex] = useState(null);
  const [newActivity, setNewActivity] = useState({
    placeName: '',
    timeSlot: 'afternoon',
    time: '02:30 PM',
    duration: '2 hours',
    type: 'Sightseeing',
    entryFee: '0',
    tip: '',
  });

  const [regenModalDay, setRegenModalDay] = useState(null);
  const [regenInstructions, setRegenInstructions] = useState('');
  const [duplicating, setDuplicating] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [pdfExporting, setPdfExporting] = useState(false);
  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const [metaPeople, setMetaPeople] = useState('2');
  const [metaBudget, setMetaBudget] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);

  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setTrip(null);
    getTrip(id)
      .then((data) => {
        if (active) {
          setTrip(data.trip);
          setTitleInput(data.trip?.title || '');
          setDraftPlans(Array.isArray(data.trip?.dayPlans) ? data.trip.dayPlans : []);
        }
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
  }, [id, retryKey]);

  async function handleSaveTitle(event) {
    event.preventDefault();
    const trimmed = titleInput.trim();
    if (!trimmed) return;
    setSavingTitle(true);
    setActionError('');
    try {
      const data = await updateTrip(id, { title: trimmed });
      setTrip(data.trip);
      setEditingTitle(false);
      notify('Trip title updated.', 'success');
    } catch (requestError) {
      setActionError(requestError?.message || 'Unable to update trip title.');
    } finally {
      setSavingTitle(false);
    }
  }

  function movePlace(dayNumber, index, delta) {
    setDraftPlans((current) => current.map((day) => {
      if (Number(day.day) !== Number(dayNumber)) return day;
      const list = [...(day.places || [])];
      const targetIndex = index + delta;
      if (targetIndex < 0 || targetIndex >= list.length) return day;
      const [moved] = list.splice(index, 1);
      list.splice(targetIndex, 0, moved);
      return { ...day, places: list };
    }));
  }

  function reorderPlace(dayNumber, fromIndex, toIndex) {
    if (fromIndex === toIndex) return;
    setDraftPlans((current) => current.map((day) => {
      if (Number(day.day) !== Number(dayNumber)) return day;
      const list = [...(day.places || [])];
      if (fromIndex < 0 || fromIndex >= list.length || toIndex < 0 || toIndex >= list.length) return day;
      const [moved] = list.splice(fromIndex, 1);
      list.splice(toIndex, 0, moved);
      return { ...day, places: list };
    }));
  }

  function removePlace(dayNumber, index) {
    setDraftPlans((current) => current.map((day) => {
      if (Number(day.day) !== Number(dayNumber)) return day;
      const list = [...(day.places || [])];
      list.splice(index, 1);
      return { ...day, places: list };
    }));
  }

  function openAddModal(dayNumber) {
    setReplaceIndex(null);
    setNewActivity({
      placeName: '',
      timeSlot: 'afternoon',
      time: '02:30 PM',
      duration: '2 hours',
      type: 'Sightseeing',
      entryFee: '0',
      tip: '',
    });
    setAddModalDay(dayNumber);
  }

  function openReplaceModal(dayNumber, index, place) {
    setReplaceIndex(index);
    setNewActivity({
      placeName: place.placeName || '',
      timeSlot: place.timeSlot || 'afternoon',
      time: place.time || '02:30 PM',
      duration: place.duration || '2 hours',
      type: place.type || 'Sightseeing',
      entryFee: String(place.entryFee ?? 0),
      tip: place.tip || '',
    });
    setAddModalDay(dayNumber);
  }

  function submitAddActivity(event) {
    event.preventDefault();
    if (!newActivity.placeName.trim() || !addModalDay) return;
    const stop = {
      placeId: null,
      placeName: newActivity.placeName.trim(),
      timeSlot: newActivity.timeSlot,
      time: newActivity.time.trim() || '02:00 PM',
      duration: newActivity.duration.trim() || '2 hours',
      type: newActivity.type.trim() || 'Sightseeing',
      entryFee: Number(newActivity.entryFee) || 0,
      isEstimatedFee: true,
      isVerifiedCatalog: false,
      tip: newActivity.tip.trim(),
    };

    setDraftPlans((current) => current.map((day) => {
      if (Number(day.day) !== Number(addModalDay)) return day;
      const list = [...(day.places || [])];
      if (replaceIndex !== null && replaceIndex >= 0 && replaceIndex < list.length) {
        list[replaceIndex] = stop;
      } else {
        list.push(stop);
      }
      return { ...day, places: list };
    }));
    setAddModalDay(null);
    setReplaceIndex(null);
  }

  async function saveDayEdits() {
    setSavingEdits(true);
    setActionError('');
    try {
      const data = await updateTrip(id, { dayPlans: draftPlans });
      setTrip(data.trip);
      setDraftPlans(data.trip.dayPlans || []);
      setEditMode(false);
      notify('Itinerary updated & budget recalculated.', 'success');
    } catch (requestError) {
      setActionError(requestError?.message || 'Unable to save itinerary edits.');
    } finally {
      setSavingEdits(false);
    }
  }

  function cancelEdits() {
    setDraftPlans(Array.isArray(trip?.dayPlans) ? trip.dayPlans : []);
    setEditMode(false);
  }

  async function confirmRegenerateDay(event) {
    event.preventDefault();
    if (!regenModalDay) return;
    const dayNum = regenModalDay;
    setRegeneratingDay(dayNum);
    setRegenModalDay(null);
    setActionError('');
    try {
      const data = await regenerateItineraryDay({
        tripId: id,
        dayNumber: dayNum,
        instructions: regenInstructions.trim(),
      });
      setTrip(data.trip);
      setDraftPlans(data.trip.dayPlans || []);
      setRegenInstructions('');
      notify(
        data.isFallback
          ? `Day ${dayNum} updated with catalog fallback.`
          : `Day ${dayNum} regenerated & budget updated.`,
        'success',
      );
    } catch (requestError) {
      setActionError(requestError?.message || `Unable to regenerate Day ${dayNum}.`);
    } finally {
      setRegeneratingDay(null);
    }
  }

  async function handleStatusChange(nextStatus) {
    setUpdatingStatus(true);
    setActionError('');
    try {
      const data = await updateTrip(id, { status: nextStatus });
      setTrip(data.trip);
      notify(`Trip marked as ${nextStatus}.`, 'success');
    } catch (requestError) {
      setActionError(requestError?.message || 'Unable to update trip status.');
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleDuplicate() {
    setDuplicating(true);
    setActionError('');
    try {
      const data = await duplicateTrip(id);
      notify('Trip duplicated! Opening your copy…', 'success');
      navigate(`/trips/${data.trip._id}`);
    } catch (requestError) {
      setActionError(requestError?.message || 'Unable to duplicate trip.');
    } finally {
      setDuplicating(false);
    }
  }

  async function handleEnableShare(isPublic = true) {
    setSharing(true);
    setActionError('');
    try {
      const data = await shareTrip(id, isPublic);
      setTrip((current) => (current ? {
        ...current,
        isPublic: Boolean(data.isPublic),
        shareSlug: data.shareSlug || undefined,
      } : current));
      notify(isPublic ? 'Public share link is active.' : 'Trip link set to private.', 'success');
    } catch (requestError) {
      setActionError(requestError?.message || 'Unable to update sharing settings.');
    } finally {
      setSharing(false);
    }
  }

  async function handleRevokeShare() {
    setSharing(true);
    setActionError('');
    try {
      const data = await revokeTripShare(id);
      setTrip((current) => (current ? {
        ...current,
        isPublic: Boolean(data.isPublic),
        shareSlug: undefined,
      } : current));
      notify('Share link revoked.', 'info');
    } catch (requestError) {
      setActionError(requestError?.message || 'Unable to revoke share link.');
    } finally {
      setSharing(false);
    }
  }

  async function handleCopyShareLink() {
    if (!trip?.shareSlug) return;
    const shareUrl = `${window.location.origin}/shared/${trip.shareSlug}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      notify('Share link copied to clipboard.', 'success');
    } catch {
      notify('Copy the share link manually from the box below.', 'info');
    }
  }

  function handleExportPdf() {
    if (!trip) return;
    setPdfExporting(true);
    try {
      exportItineraryPdf(trip);
      notify('PDF itinerary downloaded.', 'success');
    } catch {
      setActionError('Unable to generate PDF export in this browser.');
    } finally {
      setPdfExporting(false);
    }
  }

  function openMetaModal() {
    setMetaPeople(String(trip?.people || 2));
    setMetaBudget(Number.isFinite(trip?.budget?.total) ? String(trip.budget.total) : '');
    setMetaModalOpen(true);
  }

  async function submitMetaEdit(event) {
    event.preventDefault();
    setSavingMeta(true);
    setActionError('');
    try {
      const nextPeople = Math.max(1, Math.min(50, Number(metaPeople) || 1));
      const nextBudgetTotal = metaBudget !== '' ? Math.max(0, Number(metaBudget) || 0) : trip?.budget?.total;
      const data = await updateTrip(id, {
        people: nextPeople,
        ...(Number.isFinite(nextBudgetTotal) ? { budget: { ...(trip?.budget || {}), total: nextBudgetTotal } } : {}),
      });
      setTrip(data.trip);
      setMetaModalOpen(false);
      notify('Travellers and budget updated.', 'success');
    } catch (requestError) {
      setActionError(requestError?.message || 'Unable to update travellers or budget.');
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setActionError('');
    try {
      await deleteTrip(id);
      notify('Trip deleted.', 'info');
      navigate('/trips', { replace: true });
    } catch {
      setActionError("We couldn't delete this trip. Please try again.");
      setDeleting(false);
      setConfirmOpen(false);
    }
  }

  const destination = trip?.states?.filter(Boolean).join(', ');
  const budget = trip?.budget?.total;
  const visiblePlans = editMode ? draftPlans : (trip?.dayPlans || []);

  return (
    <div className="trip-detail-page">
      <Container>
        <Link className="text-link trip-detail-back" to="/trips">← All trips</Link>
        <ApiState
          loading={loading}
          error={error}
          empty={!trip}
          loadingMessage="Loading your itinerary…"
          emptyMessage="This trip could not be found."
          onRetry={() => setRetryKey((key) => key + 1)}
        >
          <>
            <header className="trip-detail-heading">
              <div>
                <p className="bv-section-heading__eyebrow">Your saved journey</p>
                {editingTitle ? (
                  <form className="trip-title-edit" onSubmit={handleSaveTitle}>
                    <input
                      className="bv-input"
                      required
                      maxLength={200}
                      value={titleInput}
                      onChange={(event) => setTitleInput(event.target.value)}
                    />
                    <Button type="submit" disabled={savingTitle}>{savingTitle ? 'Saving…' : 'Save'}</Button>
                    <Button variant="secondary" type="button" disabled={savingTitle} onClick={() => setEditingTitle(false)}>Cancel</Button>
                  </form>
                ) : (
                  <h1>{trip?.title || destination || 'Saved itinerary'}</h1>
                )}
                {trip?.summary && <p>{trip.summary}</p>}
                {!trip?.summary && destination && <p>{destination}</p>}
              </div>
              <div className="trip-detail-actions">
                <label className="trip-status-select" aria-label="Trip status">
                  <span>Status</span>
                  <select
                    className="bv-input"
                    disabled={updatingStatus}
                    value={trip?.status || 'planned'}
                    onChange={(event) => handleStatusChange(event.target.value)}
                  >
                    <option value="planned">Planned</option>
                    <option value="ongoing">Ongoing</option>
                    <option value="completed">Completed</option>
                  </select>
                </label>
                {!editingTitle && (
                  <Button variant="secondary" type="button" onClick={() => setEditingTitle(true)}>
                    Rename
                  </Button>
                )}
                <Button variant="secondary" type="button" onClick={openMetaModal}>
                  Budget &amp; Travellers
                </Button>
                {editMode ? (
                  <>
                    <Button type="button" disabled={savingEdits} onClick={saveDayEdits}>
                      {savingEdits ? 'Saving…' : 'Save Changes'}
                    </Button>
                    <Button variant="secondary" type="button" disabled={savingEdits} onClick={cancelEdits}>
                      Cancel
                    </Button>
                  </>
                ) : (
                  <Button variant="secondary" type="button" onClick={() => setEditMode(true)}>
                    Edit Itinerary
                  </Button>
                )}
                <Button variant="secondary" type="button" disabled={duplicating} onClick={handleDuplicate}>
                  {duplicating ? 'Copying…' : 'Duplicate'}
                </Button>
                <Button variant="secondary" type="button" onClick={() => setShareModalOpen(true)}>
                  {trip?.isPublic ? 'Shared Link' : 'Share'}
                </Button>
                <Button variant="secondary" type="button" disabled={pdfExporting} onClick={handleExportPdf}>
                  {pdfExporting ? 'Exporting…' : 'Export PDF'}
                </Button>
                <Button variant="danger" type="button" disabled={deleting} onClick={() => setConfirmOpen(true)}>
                  Delete Trip
                </Button>
              </div>
            </header>

            {actionError && <p className="trips-action-error" role="alert">{actionError}</p>}

            <dl className="trip-detail-facts">
              {trip?.origin && <div><dt>Origin</dt><dd>{trip.origin}</dd></div>}
              {destination && <div><dt>Destination</dt><dd>{destination}</dd></div>}
              {Number.isFinite(trip?.days) && <div><dt>Duration</dt><dd>{trip.days} {trip.days === 1 ? 'day' : 'days'}</dd></div>}
              {Number.isFinite(trip?.people) && <div><dt>Travellers</dt><dd>{trip.people}</dd></div>}
              {Number.isFinite(budget) && <div><dt>Budget</dt><dd>{formatRupees(budget)}{trip.budget?.category ? ` · ${trip.budget.category}` : ''}</dd></div>}
              {trip?.status && <div><dt>Status</dt><dd><Badge variant={trip.status === 'completed' ? 'brand' : 'neutral'}>{trip.status}</Badge></dd></div>}
              {trip?.isPublic && <div><dt>Visibility</dt><dd><Badge variant="brand">Public link ({trip.shareViews || 0} views)</Badge></dd></div>}
              {formatDate(trip?.createdAt, 'long') && <div><dt>Created</dt><dd><time dateTime={trip.createdAt}>{formatDate(trip.createdAt, 'long')}</time></dd></div>}
            </dl>

            {trip?.highlights?.length > 0 && (
              <section className="trip-detail-section" aria-labelledby="trip-highlights-title">
                <p className="bv-section-heading__eyebrow">The journey</p>
                <h2 id="trip-highlights-title">Highlights</h2>
                <ul className="trip-highlights">{trip.highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}</ul>
              </section>
            )}

            <section className="trip-detail-section" aria-labelledby="trip-days-title">
              <div className="trip-days-heading">
                <div>
                  <p className="bv-section-heading__eyebrow">Day by day</p>
                  <h2 id="trip-days-title">Your itinerary</h2>
                </div>
                {editMode && <p className="trip-edit-hint">Reorder, remove, add stops, or regenerate any day, then click Save Changes.</p>}
              </div>
              {visiblePlans.length ? (
                <div className="itinerary-days">
                  {visiblePlans.map((dayPlan, index) => (
                    <ItineraryDayCard
                      key={`${dayPlan.day || index}-${dayPlan.title || ''}`}
                      dayPlan={dayPlan}
                      editable={editMode}
                      regenerating={regeneratingDay === dayPlan.day}
                      onMovePlace={movePlace}
                      onReorderPlace={reorderPlace}
                      onRemovePlace={removePlace}
                      onReplacePlace={openReplaceModal}
                      onAddActivity={openAddModal}
                      onRegenerateDay={(dayNum) => setRegenModalDay(dayNum)}
                    />
                  ))}
                </div>
              ) : (
                <p className="planner-empty-result" role="status">This saved trip has no day-by-day plan.</p>
              )}
            </section>

            <BudgetChart costBreakdown={trip?.costBreakdown} budgetAnalysis={trip?.budgetAnalysis} />

            <ItineraryMapSection dayPlans={visiblePlans} groundedReferences={trip?.groundedReferences} />

            {(trip?.travelTips?.length > 0 || trip?.bestTimeToVisit || trip?.packingEssentials?.length > 0) && (
              <section className="itinerary-tips itinerary-tips--standalone" aria-labelledby="trip-tips-title">
                <p className="bv-section-heading__eyebrow">Destination notes</p>
                <h2 id="trip-tips-title">Travel suggestions</h2>
                {trip.bestTimeToVisit && <p><strong>Best time to visit:</strong> {trip.bestTimeToVisit}</p>}
                {trip.packingEssentials?.length > 0 && <p><strong>Packing:</strong> {trip.packingEssentials.join(', ')}</p>}
                {trip.travelTips?.length > 0 && <ul>{trip.travelTips.map((tip) => <li key={tip}>{tip}</li>)}</ul>}
              </section>
            )}

            <Modal
              open={Boolean(addModalDay)}
              eyebrow={`Day ${addModalDay || ''}`}
              title={replaceIndex !== null ? 'Replace activity' : 'Add an activity'}
              onClose={() => {
                setAddModalDay(null);
                setReplaceIndex(null);
              }}
            >
              <form className="booking-dialog__form" onSubmit={submitAddActivity}>
                <label>
                  <span>Place or activity name</span>
                  <input
                    required
                    maxLength={120}
                    placeholder="e.g. Nahargarh Fort Sunset"
                    value={newActivity.placeName}
                    onChange={(event) => setNewActivity({ ...newActivity, placeName: event.target.value })}
                  />
                </label>
                <label>
                  <span>Time of day</span>
                  <select
                    className="bv-input"
                    value={newActivity.timeSlot}
                    onChange={(event) => setNewActivity({ ...newActivity, timeSlot: event.target.value })}
                  >
                    <option value="morning">Morning</option>
                    <option value="afternoon">Afternoon</option>
                    <option value="evening">Evening</option>
                  </select>
                </label>
                <label>
                  <span>Time</span>
                  <input
                    value={newActivity.time}
                    onChange={(event) => setNewActivity({ ...newActivity, time: event.target.value })}
                  />
                </label>
                <label>
                  <span>Estimated entry fee (INR)</span>
                  <input
                    type="number"
                    min="0"
                    value={newActivity.entryFee}
                    onChange={(event) => setNewActivity({ ...newActivity, entryFee: event.target.value })}
                  />
                </label>
                <label className="booking-dialog__guests">
                  <span>Tip / notes</span>
                  <input
                    maxLength={240}
                    value={newActivity.tip}
                    onChange={(event) => setNewActivity({ ...newActivity, tip: event.target.value })}
                  />
                </label>
                <Button type="submit">
                  {replaceIndex !== null ? `Replace on Day ${addModalDay}` : `Add to Day ${addModalDay}`}
                </Button>
              </form>
            </Modal>

            <Modal
              open={Boolean(regenModalDay)}
              eyebrow="AI Day Regeneration"
              title={`Regenerate Day ${regenModalDay || ''}`}
              onClose={() => setRegenModalDay(null)}
            >
              <form className="booking-dialog__form" onSubmit={confirmRegenerateDay}>
                <label className="booking-dialog__guests">
                  <span>Optional instructions (leave blank for a fresh mix)</span>
                  <input
                    maxLength={300}
                    placeholder="e.g. Make it cheaper, or focus on heritage & food"
                    value={regenInstructions}
                    onChange={(event) => setRegenInstructions(event.target.value)}
                  />
                </label>
                <Button type="submit">Regenerate Day {regenModalDay}</Button>
              </form>
            </Modal>

            <Modal
              open={shareModalOpen}
              eyebrow="Trip sharing"
              title="Share your itinerary"
              onClose={() => !sharing && setShareModalOpen(false)}
            >
              <div className="share-box">
                <p>
                  {trip?.isPublic && trip?.shareSlug
                    ? 'Anyone with this read-only link can view your itinerary without editing it.'
                    : 'Generate a public read-only link to share this itinerary with friends or family.'}
                </p>
                {trip?.isPublic && trip?.shareSlug ? (
                  <>
                    <div className="share-box__link-row">
                      <input
                        className="bv-input"
                        readOnly
                        aria-label="Share URL"
                        value={`${window.location.origin}/shared/${trip.shareSlug}`}
                      />
                      <Button type="button" onClick={handleCopyShareLink}>Copy</Button>
                    </div>
                    <div className="share-box__actions">
                      <Link className="bv-button bv-button--secondary" to={`/shared/${trip.shareSlug}`}>
                        Open Shared View
                      </Link>
                      <Button variant="secondary" type="button" disabled={sharing} onClick={() => handleEnableShare(false)}>
                        Make Private
                      </Button>
                      <Button variant="danger" type="button" disabled={sharing} onClick={handleRevokeShare}>
                        Revoke Link
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="share-box__actions">
                    <Button type="button" disabled={sharing} onClick={() => handleEnableShare(true)}>
                      {sharing ? 'Generating…' : 'Create Public Share Link'}
                    </Button>
                  </div>
                )}
              </div>
            </Modal>

            <Modal
              open={metaModalOpen}
              eyebrow="Trip parameters"
              title="Update budget & travellers"
              onClose={() => !savingMeta && setMetaModalOpen(false)}
            >
              <form className="booking-dialog__form" onSubmit={submitMetaEdit}>
                <label>
                  <span>Travellers</span>
                  <input
                    className="bv-input"
                    type="number"
                    min="1"
                    max="50"
                    required
                    value={metaPeople}
                    onChange={(event) => setMetaPeople(event.target.value)}
                  />
                </label>
                <label>
                  <span>Total budget (INR)</span>
                  <input
                    className="bv-input"
                    type="number"
                    min="0"
                    value={metaBudget}
                    onChange={(event) => setMetaBudget(event.target.value)}
                  />
                </label>
                <Button type="submit" disabled={savingMeta}>
                  {savingMeta ? 'Saving…' : 'Save & Recalculate'}
                </Button>
              </form>
            </Modal>

            <Modal
              open={confirmOpen}
              eyebrow="Confirm removal"
              title="Delete this trip?"
              onClose={() => !deleting && setConfirmOpen(false)}
              actions={(
                <>
                  <Button variant="secondary" type="button" disabled={deleting} onClick={() => setConfirmOpen(false)}>
                    Cancel
                  </Button>
                  <Button variant="danger" type="button" disabled={deleting} onClick={handleDelete}>
                    {deleting ? 'Deleting…' : 'Delete Trip'}
                  </Button>
                </>
              )}
            >
              <p>Are you sure you want to delete <strong>{trip?.title || 'this itinerary'}</strong>? This cannot be undone.</p>
            </Modal>
          </>
        </ApiState>
      </Container>
    </div>
  );
}
