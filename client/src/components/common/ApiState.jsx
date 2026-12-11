import EmptyState from './EmptyState';
import ErrorState from './ErrorState';
import LoadingState from './LoadingState';

export default function ApiState({
  loading,
  error,
  empty,
  loadingMessage = 'Loading…',
  emptyMessage = 'No results found.',
  errorMessage = "We couldn't load this information. Please try again.",
  onRetry,
  children,
}) {
  if (loading) {
    return <LoadingState message={loadingMessage} />;
  }

  if (error) {
    return <ErrorState message={errorMessage} onRetry={onRetry} />;
  }

  if (empty) {
    return <EmptyState message={emptyMessage} />;
  }

  return children;
}