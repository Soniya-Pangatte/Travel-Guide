export default function Container({ as: Element = 'div', size = 'wide', className = '', children, ...props }) {
  const sizeClass = size === 'narrow' ? ' bv-container--narrow' : '';

  return (
    <Element className={`bv-container${sizeClass}${className ? ` ${className}` : ''}`} {...props}>
      {children}
    </Element>
  );
}