export default function SectionHeading({
  eyebrow,
  title,
  description,
  id,
  level = 2,
  align = 'left',
}) {
  const Heading = level === 1 ? 'h1' : 'h2';
  const alignmentClass = align === 'center' ? ' bv-section-heading--center' : '';

  return (
    <header className={`bv-section-heading${alignmentClass}`}>
      {eyebrow && <p className="bv-section-heading__eyebrow">{eyebrow}</p>}
      <Heading id={id}>{title}</Heading>
      {description && <p className="bv-section-heading__description">{description}</p>}
    </header>
  );
}