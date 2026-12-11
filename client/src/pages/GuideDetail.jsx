import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Container from '../components/common/Container';
import SectionHeading from '../components/common/SectionHeading';
import ApiState from '../components/common/ApiState';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import SaveButton from '../components/travel/SaveButton';
import { getGuide, getState } from '../services/api';

function titleFromSlug(slug = '') {
  return slug.split('-').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
}

function formatPrice(price) {
  return `₹${price.toLocaleString('en-IN')}`;
}

function GuideDetailSkeleton() {
  return (
    <div className="guide-detail-skeleton" role="status" aria-label="Loading guide profile">
      <Container className="guide-detail-skeleton__content">
        <div className="skeleton-line skeleton-line--short" />
        <div className="guide-detail-skeleton__columns">
          <div className="guide-detail-skeleton__main">
            <div className="guide-detail-skeleton__profile">
              <div className="skeleton-block guide-detail-skeleton__avatar" />
              <div className="guide-detail-skeleton__profile-lines">
                <div className="skeleton-line skeleton-line--short" />
                <div className="skeleton-line skeleton-line--title" />
              </div>
            </div>
            <div className="skeleton-block" />
          </div>
          <div className="skeleton-block guide-detail-skeleton__sidebar" />
        </div>
      </Container>
    </div>
  );
}

export default function GuideDetail() {
  const { id } = useParams();
  const [guide, setGuide] = useState(null);
  const [stateName, setStateName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [requestOpen, setRequestOpen] = useState(false);
  const [tourDate, setTourDate] = useState('');
  const [groupSize, setGroupSize] = useState('2');
  const [requestNote, setRequestNote] = useState('');
  const [requestMessage, setRequestMessage] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setGuide(null);
    setStateName('');

    getGuide(id)
      .then((data) => {
        if (active) setGuide(data.guide);
      })
      .catch((requestError) => {
        if (active) setError('unavailable');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, retryKey]);

  useEffect(() => {
    if (!guide?.stateSlug) return undefined;
    let active = true;
    getState(guide.stateSlug)
      .then((data) => {
        if (active) setStateName(data.state?.name || titleFromSlug(guide.stateSlug));
      })
      .catch(() => {
        if (active) setStateName(titleFromSlug(guide.stateSlug));
      });
    return () => {
      active = false;
    };
  }, [guide?.stateSlug]);

  if (loading || error || !guide) {
    return (
      <div className="guide-detail-page">
        {loading ? (
          <GuideDetailSkeleton />
        ) : (
          <Container className="guide-detail-empty">
            <Link className="text-link detail-back" to="/guides">← Back to guides</Link>
            <h1 className="detail-state-title">Guide profile</h1>
            <ApiState
              loading={false}
              error={error}
              empty={!error && !guide}
              emptyMessage="This guide profile is not available."
              onRetry={() => setRetryKey((key) => key + 1)}
            />
          </Container>
        )}
      </div>
    );
  }

  const name = guide.userId?.name || 'Local guide';
  const location = [guide.city, stateName || titleFromSlug(guide.stateSlug)].filter(Boolean).join(', ');
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

  return (
    <div className="guide-detail-page">
      <Container className="guide-detail-content">
        <Link className="text-link detail-back" to="/guides">← All guides</Link>
        <div className="guide-detail-layout">
          <article className="guide-profile">
            <header className="guide-profile__header">
              {guide.userId?.avatar ? (
                <img className="guide-profile__avatar" src={guide.userId.avatar} alt={`${name} profile`} />
              ) : (
                <span className="guide-profile__avatar guide-profile__avatar--initials" aria-label={`${name} profile placeholder`}>
                  {initials || '?'}
                </span>
              )}
              <div>
                {guide.isVerified && <span className="guide-card__verified">Verified guide</span>}
                <h1>{name}</h1>
                {location && <p className="guide-profile__location">{location}</p>}
                {guide.rating > 0 && <p className="guide-profile__rating">★ {guide.rating}</p>}
              </div>
            </header>

            {guide.bio && (
              <section className="guide-profile__section" aria-labelledby="guide-about-title">
                <SectionHeading id="guide-about-title" eyebrow="About the guide" title="A local perspective" />
                <p>{guide.bio}</p>
              </section>
            )}

            <section className="guide-profile__section" aria-labelledby="guide-details-title">
              <SectionHeading id="guide-details-title" eyebrow="Profile details" title="Know before you go" />
              <dl className="guide-profile__facts">
                {location && <div><dt>Location</dt><dd>{location}</dd></div>}
                {guide.languages?.length > 0 && <div><dt>Languages</dt><dd>{guide.languages.join(' · ')}</dd></div>}
                {guide.serviceType && <div><dt>Service</dt><dd>{guide.serviceType}</dd></div>}
                {Number.isFinite(guide.pricePerDay) && <div><dt>Rate</dt><dd>{formatPrice(guide.pricePerDay)} per day</dd></div>}
              </dl>
            </section>
          </article>

          <aside className="guide-request-panel" aria-label="Guide request">
            <SectionHeading title="Plan with this guide" level={3} />
            {Number.isFinite(guide.pricePerDay) && (
              <p className="guide-request-panel__price">{formatPrice(guide.pricePerDay)} <span>per day</span></p>
            )}
            <Button
              type="button"
              onClick={() => {
                setRequestMessage('');
                setRequestOpen(true);
              }}
            >
              Request Guide
            </Button>
            <SaveButton type="guides" item={guide} label="guide" />
            <p>Preview an availability inquiry or open our AI planner tailored for {location}.</p>
            <Link className="text-link" to={`/planner?destination=${encodeURIComponent(stateName || guide.city || '')}`}>
              Plan a trip in {stateName || guide.city || 'this region'} →
            </Link>
          </aside>
        </div>
      </Container>

      <Modal
        open={requestOpen}
        eyebrow="Demo inquiry preview"
        title={`Inquiry for ${name}`}
        onClose={() => setRequestOpen(false)}
      >
        <p className="booking-dialog__notice">This is a preview only. No guide booking or payment will be sent.</p>
        <form
          className="booking-dialog__form"
          onSubmit={(event) => {
            event.preventDefault();
            setRequestMessage('Demo only. Guide messaging and payments are not enabled in this preview.');
          }}
        >
          <label>
            <span>Preferred tour date</span>
            <input required type="date" value={tourDate} onChange={(e) => setTourDate(e.target.value)} />
          </label>
          <label>
            <span>Group size</span>
            <input required type="number" min="1" max="20" value={groupSize} onChange={(e) => setGroupSize(e.target.value)} />
          </label>
          <label className="booking-dialog__guests">
            <span>Interests or questions</span>
            <input
              maxLength={240}
              placeholder="e.g. Morning heritage walk and local food stops"
              value={requestNote}
              onChange={(e) => setRequestNote(e.target.value)}
            />
          </label>
          <Button type="submit">Preview inquiry</Button>
        </form>
        {requestMessage && <p className="booking-dialog__message" role="status">{requestMessage}</p>}
      </Modal>
    </div>
  );
}