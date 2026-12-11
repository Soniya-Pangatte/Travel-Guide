import { useCallback, useEffect, useState } from 'react';
import ApiState from '../components/common/ApiState';
import Container from '../components/common/Container';
import SectionHeading from '../components/common/SectionHeading';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  createAdminHotel,
  createAdminPlace,
  deleteAdminHotel,
  deleteAdminPlace,
  deleteAdminReview,
  getAdminAuditLogs,
  getAdminGuides,
  getAdminHotels,
  getAdminOverview,
  getAdminPlaces,
  getAdminReviews,
  getAdminUsers,
  getStates,
  resolveAdminReview,
  updateAdminGuide,
  updateAdminHotel,
  updateAdminPlace,
  updateAdminUserRole,
} from '../services/api';
import { formatDate, formatRupees } from '../utils/formatters';

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'places', label: 'Destinations' },
  { key: 'hotels', label: 'Hotels' },
  { key: 'guides', label: 'Guides' },
  { key: 'reviews', label: 'Moderation' },
  { key: 'users', label: 'Users & Roles' },
  { key: 'audit', label: 'Audit Log' },
];

const EMPTY_PLACE_FORM = {
  name: '',
  stateSlug: '',
  cityName: '',
  type: 'Heritage',
  description: '',
  visitTime: '09:00 AM - 05:00 PM',
  entryFee: '0',
  lat: '',
  lng: '',
  featured: false,
  imagesText: '',
};

const EMPTY_HOTEL_FORM = {
  name: '',
  stateSlug: '',
  city: '',
  category: 'Boutique Heritage',
  pricePerNight: '4500',
  description: '',
  amenitiesText: 'Wi-Fi, Breakfast, Parking',
  imagesText: '',
  lat: '',
  lng: '',
  isFeatured: false,
};

