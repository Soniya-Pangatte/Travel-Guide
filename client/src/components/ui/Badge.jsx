export default function Badge({ variant = 'neutral', className = '', children }) {
  const variantClass = variant === 'neutral' ? '' : ` bv-badge--${variant}`;
  return (
    <span className={`bv-badge${variantClass}${className ? ` ${className}` : ''}`}>
      {children}
    </span>
  );
}
