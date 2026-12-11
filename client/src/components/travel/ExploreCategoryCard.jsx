export default function ExploreCategoryCard({ category, active, onSelect }) {
  return (
    <button
      className={`category-card${active ? ' category-card--active' : ''}`}
      type="button"
      aria-pressed={active}
      onClick={onSelect}
    >
      <span className="category-card__index" aria-hidden="true">{category.index}</span>
      <span className="category-card__name">{category.name}</span>
      <span className="category-card__arrow" aria-hidden="true">↗</span>
    </button>
  );
}