export default function AdminDashboard() {
  const { user: currentUser } = useAuth();
  const { notify } = useToast();
  const [tab, setTab] = useState('overview');
  const [states, setStates] = useState([]);

  // Overview state
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState('');

  // Destinations state
  const [places, setPlaces] = useState([]);
  const [placeTotal, setPlaceTotal] = useState(0);
  const [placeSearch, setPlaceSearch] = useState('');
  const [placePage, setPlacePage] = useState(1);
  const [placePages, setPlacePages] = useState(1);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placeModalOpen, setPlaceModalOpen] = useState(false);
  const [editingPlaceId, setEditingPlaceId] = useState('');
  const [placeForm, setPlaceForm] = useState(EMPTY_PLACE_FORM);
  const [savingPlace, setSavingPlace] = useState(false);

  // Hotels state
  const [hotels, setHotels] = useState([]);
  const [hotelTotal, setHotelTotal] = useState(0);
  const [hotelSearch, setHotelSearch] = useState('');
  const [hotelPage, setHotelPage] = useState(1);
  const [hotelPages, setHotelPages] = useState(1);
  const [hotelsLoading, setHotelsLoading] = useState(false);
  const [hotelModalOpen, setHotelModalOpen] = useState(false);
  const [editingHotelId, setEditingHotelId] = useState('');
  const [hotelForm, setHotelForm] = useState(EMPTY_HOTEL_FORM);
  const [savingHotel, setSavingHotel] = useState(false);

  // Guides state
  const [guides, setGuides] = useState([]);
  const [guideStatusFilter, setGuideStatusFilter] = useState('all');
  const [guidePage, setGuidePage] = useState(1);
  const [guidePages, setGuidePages] = useState(1);
  const [guidesLoading, setGuidesLoading] = useState(false);
  const [rejectGuideModal, setRejectGuideModal] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Reviews moderation state
  const [reviews, setReviews] = useState([]);
  const [reviewFilter, setReviewFilter] = useState('reported');
  const [reviewPage, setReviewPage] = useState(1);
  const [reviewPages, setReviewPages] = useState(1);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  // Users & roles state
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userPage, setUserPage] = useState(1);
  const [userPages, setUserPages] = useState(1);
  const [usersLoading, setUsersLoading] = useState(false);

  // Audit logs
  const [logs, setLogs] = useState([]);
  const [logPage, setLogPage] = useState(1);
  const [logPages, setLogPages] = useState(1);
  const [logsLoading, setLogsLoading] = useState(false);

  // Confirm delete modal (replaces window.confirm)
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingTarget, setDeletingTarget] = useState(false);

  useEffect(() => {
    getStates()
      .then((data) => setStates(data.states || []))
      .catch(() => {});
  }, []);

  const loadOverview = useCallback(() => {
    setOverviewLoading(true);
    setOverviewError('');
    getAdminOverview()
      .then((data) => setOverview(data))
      .catch((err) => setOverviewError(err?.message || 'Unable to load admin metrics.'))
      .finally(() => setOverviewLoading(false));
  }, []);

  const loadPlaces = useCallback(() => {
    setPlacesLoading(true);
    getAdminPlaces({ q: placeSearch, page: String(placePage), limit: '10' })
      .then((data) => {
        setPlaces(data.places || []);
        setPlaceTotal(data.total || 0);
        setPlacePages(data.pages || 1);
      })
      .catch(() => notify('Unable to load destinations.', 'error'))
      .finally(() => setPlacesLoading(false));
  }, [placeSearch, placePage, notify]);

  const loadHotels = useCallback(() => {
    setHotelsLoading(true);
    getAdminHotels({ q: hotelSearch, page: String(hotelPage), limit: '10' })
      .then((data) => {
        setHotels(data.hotels || []);
        setHotelTotal(data.total || 0);
        setHotelPages(data.pages || 1);
      })
      .catch(() => notify('Unable to load hotels.', 'error'))
      .finally(() => setHotelsLoading(false));
  }, [hotelSearch, hotelPage, notify]);

  const loadGuides = useCallback(() => {
    setGuidesLoading(true);
    getAdminGuides({ status: guideStatusFilter, page: String(guidePage), limit: '10' })
      .then((data) => {
        setGuides(data.guides || []);
        setGuidePages(data.pages || 1);
      })
      .catch(() => notify('Unable to load guide applications.', 'error'))
      .finally(() => setGuidesLoading(false));
  }, [guideStatusFilter, guidePage, notify]);

  const loadReviews = useCallback(() => {
    setReviewsLoading(true);
    getAdminReviews({ filter: reviewFilter, page: String(reviewPage), limit: '10' })
      .then((data) => {
        setReviews(data.reviews || []);
        setReviewPages(data.pages || 1);
      })
      .catch(() => notify('Unable to load reviews.', 'error'))
      .finally(() => setReviewsLoading(false));
  }, [reviewFilter, reviewPage, notify]);

  const loadUsers = useCallback(() => {
    setUsersLoading(true);
    getAdminUsers({ q: userSearch, role: userRoleFilter, page: String(userPage), limit: '12' })
      .then((data) => {
        setUsers(data.users || []);
        setUserPages(data.pages || 1);
      })
      .catch(() => notify('Unable to load users.', 'error'))
      .finally(() => setUsersLoading(false));
  }, [userSearch, userRoleFilter, userPage, notify]);

  const loadLogs = useCallback(() => {
    setLogsLoading(true);
    getAdminAuditLogs({ page: String(logPage), limit: '15' })
      .then((data) => {
        setLogs(data.logs || []);
        setLogPages(data.pages || 1);
      })
      .catch(() => notify('Unable to load audit log.', 'error'))
      .finally(() => setLogsLoading(false));
  }, [logPage, notify]);

  useEffect(() => {
    if (tab === 'overview') loadOverview();
    if (tab === 'places') loadPlaces();
    if (tab === 'hotels') loadHotels();
    if (tab === 'guides') loadGuides();
    if (tab === 'reviews') loadReviews();
    if (tab === 'users') loadUsers();
    if (tab === 'audit') loadLogs();
  }, [tab, loadOverview, loadPlaces, loadHotels, loadGuides, loadReviews, loadUsers, loadLogs]);

  function openNewPlace() {
    setEditingPlaceId('');
    setPlaceForm({ ...EMPTY_PLACE_FORM, stateSlug: states[0]?.slug || '' });
    setPlaceModalOpen(true);
  }

  function openEditPlace(place) {
    setEditingPlaceId(place._id);
    setPlaceForm({
      name: place.name || '',
      stateSlug: place.stateSlug || '',
      cityName: place.cityName || '',
      type: place.type || 'Heritage',
      description: place.description || '',
      visitTime: place.visitTime || '',
      entryFee: String(place.entryFee ?? 0),
      lat: place.location?.coordinates?.[1] ? String(place.location.coordinates[1]) : '',
      lng: place.location?.coordinates?.[0] ? String(place.location.coordinates[0]) : '',
      featured: Boolean(place.featured),
      imagesText: (place.images || []).join('\n'),
    });
    setPlaceModalOpen(true);
  }

  async function submitPlace(event) {
    event.preventDefault();
    setSavingPlace(true);
    try {
      const payload = {
        name: placeForm.name.trim(),
        stateSlug: placeForm.stateSlug,
        cityName: placeForm.cityName.trim(),
        type: placeForm.type.trim(),
        description: placeForm.description.trim(),
        visitTime: placeForm.visitTime.trim(),
        entryFee: Number(placeForm.entryFee) || 0,
        lat: Number(placeForm.lat),
        lng: Number(placeForm.lng),
        featured: Boolean(placeForm.featured),
        images: placeForm.imagesText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
      };
      if (editingPlaceId) {
        await updateAdminPlace(editingPlaceId, payload);
        notify('Destination updated.', 'success');
      } else {
        await createAdminPlace(payload);
        notify('Destination added.', 'success');
      }
      setPlaceModalOpen(false);
      loadPlaces();
      loadOverview();
    } catch (err) {
      notify(err?.message || 'Unable to save destination.', 'error');
    } finally {
      setSavingPlace(false);
    }
  }

  function handleDeletePlace(id, name) {
    setDeleteTarget({ kind: 'place', id, name });
  }

  async function togglePlaceFeatured(place) {
    try {
      await updateAdminPlace(place._id, { featured: !place.featured });
      loadPlaces();
    } catch (err) {
      notify(err?.message || 'Unable to update featured status.', 'error');
    }
  }

  function openNewHotel() {
    setEditingHotelId('');
    setHotelForm({ ...EMPTY_HOTEL_FORM, stateSlug: states[0]?.slug || '' });
    setHotelModalOpen(true);
  }

  function openEditHotel(hotel) {
    setEditingHotelId(hotel._id);
    setHotelForm({
      name: hotel.name || '',
      stateSlug: hotel.stateSlug || '',
      city: hotel.city || '',
      category: hotel.category || 'Hotel',
      pricePerNight: String(hotel.pricePerNight ?? 0),
      description: hotel.description || '',
      amenitiesText: (hotel.amenities || []).join(', '),
      imagesText: (hotel.images || []).join('\n'),
      lat: hotel.location?.coordinates?.[1] ? String(hotel.location.coordinates[1]) : '',
      lng: hotel.location?.coordinates?.[0] ? String(hotel.location.coordinates[0]) : '',
      isFeatured: Boolean(hotel.isFeatured),
    });
    setHotelModalOpen(true);
  }

  async function submitHotel(event) {
    event.preventDefault();
    setSavingHotel(true);
    try {
      const payload = {
        name: hotelForm.name.trim(),
        stateSlug: hotelForm.stateSlug,
        city: hotelForm.city.trim(),
        category: hotelForm.category.trim(),
        pricePerNight: Number(hotelForm.pricePerNight) || 0,
        description: hotelForm.description.trim(),
        amenities: hotelForm.amenitiesText.split(',').map((s) => s.trim()).filter(Boolean),
        images: hotelForm.imagesText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
        isFeatured: Boolean(hotelForm.isFeatured),
        ...(hotelForm.lat && hotelForm.lng ? { lat: Number(hotelForm.lat), lng: Number(hotelForm.lng) } : {}),
      };
      if (editingHotelId) {
        await updateAdminHotel(editingHotelId, payload);
        notify('Hotel updated.', 'success');
      } else {
        await createAdminHotel(payload);
        notify('Hotel added.', 'success');
      }
      setHotelModalOpen(false);
      loadHotels();
      loadOverview();
    } catch (err) {
      notify(err?.message || 'Unable to save hotel.', 'error');
    } finally {
      setSavingHotel(false);
    }
  }

  function handleDeleteHotel(id, name) {
    setDeleteTarget({ kind: 'hotel', id, name });
  }

  async function confirmAdminDelete() {
    if (!deleteTarget) return;
    setDeletingTarget(true);
    try {
      if (deleteTarget.kind === 'place') {
        await deleteAdminPlace(deleteTarget.id);
        notify('Destination removed.', 'info');
        loadPlaces();
      } else {
        await deleteAdminHotel(deleteTarget.id);
        notify('Hotel deleted.', 'info');
        loadHotels();
      }
      loadOverview();
      setDeleteTarget(null);
    } catch (err) {
      notify(err?.message || `Unable to delete ${deleteTarget.kind}.`, 'error');
    } finally {
      setDeletingTarget(false);
    }
  }

  async function handleGuideDecision(guideId, status, reason = '') {
    try {
      await updateAdminGuide(guideId, { status, ...(reason ? { rejectionReason: reason } : {}) });
      notify(`Guide application marked ${status}.`, 'success');
      setRejectGuideModal(null);
      setRejectionReason('');
      loadGuides();
      loadOverview();
    } catch (err) {
      notify(err?.message || 'Unable to update guide status.', 'error');
    }
  }

  async function handleReviewResolve(reviewId, updates) {
    try {
      await resolveAdminReview(reviewId, updates);
      notify('Moderation decision saved.', 'success');
      loadReviews();
      loadOverview();
    } catch (err) {
      notify(err?.message || 'Unable to resolve review.', 'error');
    }
  }

  async function handleReviewRemove(reviewId) {
    try {
      await deleteAdminReview(reviewId);
      notify('Review removed.', 'info');
      loadReviews();
      loadOverview();
    } catch (err) {
      notify(err?.message || 'Unable to remove review.', 'error');
    }
  }

  async function handleRoleChange(userId, role) {
    try {
      await updateAdminUserRole(userId, role);
      notify(`User role updated to ${role}.`, 'success');
      loadUsers();
      loadOverview();
    } catch (err) {
      notify(err?.message || 'Unable to change user role.', 'error');
    }
  }

  const stats = overview?.stats;

  return (
    <div className="admin-page section-space">
      <Container>
        <div className="admin-header">
          <SectionHeading
            level={1}
            eyebrow="Administration & RBAC"
            title="RoveIndia Control Center"
            description="Manage destinations, curated hotels, guide verification, community moderation, and platform roles."
          />
          <Badge variant="brand">Role: {currentUser?.role}</Badge>
        </div>

        <nav className="admin-tabs" role="tablist" aria-label="Admin sections">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === item.key}
              className={`region-pill${tab === item.key ? ' region-pill--active' : ''}`}
              onClick={() => setTab(item.key)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {tab === 'overview' && (
          <ApiState
            loading={overviewLoading}
            error={overviewError}
            errorMessage={overviewError}
            empty={!stats}
            loadingMessage="Aggregating live MongoDB platform metrics…"
            onRetry={loadOverview}
          >
            <div className="admin-stats-grid">
              <article className="admin-stat-card">
                <span>Registered Users</span>
                <strong>{stats?.totalUsers ?? 0}</strong>
                <small>
                  Travelers {stats?.usersByRole?.traveler ?? 0} · Guides {stats?.usersByRole?.guide ?? 0} · Admins {stats?.usersByRole?.admin ?? 0}
                </small>
              </article>
              <article className="admin-stat-card">
                <span>Destinations</span>
                <strong>{stats?.totalDestinations ?? 0}</strong>
                <small>{stats?.featuredDestinations ?? 0} featured across {stats?.totalStates ?? 0} states</small>
              </article>
              <article className="admin-stat-card">
                <span>Hotels</span>
                <strong>{stats?.totalHotels ?? 0}</strong>
                <small>{stats?.featuredHotels ?? 0} featured stays</small>
              </article>
              <article className="admin-stat-card">
                <span>Local Guides</span>
                <strong>{stats?.totalGuides ?? 0}</strong>
                <small>{stats?.verifiedGuides ?? 0} verified · {stats?.pendingGuides ?? 0} pending</small>
              </article>
              <article className="admin-stat-card">
                <span>Saved Trips</span>
                <strong>{stats?.totalTrips ?? 0}</strong>
                <small>{stats?.aiTrips ?? 0} AI-planned · {stats?.sharedTrips ?? 0} shared links</small>
              </article>
              <article className="admin-stat-card">
                <span>Community Reviews</span>
                <strong>{stats?.reviewStats?.total ?? 0}</strong>
                <small>
                  Avg ★ {stats?.reviewStats?.averageRating ?? 0} · {stats?.reviewStats?.reported ?? 0} reported
                </small>
              </article>
            </div>

            <section className="admin-section" aria-labelledby="recent-activity-title">
              <h2 id="recent-activity-title">Recent Platform Activity</h2>
              {overview?.recentActivity?.length ? (
                <ul className="admin-activity-list">
                  {overview.recentActivity.map((item) => (
                    <li key={item.id}>
                      <div>
                        <Badge variant={item.kind === 'admin_action' ? 'brand' : 'neutral'}>{item.kind.replace('_', ' ')}</Badge>
                        <strong>{item.title}</strong>
                      </div>
                      <span>{item.actor} · {formatDate(item.timestamp)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="admin-empty">No recent activity logged yet.</p>
              )}
            </section>
          </ApiState>
        )}

        {tab === 'places' && (
          <section className="admin-section">
            <div className="admin-toolbar">
              <input
                className="bv-input"
                type="search"
                placeholder="Search destinations, cities, categories…"
                value={placeSearch}
                onChange={(e) => {
                  setPlaceSearch(e.target.value);
                  setPlacePage(1);
                }}
              />
              <Button type="button" onClick={openNewPlace}>+ Add Destination</Button>
            </div>
            <ApiState loading={placesLoading} error="" empty={!places.length} emptyMessage="No destinations found.">
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Destination</th>
                      <th>Category</th>
                      <th>Coordinates</th>
                      <th>Featured</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {places.map((place) => (
                      <tr key={place._id}>
                        <td>
                          <strong>{place.name}</strong>
                          <small>{place.cityName}, {place.stateSlug}</small>
                        </td>
                        <td>{place.type || '—'}</td>
                        <td>
                          {place.location?.coordinates?.[1]
                            ? `${Number(place.location.coordinates[1]).toFixed(3)}, ${Number(place.location.coordinates[0]).toFixed(3)}`
                            : 'Not set'}
                        </td>
                        <td>
                          <button type="button" className="admin-inline-toggle" onClick={() => togglePlaceFeatured(place)}>
                            {place.featured ? 'Featured ★' : 'Standard'}
                          </button>
                        </td>
                        <td className="admin-row-actions">
                          <Button variant="secondary" type="button" onClick={() => openEditPlace(place)}>Edit</Button>
                          <Button variant="danger" type="button" onClick={() => handleDeletePlace(place._id, place.name)}>Delete</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {placePages > 1 && (
                <nav className="hotel-pagination" aria-label="Admin destination pages">
                  <button type="button" disabled={placePage <= 1} onClick={() => setPlacePage((p) => p - 1)}>Previous</button>
                  <span>Page {placePage} of {placePages} ({placeTotal})</span>
                  <button type="button" disabled={placePage >= placePages} onClick={() => setPlacePage((p) => p + 1)}>Next</button>
                </nav>
              )}
            </ApiState>
          </section>
        )}

        {tab === 'hotels' && (
          <section className="admin-section">
            <div className="admin-toolbar">
              <input
                className="bv-input"
                type="search"
                placeholder="Search hotels, cities, categories…"
                value={hotelSearch}
                onChange={(e) => {
                  setHotelSearch(e.target.value);
                  setHotelPage(1);
                }}
              />
              <Button type="button" onClick={openNewHotel}>+ Add Hotel</Button>
            </div>
            <ApiState loading={hotelsLoading} error="" empty={!hotels.length} emptyMessage="No hotels found.">
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Hotel</th>
                      <th>Category</th>
                      <th>Nightly Price</th>
                      <th>Amenities</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hotels.map((hotel) => (
                      <tr key={hotel._id}>
                        <td>
                          <strong>{hotel.name}</strong>
                          <small>{hotel.city}, {hotel.stateSlug}</small>
                        </td>
                        <td>{hotel.category || '—'}</td>
                        <td>{formatRupees(hotel.pricePerNight)}</td>
                        <td>{(hotel.amenities || []).slice(0, 3).join(', ') || '—'}</td>
                        <td className="admin-row-actions">
                          <Button variant="secondary" type="button" onClick={() => openEditHotel(hotel)}>Edit</Button>
                          <Button variant="danger" type="button" onClick={() => handleDeleteHotel(hotel._id, hotel.name)}>Delete</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {hotelPages > 1 && (
                <nav className="hotel-pagination" aria-label="Admin hotel pages">
                  <button type="button" disabled={hotelPage <= 1} onClick={() => setHotelPage((p) => p - 1)}>Previous</button>
                  <span>Page {hotelPage} of {hotelPages} ({hotelTotal})</span>
                  <button type="button" disabled={hotelPage >= hotelPages} onClick={() => setHotelPage((p) => p + 1)}>Next</button>
                </nav>
              )}
            </ApiState>
          </section>
        )}

        {tab === 'guides' && (
          <section className="admin-section">
            <div className="admin-toolbar">
              <div className="region-filter-bar" role="group" aria-label="Filter guide applications">
                {['all', 'pending', 'approved', 'rejected'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`region-pill${guideStatusFilter === st ? ' region-pill--active' : ''}`}
                    onClick={() => {
                      setGuideStatusFilter(st);
                      setGuidePage(1);
                    }}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
            <ApiState loading={guidesLoading} error="" empty={!guides.length} emptyMessage="No guide applications match this filter.">
              <div className="admin-cards-stack">
                {guides.map((g) => (
                  <article className="admin-review-card" key={g._id}>
                    <div className="admin-review-card__top">
                      <div>
                        <strong>{g.userId?.name || 'Applicant'}</strong>
                        <span>{g.userId?.email} · {g.city}, {g.stateSlug} · {formatRupees(g.pricePerDay)}/day</span>
                      </div>
                      <Badge variant={g.isVerified ? 'brand' : g.status === 'rejected' ? 'accent' : 'neutral'}>
                        {g.isVerified ? 'verified' : g.status || 'pending'}
                      </Badge>
                    </div>
                    <p>{g.bio}</p>
                    <div className="admin-row-actions">
                      {!g.isVerified && (
                        <Button type="button" onClick={() => handleGuideDecision(g._id, 'approved')}>
                          Approve &amp; Verify
                        </Button>
                      )}
                      {g.status !== 'rejected' && (
                        <Button
                          variant="danger"
                          type="button"
                          onClick={() => {
                            setRejectGuideModal(g);
                            setRejectionReason(g.rejectionReason || '');
                          }}
                        >
                          Reject
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        type="button"
                        onClick={() => updateAdminGuide(g._id, { isPremium: !g.isPremium }).then(loadGuides)}
                      >
                        {g.isPremium ? 'Remove Premium' : 'Mark Premium'}
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
              {guidePages > 1 && (
                <nav className="hotel-pagination">
                  <button type="button" disabled={guidePage <= 1} onClick={() => setGuidePage((p) => p - 1)}>Previous</button>
                  <span>Page {guidePage} of {guidePages}</span>
                  <button type="button" disabled={guidePage >= guidePages} onClick={() => setGuidePage((p) => p + 1)}>Next</button>
                </nav>
              )}
            </ApiState>
          </section>
        )}

        {tab === 'reviews' && (
          <section className="admin-section">
            <div className="admin-toolbar">
              <div className="region-filter-bar" role="group" aria-label="Filter moderation queue">
                {['reported', 'pending', 'rejected', 'approved', 'all'].map((flt) => (
                  <button
                    key={flt}
                    type="button"
                    className={`region-pill${reviewFilter === flt ? ' region-pill--active' : ''}`}
                    onClick={() => {
                      setReviewFilter(flt);
                      setReviewPage(1);
                    }}
                  >
                    {flt}
                  </button>
                ))}
              </div>
            </div>
            <ApiState loading={reviewsLoading} error="" empty={!reviews.length} emptyMessage="No reviews in this moderation view.">
              <div className="admin-cards-stack">
                {reviews.map((rev) => (
                  <article className="admin-review-card" key={rev._id}>
                    <div className="admin-review-card__top">
                      <div>
                        <strong>{rev.userId?.name || 'User'} ({rev.targetType}) · ★ {rev.rating}</strong>
                        <span>{rev.userId?.email} · {formatDate(rev.createdAt)}</span>
                      </div>
                      <div className="review-card__badges">
                        <Badge variant={rev.status === 'approved' ? 'brand' : 'accent'}>{rev.status}</Badge>
                        {rev.reportStatus === 'reported' && (
                          <Badge variant="accent">Reported ({rev.reportedCount || 1})</Badge>
                        )}
                      </div>
                    </div>
                    {rev.title && <h4>{rev.title}</h4>}
                    <p>{rev.comment}</p>
                    {rev.reports?.length > 0 && (
                      <ul className="admin-reports-list">
                        {rev.reports.map((rep, idx) => (
                          <li key={idx}>Report: &ldquo;{rep.reason}&rdquo; ({rep.userId?.name || 'Traveler'})</li>
                        ))}
                      </ul>
                    )}
                    <div className="admin-row-actions">
                      <Button
                        type="button"
                        onClick={() => handleReviewResolve(rev._id, { status: 'approved', reportStatus: 'resolved' })}
                      >
                        Approve &amp; Resolve
                      </Button>
                      <Button
                        variant="secondary"
                        type="button"
                        onClick={() => handleReviewResolve(rev._id, { status: 'rejected', reportStatus: 'resolved', moderationNote: 'Hidden by moderator' })}
                      >
                        Hide Review
                      </Button>
                      <Button variant="danger" type="button" onClick={() => handleReviewRemove(rev._id)}>
                        Delete Permanently
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
              {reviewPages > 1 && (
                <nav className="hotel-pagination">
                  <button type="button" disabled={reviewPage <= 1} onClick={() => setReviewPage((p) => p - 1)}>Previous</button>
                  <span>Page {reviewPage} of {reviewPages}</span>
                  <button type="button" disabled={reviewPage >= reviewPages} onClick={() => setReviewPage((p) => p + 1)}>Next</button>
                </nav>
              )}
            </ApiState>
          </section>
        )}

        {tab === 'users' && (
          <section className="admin-section">
            <div className="admin-toolbar">
              <input
                className="bv-input"
                type="search"
                placeholder="Search users by name or email…"
                value={userSearch}
                onChange={(e) => {
                  setUserSearch(e.target.value);
                  setUserPage(1);
                }}
              />
              <select
                className="bv-input"
                value={userRoleFilter}
                onChange={(e) => {
                  setUserRoleFilter(e.target.value);
                  setUserPage(1);
                }}
              >
                <option value="">All roles</option>
                <option value="traveler">Traveler</option>
                <option value="guide">Guide</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <ApiState loading={usersLoading} error="" empty={!users.length} emptyMessage="No users match your search.">
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Joined</th>
                      <th>Current Role</th>
                      <th>Assign Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u._id}>
                        <td>
                          <strong>{u.name}</strong>
                          <small>{u.email}</small>
                        </td>
                        <td>{formatDate(u.createdAt)}</td>
                        <td><Badge variant={u.role === 'admin' ? 'brand' : 'neutral'}>{u.role}</Badge></td>
                        <td>
                          <select
                            className="bv-input"
                            aria-label={`Role for ${u.email}`}
                            disabled={u._id === currentUser?._id || u._id === currentUser?.id}
                            value={u.role}
                            onChange={(e) => handleRoleChange(u._id, e.target.value)}
                          >
                            <option value="traveler">traveler</option>
                            <option value="guide">guide</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {userPages > 1 && (
                <nav className="hotel-pagination">
                  <button type="button" disabled={userPage <= 1} onClick={() => setUserPage((p) => p - 1)}>Previous</button>
                  <span>Page {userPage} of {userPages}</span>
                  <button type="button" disabled={userPage >= userPages} onClick={() => setUserPage((p) => p + 1)}>Next</button>
                </nav>
              )}
            </ApiState>
          </section>
        )}

        {tab === 'audit' && (
          <section className="admin-section">
            <ApiState loading={logsLoading} error="" empty={!logs.length} emptyMessage="No administrative actions recorded yet.">
              <ul className="admin-activity-list">
                {logs.map((log) => (
                  <li key={log._id}>
                    <div>
                      <Badge variant="brand">{log.action}</Badge>
                      <strong>{log.summary}</strong>
                    </div>
                    <span>{log.adminId?.email || 'Admin'} · {formatDate(log.createdAt)}</span>
                  </li>
                ))}
              </ul>
              {logPages > 1 && (
                <nav className="hotel-pagination">
                  <button type="button" disabled={logPage <= 1} onClick={() => setLogPage((p) => p - 1)}>Previous</button>
                  <span>Page {logPage} of {logPages}</span>
                  <button type="button" disabled={logPage >= logPages} onClick={() => setLogPage((p) => p + 1)}>Next</button>
                </nav>
              )}
            </ApiState>
          </section>
        )}

        {/* Place Modal */}
        <Modal
          open={placeModalOpen}
          eyebrow="Destination catalog"
          title={editingPlaceId ? 'Edit destination' : 'Add destination'}
          onClose={() => !savingPlace && setPlaceModalOpen(false)}
        >
          <form className="booking-dialog__form" onSubmit={submitPlace}>
            <label>
              <span>Name</span>
              <input className="bv-input" required value={placeForm.name} onChange={(e) => setPlaceForm({ ...placeForm, name: e.target.value })} />
            </label>
            <label>
              <span>State</span>
              <select className="bv-input" required value={placeForm.stateSlug} onChange={(e) => setPlaceForm({ ...placeForm, stateSlug: e.target.value })}>
                <option value="">Select state…</option>
                {states.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
              </select>
            </label>
            <label>
              <span>City</span>
              <input className="bv-input" required value={placeForm.cityName} onChange={(e) => setPlaceForm({ ...placeForm, cityName: e.target.value })} />
            </label>
            <label>
              <span>Category</span>
              <input className="bv-input" required value={placeForm.type} onChange={(e) => setPlaceForm({ ...placeForm, type: e.target.value })} />
            </label>
            <label>
              <span>Latitude (-90..90)</span>
              <input className="bv-input" type="number" step="any" required value={placeForm.lat} onChange={(e) => setPlaceForm({ ...placeForm, lat: e.target.value })} />
            </label>
            <label>
              <span>Longitude (-180..180)</span>
              <input className="bv-input" type="number" step="any" required value={placeForm.lng} onChange={(e) => setPlaceForm({ ...placeForm, lng: e.target.value })} />
            </label>
            <label>
              <span>Entry fee (INR)</span>
              <input className="bv-input" type="number" min="0" value={placeForm.entryFee} onChange={(e) => setPlaceForm({ ...placeForm, entryFee: e.target.value })} />
            </label>
            <label className="admin-checkbox">
              <input type="checkbox" checked={placeForm.featured} onChange={(e) => setPlaceForm({ ...placeForm, featured: e.target.checked })} />
              <span>Feature on discovery</span>
            </label>
            <label className="booking-dialog__guests">
              <span>Description</span>
              <textarea className="bv-input" rows={3} required minLength={10} value={placeForm.description} onChange={(e) => setPlaceForm({ ...placeForm, description: e.target.value })} />
            </label>
            <label className="booking-dialog__guests">
              <span>Image URLs (one https:// URL per line)</span>
              <textarea className="bv-input" rows={2} value={placeForm.imagesText} onChange={(e) => setPlaceForm({ ...placeForm, imagesText: e.target.value })} />
            </label>
            <Button type="submit" disabled={savingPlace}>{savingPlace ? 'Saving…' : 'Save Destination'}</Button>
          </form>
        </Modal>

        {/* Hotel Modal */}
        <Modal
          open={hotelModalOpen}
          eyebrow="Hospitality catalog"
          title={editingHotelId ? 'Edit hotel' : 'Add hotel'}
          onClose={() => !savingHotel && setHotelModalOpen(false)}
        >
          <form className="booking-dialog__form" onSubmit={submitHotel}>
            <label>
              <span>Hotel Name</span>
              <input className="bv-input" required value={hotelForm.name} onChange={(e) => setHotelForm({ ...hotelForm, name: e.target.value })} />
            </label>
            <label>
              <span>State</span>
              <select className="bv-input" required value={hotelForm.stateSlug} onChange={(e) => setHotelForm({ ...hotelForm, stateSlug: e.target.value })}>
                <option value="">Select state…</option>
                {states.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
              </select>
            </label>
            <label>
              <span>City</span>
              <input className="bv-input" required value={hotelForm.city} onChange={(e) => setHotelForm({ ...hotelForm, city: e.target.value })} />
            </label>
            <label>
              <span>Category</span>
              <input className="bv-input" required value={hotelForm.category} onChange={(e) => setHotelForm({ ...hotelForm, category: e.target.value })} />
            </label>
            <label>
              <span>Price per night (INR)</span>
              <input className="bv-input" type="number" min="0" required value={hotelForm.pricePerNight} onChange={(e) => setHotelForm({ ...hotelForm, pricePerNight: e.target.value })} />
            </label>
            <label>
              <span>Amenities (comma separated)</span>
              <input className="bv-input" value={hotelForm.amenitiesText} onChange={(e) => setHotelForm({ ...hotelForm, amenitiesText: e.target.value })} />
            </label>
            <label>
              <span>Latitude (optional, -90..90)</span>
              <input className="bv-input" type="number" step="any" value={hotelForm.lat} onChange={(e) => setHotelForm({ ...hotelForm, lat: e.target.value })} />
            </label>
            <label>
              <span>Longitude (optional, -180..180)</span>
              <input className="bv-input" type="number" step="any" value={hotelForm.lng} onChange={(e) => setHotelForm({ ...hotelForm, lng: e.target.value })} />
            </label>
            <label className="admin-checkbox">
              <input type="checkbox" checked={hotelForm.isFeatured} onChange={(e) => setHotelForm({ ...hotelForm, isFeatured: e.target.checked })} />
              <span>Feature stay on discovery</span>
            </label>
            <label className="booking-dialog__guests">
              <span>Description</span>
              <textarea className="bv-input" rows={3} value={hotelForm.description} onChange={(e) => setHotelForm({ ...hotelForm, description: e.target.value })} />
            </label>
            <label className="booking-dialog__guests">
              <span>Image URLs (one https:// URL per line)</span>
              <textarea className="bv-input" rows={2} value={hotelForm.imagesText} onChange={(e) => setHotelForm({ ...hotelForm, imagesText: e.target.value })} />
            </label>
            <Button type="submit" disabled={savingHotel}>{savingHotel ? 'Saving…' : 'Save Hotel'}</Button>
          </form>
        </Modal>

        {/* Guide Rejection Modal */}
        <Modal
          open={Boolean(rejectGuideModal)}
          eyebrow="Guide verification"
          title="Reject guide application"
          onClose={() => setRejectGuideModal(null)}
        >
          <form
            className="booking-dialog__form"
            onSubmit={(e) => {
              e.preventDefault();
              if (rejectGuideModal) handleGuideDecision(rejectGuideModal._id, 'rejected', rejectionReason.trim());
            }}
          >
            <label className="booking-dialog__guests">
              <span>Reason for rejection</span>
              <textarea
                className="bv-input"
                rows={3}
                required
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Explain what the applicant needs to fix before reapplying…"
              />
            </label>
            <Button variant="danger" type="submit">Confirm Rejection</Button>
          </form>
        </Modal>

        {/* Confirm Admin Delete Modal */}
        <Modal
          open={Boolean(deleteTarget)}
          eyebrow="Confirm removal"
          title={`Delete ${deleteTarget?.kind || 'item'}?`}
          onClose={() => !deletingTarget && setDeleteTarget(null)}
          actions={(
            <>
              <Button variant="secondary" type="button" disabled={deletingTarget} onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button variant="danger" type="button" disabled={deletingTarget} onClick={confirmAdminDelete}>
                {deletingTarget ? 'Deleting…' : 'Delete'}
              </Button>
            </>
          )}
        >
          <p>
            Are you sure you want to delete <strong>{deleteTarget?.name}</strong>? This action removes it from the catalog.
          </p>
        </Modal>
      </Container>
    </div>
  );
}
