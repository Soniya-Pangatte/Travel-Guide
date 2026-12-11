export default function Button({ variant = 'primary', className = '', children, ...props }) {
  const variantClass = `bv-button--${variant}`;

  return (
    <button
      className={`bv-button ${variantClass}${className ? ` ${className}` : ''}`}
      {...props}
    >
      {children}
    </button>
  );
}