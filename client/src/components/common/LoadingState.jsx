export default function LoadingState({ message = 'Loading…', className = '' }) {
  return (
    <div className={`api-state api-state--loading${className ? ` ${className}` : ''}`} role="status" aria-live="polite">
      <span className="api-state__spinner" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
