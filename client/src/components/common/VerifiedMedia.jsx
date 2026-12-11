import { useEffect, useState } from 'react';
import { formatDataStatusLabel } from '../../utils/destinationImages';

export default function VerifiedMedia({
  src,
  alt = '',
  className = '',
  entityLabel = 'location',
  fallbackMessage,
  attribution = null,
  dataStatus = null,
  fetchPriority,
  loading = 'lazy',
  decorative = false,
  showAttribution = false,
  showStatus = false,
}) {
  const [status, setStatus] = useState(src ? 'loading' : 'empty');

  useEffect(() => {
    setStatus(src ? 'loading' : 'empty');
  }, [src]);

  const showPlaceholder = !src || status === 'error' || status === 'empty';
  const placeholderText = status === 'error'
    ? 'Photograph failed to load from external provider.'
    : (fallbackMessage || `No verified ${entityLabel} photograph available yet.`);

  return (
    <div className={`verified-media${showPlaceholder ? ' verified-media--empty' : ''}${className ? ` ${className}` : ''}`}>
      {!showPlaceholder && status === 'loading' && (
        <div className="verified-media__skeleton" aria-hidden="true" />
      )}
      {!showPlaceholder ? (
        <img
          src={src}
          alt={decorative ? '' : alt}
          loading={loading}
          {...(fetchPriority ? { fetchpriority: fetchPriority } : {})}
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
        />
      ) : (
        <div className="verified-media__placeholder" role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : placeholderText}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="8.5" cy="9.5" r="1.5" />
            <path d="M21 15l-5-5L5 20" />
          </svg>
          <span>{placeholderText}</span>
        </div>
      )}

      {(showStatus && dataStatus) && (
        <span className={`verified-media__status verified-media__status--${dataStatus}`}>
          {formatDataStatusLabel(dataStatus)}
        </span>
      )}

      {showAttribution && !showPlaceholder && attribution?.displayName && (
        <div className="verified-media__attribution">
          {attribution.url ? (
            <a href={attribution.url} target="_blank" rel="noopener noreferrer">
              {attribution.displayName}
            </a>
          ) : (
            <span>{attribution.displayName}</span>
          )}
        </div>
      )}
    </div>
  );
}
