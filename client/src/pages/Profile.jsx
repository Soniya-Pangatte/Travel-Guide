import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ApiState from '../components/common/ApiState';
import Container from '../components/common/Container';
import DestinationCard from '../components/travel/DestinationCard';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useSavedItems } from '../context/SavedItemsContext';
import { useToast } from '../context/ToastContext';
import { getTrips } from '../services/api';
import { formatDate, formatRupees, titleFromSlug } from '../utils/formatters';

const preferenceOptions = [
  'Heritage',
  'Nature',
  'Food',
  'Adventure',
  'Beaches',
  'Spiritual',
  'Shopping',
  'Wildlife',
  'Mountains',
];

const blankProfile = { name: '', bio: '', phone: '', avatar: '', preferences: [] };

export default function Profile() {
  const { user, loading: authLoading, logout, updateProfile } = useAuth();
  const { items, loading: savedLoading, error: savedError, retry: retrySaved } = useSavedItems();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [trips, setTrips] = useState([]);
  const [tripsLoading, setTripsLoading] = useState(true);
  const [tripsError, setTripsError] = useState('');
  const [tripsRetry, setTripsRetry] = useState(0);
  const [editing, setEditing] = useState(false);
  const [profileValues, setProfileValues] = useState(blankProfile);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileNotice, setProfileNotice] = useState('');

  useEffect(() => {
    let active = true;
    if (authLoading || !user) return () => { active = false; };

    setTripsLoading(true);
    setTripsError('');
    getTrips()
      .then((data) => {
        if (active) setTrips(data.trips || []);
      })
      .catch(() => {
        if (active) {
          setTrips([]);
          setTripsError('unavailable');
        }
      })
      .finally(() => {
        if (active) setTripsLoading(false);
      });

    return () => { active = false; };
  }, [authLoading, user, tripsRetry]);

  useEffect(() => {
    setProfileValues({
      name: user?.name || '',
      bio: user?.bio || '',
      phone: user?.phone || '',
      avatar: user?.avatar || '',
      preferences: Array.isArray(user?.preferences) ? user.preferences : [],
    });
  }, [user]);

  function handleLogout() {
    logout();
    notify('You have been signed out.', 'info');
    navigate('/login', { replace: true });
  }

  function beginEditing() {
    setProfileNotice('');
    setProfileError('');
    setEditing(true);
  }

  function cancelEditing() {
    setProfileValues({
      name: user?.name || '',
      bio: user?.bio || '',
      phone: user?.phone || '',
      avatar: user?.avatar || '',
      preferences: Array.isArray(user?.preferences) ? user.preferences : [],
    });
    setProfileError('');
    setEditing(false);
  }

  function togglePreference(pref) {
    setProfileValues((current) => ({
      ...current,
      preferences: current.preferences.includes(pref)
        ? current.preferences.filter((item) => item !== pref)
        : [...current.preferences, pref],
    }));
  }

  async function saveProfile(event) {
    event.preventDefault();
    const name = profileValues.name.trim();
    if (!name) {
      setProfileError('Please enter your name.');
      return;
    }

    setSavingProfile(true);
    setProfileError('');
    try {
      await updateProfile({
        name,
        bio: profileValues.bio.trim(),
        phone: profileValues.phone.trim(),
        avatar: profileValues.avatar.trim(),
        preferences: profileValues.preferences,
      });
      setEditing(false);
      setProfileNotice('Profile updated.');
      notify('Profile updated.', 'success');
    } catch (requestError) {
      setProfileError(requestError?.message || "We couldn't update your profile. Please try again.");
    } finally {
      setSavingProfile(false);
    }
  }

  if (authLoading) {
    return <div className="auth-route-loading" role="status">Loading your profile…</div>;
  }

  const stats = [
    { label: 'Saved Places', value: savedLoading || savedError ? '—' : items.places.length, to: '/saved?type=places' },
    { label: 'Saved Hotels', value: savedLoading || savedError ? '—' : items.hotels.length, to: '/saved?type=hotels' },
    { label: 'Saved Guides', value: savedLoading || savedError ? '—' : items.guides.length, to: '/saved?type=guides' },
    { label: 'My Trips', value: tripsLoading || tripsError ? '—' : trips.length, to: '/trips' },
  ];
  const initials = user?.name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '?';

  return (
    <div className="profile-dashboard">
      <Container>
        <header className="profile-dashboard__welcome">
          <div>
            <p className="bv-section-heading__eyebrow">Your travel dashboard</p>
            <h1>Welcome back, {user?.name || 'traveller'}</h1>
            <p>Your saved discoveries and journeys, gathered in one place.</p>
          </div>
          <div className="profile-dashboard__actions">
            <Button variant="secondary" type="button" onClick={beginEditing}>Edit Profile</Button>
            <Button variant="secondary" type="button" onClick={handleLogout}>Log out</Button>
          </div>
        </header>

        <section className="profile-stat-grid" aria-label="Your travel statistics">
          {stats.map((stat) => (
            <Link className="profile-stat" to={stat.to} key={stat.label}>
              <span>{stat.label}</span>
              <strong>{stat.value}</strong>
            </Link>
          ))}
        </section>

        <div className="profile-dashboard__columns">
          <section className="profile-dashboard__section" aria-labelledby="recent-trips-title">
            <div className="profile-dashboard__section-heading">
              <div>
                <p className="bv-section-heading__eyebrow">Your planned journeys</p>
                <h2 id="recent-trips-title">Recent Trips</h2>
              </div>
              <Link className="text-link" to="/trips">All trips <span aria-hidden="true">→</span></Link>
            </div>
            <ApiState
              loading={tripsLoading}
              error={tripsError}
              empty={!trips.length}
              loadingMessage="Loading your recent trips…"
              emptyMessage="Your saved itineraries will appear here. Start with the AI travel planner."
              onRetry={() => setTripsRetry((key) => key + 1)}
            >
              <div className="profile-recent-trips">
                {trips.slice(0, 3).map((trip) => {
                  const destination = trip.states?.filter(Boolean).join(', ');
                  return (
                    <Link className="profile-trip-row" to={`/trips/${trip._id}`} key={trip._id}>
                      <span className="profile-trip-row__marker" aria-hidden="true" />
                      <span className="profile-trip-row__content">
                        <strong>{trip.title || destination || 'Saved itinerary'}</strong>
                        <span>{[destination, Number.isFinite(trip.days) ? `${trip.days} days` : null, formatDate(trip.createdAt)].filter(Boolean).join(' · ')}</span>
                      </span>
                      {Number.isFinite(trip.budget?.total) && <span className="profile-trip-row__budget">{formatRupees(trip.budget.total)}</span>}
                    </Link>
                  );
                })}
              </div>
            </ApiState>
          </section>

          <section className="profile-dashboard__section" aria-labelledby="saved-destinations-title">
            <div className="profile-dashboard__section-heading">
              <div>
                <p className="bv-section-heading__eyebrow">Places to return to</p>
                <h2 id="saved-destinations-title">Saved Destinations</h2>
              </div>
              <Link className="text-link" to="/saved?type=places">All saved <span aria-hidden="true">→</span></Link>
            </div>
            <ApiState
              loading={savedLoading}
              error={savedError}
              empty={!items.places.length}
              loadingMessage="Loading saved destinations…"
              emptyMessage="Save a place while exploring and it will appear here."
              onRetry={retrySaved}
            >
              <div className="profile-saved-destinations">
                {items.places.slice(0, 3).map((place) => (
                  <DestinationCard
                    key={place._id}
                    place={place}
                    state={{ slug: place.stateSlug, name: titleFromSlug(place.stateSlug) }}
                  />
                ))}
              </div>
            </ApiState>
          </section>
        </div>

        <section className="profile-information" aria-labelledby="profile-information-title">
          <div className="profile-dashboard__section-heading">
            <div>
              <p className="bv-section-heading__eyebrow">Your account</p>
              <h2 id="profile-information-title">Profile Information</h2>
            </div>
          </div>
          {profileNotice && <p className="profile-form__notice" role="status">{profileNotice}</p>}
          {editing ? (
            <form className="profile-edit-form" onSubmit={saveProfile}>
              <label><span>Name</span><input autoComplete="name" maxLength="100" required value={profileValues.name} onChange={(event) => setProfileValues({ ...profileValues, name: event.target.value })} /></label>
              <label><span>Email</span><input type="email" value={user?.email || ''} readOnly /></label>
              <label><span>Phone</span><input type="tel" autoComplete="tel" maxLength="40" value={profileValues.phone} onChange={(event) => setProfileValues({ ...profileValues, phone: event.target.value })} /></label>
              <label><span>Profile image URL</span><input type="url" autoComplete="url" maxLength="2048" value={profileValues.avatar} onChange={(event) => setProfileValues({ ...profileValues, avatar: event.target.value })} /></label>
              <label className="profile-edit-form__wide"><span>About you</span><textarea rows="3" maxLength="1000" value={profileValues.bio} onChange={(event) => setProfileValues({ ...profileValues, bio: event.target.value })} /></label>
              <fieldset className="profile-edit-form__wide profile-preferences-fieldset">
                <legend>Travel preferences</legend>
                <div className="profile-preferences-options">
                  {preferenceOptions.map((pref) => (
                    <label
                      key={pref}
                      className={`planner-interest${profileValues.preferences.includes(pref) ? ' planner-interest--selected' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={profileValues.preferences.includes(pref)}
                        onChange={() => togglePreference(pref)}
                      />
                      <span>{pref}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {profileError && <p className="profile-form__error" role="alert">{profileError}</p>}
              <div className="profile-edit-form__actions">
                <Button type="submit" disabled={savingProfile}>{savingProfile ? 'Saving…' : 'Save Profile'}</Button>
                <Button variant="secondary" type="button" disabled={savingProfile} onClick={cancelEditing}>Cancel</Button>
              </div>
            </form>
          ) : (
            <div className="profile-information__content">
              {user?.avatar ? <img className="profile-information__avatar" src={user.avatar} alt={`${user.name || 'Your'} profile`} /> : <span className="profile-information__avatar profile-information__avatar--initials" aria-hidden="true">{initials}</span>}
              <dl>
                {user?.name && <div><dt>Name</dt><dd>{user.name}</dd></div>}
                {user?.email && <div><dt>Email</dt><dd>{user.email}</dd></div>}
                {user?.role && <div><dt>Account type</dt><dd>{user.role}</dd></div>}
                {user?.createdAt && formatDate(user.createdAt) && <div><dt>Member since</dt><dd>{formatDate(user.createdAt)}</dd></div>}
                {user?.phone && <div><dt>Phone</dt><dd>{user.phone}</dd></div>}
              </dl>
              {user?.bio && <p className="profile-information__bio">{user.bio}</p>}
              {user?.preferences?.length > 0 && (
                <div className="profile-preferences-list" aria-label="Travel preferences">
                  {user.preferences.map((pref) => <Badge key={pref} variant="brand">{pref}</Badge>)}
                </div>
              )}
            </div>
          )}
        </section>
      </Container>
    </div>
  );
}
