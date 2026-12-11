import { useEffect } from 'react';

export default function Modal({ open, title, eyebrow, onClose, actions, children }) {
  useEffect(() => {
    if (!open) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose?.();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="bv-modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className="bv-modal" role="dialog" aria-modal="true" aria-labelledby="bv-modal-title">
        <div className="bv-modal__header">
          <div>
            {eyebrow && <p className="bv-section-heading__eyebrow">{eyebrow}</p>}
            <h2 id="bv-modal-title">{title}</h2>
          </div>
          <button
            className="bv-modal__close"
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="bv-modal__body">{children}</div>
        {actions && <div className="bv-modal__actions">{actions}</div>}
      </div>
    </div>
  );
}
