import Button from '../ui/Button';

export default function HotelFilters({
  filters,
  states,
  categories,
  amenities,
  onChange,
  onSubmit,
  onClear,
}) {
  function toggleAmenity(amenity) {
    const selected = filters.amenities.includes(amenity)
      ? filters.amenities.filter((item) => item !== amenity)
      : [...filters.amenities, amenity];
    onChange({ ...filters, amenities: selected });
  }

  return (
    <form className="hotel-filters" onSubmit={onSubmit}>
      <label className="hotel-filter hotel-filter--destination">
        <span>Destination</span>
        <input
          type="search"
          name="city"
          value={filters.city}
          onChange={(event) => onChange({ ...filters, city: event.target.value })}
          placeholder="Search by city, state, or hotel"
        />
      </label>
      <label className="hotel-filter">
        <span>State</span>
        <select name="state" value={filters.state} onChange={(event) => onChange({ ...filters, state: event.target.value })}>
          <option value="">All states</option>
          {states.map((state) => <option key={state.slug} value={state.slug}>{state.name}</option>)}
        </select>
      </label>
      <label className="hotel-filter">
        <span>Stay type</span>
        <select name="category" value={filters.category} onChange={(event) => onChange({ ...filters, category: event.target.value })}>
          <option value="">All categories</option>
          {categories.map((category) => <option key={category} value={category}>{category}</option>)}
        </select>
      </label>
      <label className="hotel-filter">
        <span>Min price / night</span>
        <input
          type="number"
          name="minPrice"
          min="0"
          value={filters.minPrice}
          onChange={(event) => onChange({ ...filters, minPrice: event.target.value })}
          placeholder="Any"
        />
      </label>
      <label className="hotel-filter">
        <span>Max price / night</span>
        <input
          type="number"
          name="maxPrice"
          min="0"
          value={filters.maxPrice}
          onChange={(event) => onChange({ ...filters, maxPrice: event.target.value })}
          placeholder="Any"
        />
      </label>
      <label className="hotel-filter">
        <span>Sort by</span>
        <select
          name="sort"
          value={filters.sort || 'featured'}
          onChange={(event) => onChange({ ...filters, sort: event.target.value }, true)}
        >
          <option value="featured">Featured stays</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="rating">Highest rated</option>
        </select>
      </label>
      {amenities.length > 0 && (
        <fieldset className="hotel-filter-amenities">
          <legend>Amenities</legend>
          <div>
            {amenities.map((amenity) => (
              <label key={amenity}>
                <input
                  type="checkbox"
                  checked={filters.amenities.includes(amenity)}
                  onChange={() => toggleAmenity(amenity)}
                />
                <span>{amenity}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="hotel-filter-actions">
        <Button type="submit">Search hotels</Button>
        <button className="clear-filter" type="button" onClick={onClear}>Clear filters</button>
      </div>
    </form>
  );
}