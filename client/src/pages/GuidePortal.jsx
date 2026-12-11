import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ApiState from '../components/common/ApiState';
import Container from '../components/common/Container';
import SectionHeading from '../components/common/SectionHeading';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  getMyGuideProfile,
  getStates,
  registerGuideProfile,
  updateMyGuideProfile,
} from '../services/api';

const EMPTY_FORM = {
  stateSlug: '',
  city: '',
  serviceType: 'Heritage & Cultural Guide',
  languages: 'English, Hindi',
  pricePerDay: '2500',
  bio: '',
  profileUrl: '',
};

export default function GuidePortal() {
  const { user, refreshSession } = useAuth();
  const { notify } = useToast();
  const [guide, setGuide] = useState(null);
  const [states, setStates] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([getMyGuideProfile(), getStates()])
      .then(([profileRes, statesRes]) => {
        if (!active) return;
        const g = profileRes.guide;
        const stList = statesRes.states || [];
        setStates(stList);
        setGuide(g);
        if (g) {
          setForm({
            stateSlug: g.stateSlug || '',
            city: g.city || '',
            serviceType: g.serviceType || 'Heritage & Cultural Guide',
            languages: (g.languages || []).join(', '),
            pricePerDay: String(g.pricePerDay ?? 2500),
            bio: g.bio || '',
            profileUrl: g.profileUrl || '',
          });
        } else if (stList[0]) {
          setForm((prev) => ({ ...prev, stateSlug: stList[0].slug }));
        }
      })
      .catch(() => {
        if (active) setError('Unable to load your guide portal right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        stateSlug: form.stateSlug,
        city: form.city.trim(),
        serviceType: form.serviceType.trim(),
        languages: form.languages.split(',').map((s) => s.trim()).filter(Boolean),
        pricePerDay: Number(form.pricePerDay) || 0,
        bio: form.bio.trim(),
        ...(form.profileUrl.trim() ? { profileUrl: form.profileUrl.trim() } : {}),
      };

      const data = guide
        ? await updateMyGuideProfile(payload)
        : await registerGuideProfile(payload);

      setGuide(data.guide);
      await refreshSession?.().catch(() => {});
      notify(guide ? 'Guide profile updated.' : 'Guide application submitted for admin review.', 'success');
    } catch (err) {
      notify(err?.message || 'Unable to save guide application.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="guide-portal-page section-space">
      <Container>
        <Link className="text-link trip-detail-back" to="/guides">← Back to local guides</Link>
        <div className="guide-portal__header">
          <SectionHeading
            level={1}
            eyebrow="Local expert portal"
            title={guide ? 'Your Guide Profile' : 'Apply as a Local Guide'}
            description="Verified guides appear in regional discovery and receive the guide role once approved by an administrator."
          />
          {user && <Badge variant="neutral">Account role: {user.role}</Badge>}
        </div>

        <ApiState loading={loading} error={error} errorMessage={error} empty={false} loadingMessage="Loading guide portal…">
          {guide && (
            <div className="guide-status-banner">
              <div>
                <strong>Application Status: </strong>
                <Badge variant={guide.isVerified ? 'brand' : guide.status === 'rejected' ? 'accent' : 'neutral'}>
                  {guide.isVerified ? 'Approved & Verified' : guide.status === 'rejected' ? 'Rejected' : 'Pending Admin Verification'}
                </Badge>
              </div>
              {guide.rejectionReason && (
                <p className="guide-status-banner__reason">Moderator feedback: {guide.rejectionReason}</p>
              )}
              {guide.isVerified && (
                <Link className="text-link" to={`/guides/${guide._id}`}>View public profile →</Link>
              )}
            </div>
          )}

          <form className="admin-form-card" onSubmit={handleSubmit}>
            <div className="admin-form-grid">
              <label>
                <span>State</span>
                <select
                  className="bv-input"
                  required
                  value={form.stateSlug}
                  onChange={(e) => setForm({ ...form, stateSlug: e.target.value })}
                >
                  <option value="">Select state…</option>
                  {states.map((s) => (
                    <option key={s.slug} value={s.slug}>{s.name}</option>
                  ))}
                </select>
              </label>

              <label>
                <span>Primary City</span>
                <input
                  className="bv-input"
                  required
                  placeholder="e.g. Jaipur"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </label>

              <label>
                <span>Service Specialty</span>
                <input
                  className="bv-input"
                  required
                  placeholder="e.g. Heritage & Food Walk Guide"
                  value={form.serviceType}
                  onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
                />
              </label>

              <label>
                <span>Daily Rate (INR)</span>
                <input
                  className="bv-input"
                  type="number"
                  min="0"
                  required
                  value={form.pricePerDay}
                  onChange={(e) => setForm({ ...form, pricePerDay: e.target.value })}
                />
              </label>

              <label>
                <span>Languages (comma separated)</span>
                <input
                  className="bv-input"
                  placeholder="English, Hindi, Rajasthani"
                  value={form.languages}
                  onChange={(e) => setForm({ ...form, languages: e.target.value })}
                />
              </label>

              <label>
                <span>External Portfolio URL (optional)</span>
                <input
                  className="bv-input"
                  type="url"
                  placeholder="https://…"
                  value={form.profileUrl}
                  onChange={(e) => setForm({ ...form, profileUrl: e.target.value })}
                />
              </label>
            </div>

            <label className="admin-form-full">
              <span>Guide Bio &amp; Experience</span>
              <textarea
                className="bv-input"
                rows={4}
                required
                maxLength={2000}
                placeholder="Share your certifications, years guiding, and specialty routes…"
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
              />
            </label>

            <div>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : guide ? 'Update Guide Profile' : 'Submit Application'}
              </Button>
            </div>
          </form>
        </ApiState>
      </Container>
    </div>
  );
}
