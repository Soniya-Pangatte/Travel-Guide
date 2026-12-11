export function formatRupees(value) {
  if (!Number.isFinite(Number(value))) return '';
  return `₹${Number(value).toLocaleString('en-IN')}`;
}

export function formatDate(value, dateStyle = 'medium') {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : new Intl.DateTimeFormat('en-IN', { dateStyle }).format(date);
}

export function titleFromSlug(slug = '') {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}
