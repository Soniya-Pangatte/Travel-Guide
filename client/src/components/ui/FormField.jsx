import { useId } from 'react';

export default function FormField({
  as = 'input',
  id,
  label,
  hint,
  error,
  children,
  className = '',
  ...props
}) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  const Control = as;
  const control = as === 'input' ? (
    <input
      id={fieldId}
      className="bv-input"
      aria-describedby={describedBy}
      aria-invalid={error ? 'true' : undefined}
      {...props}
    />
  ) : (
    <Control
      id={fieldId}
      className="bv-input"
      aria-describedby={describedBy}
      aria-invalid={error ? 'true' : undefined}
      {...props}
    >
      {children}
    </Control>
  );

  return (
    <div className={`bv-field${className ? ` ${className}` : ''}`}>
      {label && <label className="bv-field__label" htmlFor={fieldId}>{label}</label>}
      {control}
      {hint && <p className="bv-field__hint" id={hintId}>{hint}</p>}
      {error && <p className="bv-field__error" id={errorId}>{error}</p>}
    </div>
  );
}