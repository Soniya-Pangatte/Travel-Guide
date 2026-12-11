import Button from '../ui/Button';

export default function RetryButton({ onRetry, children = 'Try again', className = '' }) {
  if (!onRetry) return null;

  return (
    <Button
      className={className}
      variant="secondary"
      type="button"
      onClick={onRetry}
    >
      {children}
    </Button>
  );
}