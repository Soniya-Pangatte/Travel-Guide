import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import RetryButton from '../common/RetryButton';
import { useAuth } from '../../context/AuthContext';
import { useSavedItems } from '../../context/SavedItemsContext';
import { useToast } from '../../context/ToastContext';

export default function SaveButton({ type, item, label }) {
  const id = item?._id;
  const { user, loading: authLoading } = useAuth();
  const { loading, isSaved, isPending, toggleSaved } = useSavedItems();
  const { notify } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const saved = isSaved(type, id);
  const pending = isPending(type, id);

  async function handleClick() {
    setError('');
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    if (!id || !item) return;
    try {
      await toggleSaved(type, id, item);
      notify(saved ? `Removed from saved ${label || type}.` : `Saved ${label || type} to your collection.`, 'success');
    } catch {
      setError("We couldn't update this saved item.");
      notify("We couldn't update this saved item.", 'error');
    }
  }

  return (
    <span className="save-control">
      <button
        className={`save-button${saved ? ' save-button--saved' : ''}`}
        type="button"
        aria-label={`${saved ? 'Remove from' : 'Save to'} saved ${label || type}`}
        aria-pressed={saved}
        disabled={authLoading || loading || pending || !id}
        onClick={handleClick}
      >
        <span aria-hidden="true">{saved ? '♥' : '♡'}</span>
        <span>{authLoading || loading ? 'Loading…' : pending ? 'Updating…' : saved ? 'Saved' : 'Save'}</span>
      </button>
      {error && (
        <span className="save-control__error" role="alert">
          {error} <RetryButton className="save-control__retry" onRetry={handleClick}>Retry</RetryButton>
        </span>
      )}
    </span>
  );
}
