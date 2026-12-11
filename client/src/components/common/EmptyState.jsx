export default function EmptyState({ message = 'No results found.', className = '' }) {
  return (
    <div className={`api-state api-state--empty${className ? ` ${className}` : ''}`} role="status">
      <p>{message}</p>
    </div>
  );
}
