import { Link } from 'react-router-dom';
import Badge from '../ui/Badge';
import { formatRupees } from '../../utils/formatters';

const CATEGORY_META = [
  { key: 'accommodation', altKey: 'hotels', label: 'Accommodation', color: '#134e43' },
  { key: 'transportation', altKey: 'transport', label: 'Transportation', color: '#2b7a69' },
  { key: 'food', label: 'Food', color: '#b3663e' },
  { key: 'activities', label: 'Activities', color: '#4d7c6f' },
  { key: 'miscellaneous', altKey: 'misc', label: 'Miscellaneous', color: '#8f9b95' },
];

const STATUS_LABELS = {
  within_budget: { label: 'Within budget', variant: 'brand' },
  tight: { label: 'Close to budget', variant: 'accent' },
  over_budget: { label: 'Over budget', variant: 'accent' },
};

export default function BudgetChart({ costBreakdown = {}, budgetAnalysis = null }) {
  const rows = CATEGORY_META.map((cat) => {
    const raw = costBreakdown[cat.key] ?? (cat.altKey ? costBreakdown[cat.altKey] : undefined);
    return { ...cat, amount: Number.isFinite(Number(raw)) ? Number(raw) : 0 };
  }).filter((row) => row.amount > 0);

  const computedTotal = Number(costBreakdown.total)
    || rows.reduce((sum, r) => sum + r.amount, 0);

  if (!rows.length && !budgetAnalysis) return null;

  const statusMeta = budgetAnalysis?.status ? STATUS_LABELS[budgetAnalysis.status] : null;
  const availableBudget = Number(budgetAnalysis?.availableBudget) || 0;

  return (
    <section className="budget-chart-panel" aria-labelledby="budget-chart-title">
      <div className="budget-chart-panel__header">
        <div>
          <p className="bv-section-heading__eyebrow">Smart budget breakdown</p>
          <h3 id="budget-chart-title">Category-wise estimated spend</h3>
        </div>
        {statusMeta && <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>}
      </div>

      <div className="budget-chart-summary">
        <div>
          <span>Estimated total</span>
          <strong>{formatRupees(computedTotal)}</strong>
        </div>
        {availableBudget > 0 && (
          <div>
            <span>Available budget</span>
            <strong>{formatRupees(availableBudget)}</strong>
          </div>
        )}
        {availableBudget > 0 && Number.isFinite(budgetAnalysis?.difference) && (
          <div>
            <span>{budgetAnalysis.difference >= 0 ? 'Remaining' : 'Over by'}</span>
            <strong className={budgetAnalysis.difference < 0 ? 'budget-text--over' : ''}>
              {formatRupees(Math.abs(budgetAnalysis.difference))}
            </strong>
          </div>
        )}
      </div>

      <div className="budget-bars" role="list" aria-label="Spending by category">
        {rows.map((row) => {
          const pct = computedTotal > 0 ? Math.max(4, Math.round((row.amount / computedTotal) * 100)) : 0;
          return (
            <div className="budget-bar-row" key={row.key} role="listitem">
              <div className="budget-bar-row__labels">
                <span>{row.label}</span>
                <span>{formatRupees(row.amount)} ({pct}%)</span>
              </div>
              <div className="budget-bar-track">
                <div
                  className="budget-bar-fill"
                  style={{ width: `${pct}%`, backgroundColor: row.color }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {budgetAnalysis?.expensiveItems?.length > 0 && (
        <div className="budget-insights">
          <h4>Higher-cost items to watch</h4>
          <ul>
            {budgetAnalysis.expensiveItems.map((item, idx) => (
              <li key={`${item.name}-${idx}`}>
                <span>Day {item.day} · {item.name}</span>
                <strong>{formatRupees(item.estimatedCost)}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      {budgetAnalysis?.cheaperAlternatives?.length > 0 && (
        <div className="budget-insights">
          <h4>Ways to optimize budget</h4>
          <ul>
            {budgetAnalysis.cheaperAlternatives.map((alt, idx) => (
              <li key={`${alt.category}-${idx}`}>
                <span>
                  {alt.suggestion}{' '}
                  {alt.hotelId && <Link to={`/hotels/${alt.hotelId}`}>View stay →</Link>}
                </span>
                <Badge variant={alt.isVerifiedCatalog ? 'brand' : 'neutral'}>
                  {alt.isVerifiedCatalog ? 'Catalog match' : 'Tip'}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="budget-disclaimer">
        {budgetAnalysis?.disclaimer || 'Estimated costs are for planning only and do not represent live market prices.'}
      </p>
    </section>
  );
}
