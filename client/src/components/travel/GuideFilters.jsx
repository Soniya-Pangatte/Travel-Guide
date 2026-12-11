import Button from '../ui/Button';

export default function GuideFilters({
  filters,
  states,
  serviceTypes,
  languages,
  onChange,
  onSubmit,
  onClear,
}) {
  return (
    <form className="guide-filters" onSubmit={onSubmit}>
      <label className="guide-filter guide-filter--search">
        <span>Search guides</span>
        <input
          type="search"
          value={filters.search}
          onChange={(event) => onChange({ ...filters, search: event.target.value })}
          placeholder="Name, city, or about"
        />
      </label>
      <label className="guide-filter">
        <span>State</span>
        <select value={filters.state} onChange={(event) => onChange({ ...filters, state: event.target.value })}>
          <option value="">All states</option>
          {states.map((state) => <option key={state.slug} value={state.slug}>{state.name}</option>)}
        </select>
      </label>
      <label className="guide-filter">
        <span>Service</span>
        <select value={filters.serviceType} onChange={(event) => onChange({ ...filters, serviceType: event.target.value })}>
          <option value="">All services</option>
          {serviceTypes.map((serviceType) => <option key={serviceType} value={serviceType}>{serviceType}</option>)}
        </select>
      </label>
      <label className="guide-filter">
        <span>Language</span>
        <select value={filters.language} onChange={(event) => onChange({ ...filters, language: event.target.value })}>
          <option value="">All languages</option>
          {languages.map((language) => <option key={language} value={language}>{language}</option>)}
        </select>
      </label>
      <label className="guide-filter">
        <span>Minimum per day</span>
        <input
          type="number"
          min="0"
          value={filters.minPrice}
          onChange={(event) => onChange({ ...filters, minPrice: event.target.value })}
          placeholder="Any"
        />
      </label>
      <label className="guide-filter">
        <span>Maximum per day</span>
        <input
          type="number"
          min="0"
          value={filters.maxPrice}
          onChange={(event) => onChange({ ...filters, maxPrice: event.target.value })}
          placeholder="Any"
        />
      </label>
      <label className="guide-filter">
        <span>Sort by</span>
        <select
          value={filters.sort || 'recommended'}
          onChange={(event) => onChange({ ...filters, sort: event.target.value }, true)}
        >
          <option value="recommended">Recommended</option>
          <option value="price_asc">Rate: Low to High</option>
          <option value="price_desc">Rate: High to Low</option>
          <option value="rating">Highest rated</option>
        </select>
      </label>
      <div className="guide-filter-actions">
        <Button type="submit">Search guides</Button>
        <button className="clear-filter" type="button" onClick={onClear}>Clear filters</button>
      </div>
    </form>
  );
}