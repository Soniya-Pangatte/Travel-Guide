import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ApiState from '../common/ApiState';
import SectionHeading from '../common/SectionHeading';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  createReview,
  deleteReview,
  getReviews,
  moderateReview,
  reportReview,
  updateReview,
} from '../../services/api';
import { formatDate } from '../../utils/formatters';

export default function ReviewSection({ targetType = 'Place', targetId, targetName = 'this destination' }) {
  const { user } = useAuth();
  const { notify } = useToast();
  const location = useLocation();

  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState({ averageRating: 0, approvedCount: 0 });
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [editingId, setEditingId] = useState('');
  const [editValues, setEditValues] = useState({ rating: 5, title: '', comment: '' });
  const [savingEdit, setSavingEdit] = useState(false);
  const [reportingId, setReportingId] = useState('');
  const [reportReason, setReportReason] = useState('');

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!targetId) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    getReviews({ targetType, targetId, page: String(page), limit: '6' })
      .then((data) => {
        if (!active) return;
        setReviews(data.reviews || []);
        setSummary(data.summary || { averageRating: 0, approvedCount: 0 });
        setPages(data.pages || 1);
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
  }, [targetType, targetId, page, reloadKey]);

  const userReview = user ? reviews.find((r) => r.userId?._id === user._id || r.userId?._id === user.id) : null;

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    if (comment.trim().length < 5) {
      setFormError('Please write at least 5 characters for your review.');
      return;
    }
    setSubmitting(true);
    try {
      await createReview({
        targetType,
        targetId,
        rating: Number(rating),
        title: title.trim() || undefined,
        comment: comment.trim(),
      });
      setTitle('');
      setComment('');
      setRating(5);
      setPage(1);
      setReloadKey((k) => k + 1);
      notify('Review published!', 'success');
    } catch (err) {
      setFormError(err?.message || 'Unable to submit review.');
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(review) {
    setEditingId(review._id);
    setEditValues({
      rating: review.rating || 5,
      title: review.title || '',
      comment: review.comment || '',
    });
  }

  async function submitEdit(event) {
    event.preventDefault();
    if (!editingId) return;
    setSavingEdit(true);
    try {
      await updateReview(editingId, {
        rating: Number(editValues.rating),
        title: editValues.title.trim(),
        comment: editValues.comment.trim(),
      });
      setEditingId('');
      setReloadKey((k) => k + 1);
      notify('Review updated.', 'success');
    } catch (err) {
      notify(err?.message || 'Unable to update review.', 'error');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(reviewId) {
    try {
      await deleteReview(reviewId);
      setReloadKey((k) => k + 1);
      notify('Review deleted.', 'info');
    } catch (err) {
      notify(err?.message || 'Unable to delete review.', 'error');
    }
  }

  async function handleModerate(reviewId, nextStatus) {
    try {
      await moderateReview(reviewId, { status: nextStatus });
      setReloadKey((k) => k + 1);
      notify(`Review marked ${nextStatus}.`, 'info');
    } catch (err) {
      notify(err?.message || 'Unable to moderate review.', 'error');
    }
  }

  async function submitReport(event, reviewId) {
    event.preventDefault();
    if (reportReason.trim().length < 4) {
      notify('Please enter a brief reason (at least 4 characters).', 'error');
      return;
    }
    try {
      await reportReview(reviewId, reportReason.trim());
      setReportingId('');
      setReportReason('');
      setReloadKey((k) => k + 1);
      notify('Review reported for moderator inspection.', 'info');
    } catch (err) {
      notify(err?.message || 'Unable to report review.', 'error');
    }
  }

  return (
    <section className="place-related-section reviews-section" aria-labelledby="reviews-section-title">
      <div className="nearby-section-header">
        <SectionHeading
          id="reviews-section-title"
          eyebrow="Traveler community"
          title={`Reviews for ${targetName}`}
          description={
            summary.approvedCount > 0
              ? `Average ★ ${summary.averageRating} across ${summary.approvedCount} traveler ${summary.approvedCount === 1 ? 'review' : 'reviews'}.`
              : 'Share your first-hand experience to help fellow travelers.'
          }
        />
      </div>

      {!user ? (
        <div className="review-auth-prompt">
          <p>Want to leave a rating or review for {targetName}?</p>
          <Link className="bv-button bv-button--secondary" to="/login" state={{ from: location }}>
            Sign in to write a review
          </Link>
        </div>
      ) : !userReview && (
        <form className="review-form" onSubmit={handleSubmit}>
          <div className="review-form__top">
            <label>
              <span>Your rating</span>
              <select
                className="bv-input"
                value={rating}
                onChange={(event) => setRating(Number(event.target.value))}
              >
                <option value={5}>★★★★★ (5 / 5)</option>
                <option value={4}>★★★★☆ (4 / 5)</option>
                <option value={3}>★★★☆☆ (3 / 5)</option>
                <option value={2}>★★☆☆☆ (2 / 5)</option>
                <option value={1}>★☆☆☆☆ (1 / 5)</option>
              </select>
            </label>
            <label className="review-form__title-input">
              <span>Headline (optional)</span>
              <input
                className="bv-input"
                maxLength={140}
                placeholder="Summarize your visit"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
          </div>
          <label>
            <span>Review</span>
            <textarea
              className="bv-input"
              rows={3}
              required
              minLength={5}
              maxLength={2000}
              placeholder="What stood out? Best time of day, tips, costs..."
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
          </label>
          {formError && <p className="auth-form__error" role="alert">{formError}</p>}
          <div>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Publishing…' : 'Publish Review'}
            </Button>
          </div>
        </form>
      )}

      <ApiState
        loading={loading}
        error={error}
        empty={!reviews.length}
        loadingMessage="Loading traveler reviews…"
        emptyMessage="No traveler reviews yet. Be the first to share one!"
        onRetry={() => setReloadKey((k) => k + 1)}
      >
        <div className="reviews-list">
          {reviews.map((review) => {
            const isOwner = user && (review.userId?._id === user._id || review.userId?._id === user.id);
            const isAdmin = user?.role === 'admin';
            const isEditing = editingId === review._id;

            return (
              <article className="review-card" key={review._id}>
                <header className="review-card__header">
                  <div>
                    <strong>{review.userId?.name || 'Traveler'}</strong>
                    <span>{formatDate(review.createdAt)}</span>
                  </div>
                  <div className="review-card__badges">
                    <Badge variant="brand">★ {review.rating} / 5</Badge>
                    {review.status !== 'approved' && <Badge variant="accent">{review.status}</Badge>}
                  </div>
                </header>

                {isEditing ? (
                  <form className="review-edit-form" onSubmit={submitEdit}>
                    <select
                      className="bv-input"
                      value={editValues.rating}
                      onChange={(e) => setEditValues({ ...editValues, rating: Number(e.target.value) })}
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>{n} Stars</option>
                      ))}
                    </select>
                    <input
                      className="bv-input"
                      maxLength={140}
                      placeholder="Headline"
                      value={editValues.title}
                      onChange={(e) => setEditValues({ ...editValues, title: e.target.value })}
                    />
                    <textarea
                      className="bv-input"
                      rows={3}
                      required
                      minLength={5}
                      maxLength={2000}
                      value={editValues.comment}
                      onChange={(e) => setEditValues({ ...editValues, comment: e.target.value })}
                    />
                    <div className="review-card__actions">
                      <Button type="submit" disabled={savingEdit}>{savingEdit ? 'Saving…' : 'Save'}</Button>
                      <Button variant="secondary" type="button" onClick={() => setEditingId('')}>Cancel</Button>
                    </div>
                  </form>
                ) : (
                  <>
                    {review.title && <h4>{review.title}</h4>}
                    <p>{review.comment}</p>
                    {(isOwner || isAdmin || user) && (
                      <div className="review-card__actions">
                        {isOwner && <Button variant="secondary" type="button" onClick={() => startEdit(review)}>Edit</Button>}
                        {(isOwner || isAdmin) && (
                          <Button variant="danger" type="button" onClick={() => handleDelete(review._id)}>Delete</Button>
                        )}
                        {isAdmin && review.status !== 'approved' && (
                          <Button variant="secondary" type="button" onClick={() => handleModerate(review._id, 'approved')}>
                            Approve
                          </Button>
                        )}
                        {isAdmin && review.status !== 'rejected' && (
                          <Button variant="secondary" type="button" onClick={() => handleModerate(review._id, 'rejected')}>
                            Reject
                          </Button>
                        )}
                        {user && !isOwner && (
                          <Button
                            variant="secondary"
                            type="button"
                            onClick={() => {
                              setReportingId(reportingId === review._id ? '' : review._id);
                              setReportReason('');
                            }}
                          >
                            {reportingId === review._id ? 'Cancel Report' : 'Report'}
                          </Button>
                        )}
                      </div>
                    )}
                    {reportingId === review._id && (
                      <form className="review-report-inline" onSubmit={(e) => submitReport(e, review._id)}>
                        <input
                          className="bv-input"
                          required
                          minLength={4}
                          maxLength={300}
                          placeholder="Reason for reporting (e.g. spam, misleading, offensive)"
                          value={reportReason}
                          onChange={(e) => setReportReason(e.target.value)}
                        />
                        <Button type="submit">Submit Report</Button>
                      </form>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>

        {pages > 1 && (
          <nav className="hotel-pagination" aria-label="Review pages">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
            <span>Page {page} of {pages}</span>
            <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </nav>
        )}
      </ApiState>
    </section>
  );
}
