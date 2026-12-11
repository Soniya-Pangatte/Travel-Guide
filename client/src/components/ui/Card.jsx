export default function Card({
  as: Element = 'article',
  interactive = false,
  padded = false,
  className = '',
  children,
  ...props
}) {
  const classes = [
    'bv-card',
    interactive ? 'bv-card--interactive' : '',
    padded ? 'bv-card--padded' : '',
    className,
  ].filter(Boolean).join(' ');

  return (
    <Element className={classes} {...props}>
      {children}
    </Element>
  );
}
