import RetryButton from './RetryButton';

export default function ErrorState({
  message = "We couldn't load this information. Please try again.",
  onRetry,
  className = '',
}) {
  return (
    <div className={`api-state api-state--error${className ? ` ${className}` : ''}`} role="alert">
      <p>{message}</p>
      <RetryButton onRetry={onRetry} />
    </div>
  );
}
