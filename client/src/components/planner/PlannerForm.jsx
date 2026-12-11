import Button from '../ui/Button';
import { formatRupees } from '../../utils/formatters';

export const travelInterests = [
  'Heritage',
  'Nature',
  'Food',
  'Adventure',
  'Beaches',
  'Spiritual',
  'Shopping',
];

function computeDaysFromDates(startDate, endDate) {
  if (!startDate || !endDate) return null;
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return null;
  return Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
}

export default function PlannerForm({
  values,
  onChange,
  onSubmit,
  loading,
  budgetPreview,
  estimatingBudget,
  onEstimateBudget,
}) {
  function toggleInterest(interest) {
    const preferences = values.preferences.includes(interest)
      ? values.preferences.filter((item) => item !== interest)
      : [...values.preferences, interest];
    onChange({ ...values, preferences });
  }

  function handleDateChange(field, nextValue) {
    const updated = { ...values, [field]: nextValue };
    const calculatedDays = computeDaysFromDates(updated.startDate, updated.endDate);
    if (calculatedDays && calculatedDays >= 1 && calculatedDays <= 30) {
      updated.days = String(calculatedDays);
    }
    onChange(updated);
  }

  return (
    <form className="planner-form" onSubmit={onSubmit}>
      <div className="planner-form__fields">
        <label className="planner-field">
          <span>Starting from</span>
          <input
            type="text"
            name="origin"
            autoComplete="off"
            maxLength={100}
            placeholder="e.g. Mumbai, Delhi, Bengaluru"
            value={values.origin}
            onChange={(event) => onChange({ ...values, origin: event.target.value })}
          />
        </label>
        <label className="planner-field">
          <span>Destination</span>
          <input
            type="text"
            name="destination"
            autoComplete="off"
            required
            maxLength={100}
            placeholder="e.g. Rajasthan, Kerala, Goa"
            value={values.destination}
            onChange={(event) => onChange({ ...values, destination: event.target.value })}
          />
        </label>
        <label className="planner-field">
          <span>Start date</span>
          <input
            type="date"
            name="startDate"
            value={values.startDate}
            onChange={(event) => handleDateChange('startDate', event.target.value)}
          />
        </label>
        <label className="planner-field">
          <span>End date</span>
          <input
            type="date"
            name="endDate"
            min={values.startDate || undefined}
            value={values.endDate}
            onChange={(event) => handleDateChange('endDate', event.target.value)}
          />
        </label>
        <label className="planner-field">
          <span>Number of days</span>
          <input
            type="number"
            name="days"
            min="1"
            max="30"
            step="1"
            required
            value={values.days}
            onChange={(event) => onChange({ ...values, days: event.target.value })}
          />
        </label>
        <label className="planner-field">
          <span>Travellers</span>
          <input
            type="number"
            name="people"
            min="1"
            max="20"
            step="1"
            required
            value={values.people}
            onChange={(event) => onChange({ ...values, people: event.target.value })}
          />
        </label>
        <label className="planner-field">
          <span>Total budget (INR)</span>
          <input
            type="number"
            name="budget"
            min="1000"
            step="500"
            required
            placeholder="e.g. 50000"
            value={values.budget}
            onChange={(event) => onChange({ ...values, budget: event.target.value })}
          />
        </label>
        <label className="planner-field">
          <span>Travel type</span>
          <select
            name="tripType"
            value={values.tripType}
            onChange={(event) => onChange({ ...values, tripType: event.target.value })}
          >
            <option value="solo">Solo</option>
            <option value="couple">Couple</option>
            <option value="family">Family</option>
            <option value="friends">Friends</option>
            <option value="balanced">Balanced</option>
            <option value="cultural">Cultural</option>
            <option value="adventure">Adventure</option>
            <option value="food">Food-focused</option>
          </select>
        </label>
        <label className="planner-field">
          <span>Transport preference</span>
          <select
            name="travelMode"
            value={values.travelMode}
            onChange={(event) => onChange({ ...values, travelMode: event.target.value })}
          >
            <option value="flexible">Flexible</option>
            <option value="train">Train</option>
            <option value="road">Road / Cab</option>
            <option value="flight">Flight</option>
          </select>
        </label>
        <label className="planner-field">
          <span>Accommodation style</span>
          <select
            name="accommodationPreference"
            value={values.accommodationPreference}
            onChange={(event) => onChange({
              ...values,
              accommodationPreference: event.target.value,
              budgetCategory: ['budget', 'hostel'].includes(event.target.value)
                ? 'budget'
                : ['luxury', 'resort'].includes(event.target.value)
                  ? 'luxury'
                  : 'mid',
            })}
          >
            <option value="budget">Budget Stay</option>
            <option value="hostel">Hostel</option>
            <option value="mid-range">Mid-range Hotel</option>
            <option value="resort">Resort</option>
            <option value="luxury">Luxury / Heritage Palace</option>
          </select>
        </label>
      </div>

      <fieldset className="planner-interests">
        <legend>What are you interested in?</legend>
        <p>Choose any experiences to prioritize.</p>
        <div className="planner-interests__options">
          {travelInterests.map((interest) => (
            <label className={values.preferences.includes(interest) ? 'planner-interest planner-interest--selected' : 'planner-interest'} key={interest}>
              <input
                type="checkbox"
                checked={values.preferences.includes(interest)}
                onChange={() => toggleInterest(interest)}
              />
              <span>{interest}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {budgetPreview && (
        <div className="planner-budget-preview" role="status">
          <div>
            <strong>Estimated Baseline: {formatRupees(budgetPreview.total)}</strong>
            <span>
              {formatRupees(budgetPreview.perPerson)} / person · {formatRupees(budgetPreview.perDay)} / day (excluding intercity)
            </span>
          </div>
          <small>{budgetPreview.disclaimer}</small>
        </div>
      )}

      <div className="planner-form__submit">
        <Button type="submit" disabled={loading}>
          {loading ? 'Building your itinerary…' : 'Generate My Itinerary'}
        </Button>
        {onEstimateBudget && (
          <Button
            variant="secondary"
            type="button"
            disabled={estimatingBudget || loading}
            onClick={onEstimateBudget}
          >
            {estimatingBudget ? 'Estimating…' : 'Quick Budget Check'}
          </Button>
        )}
        <span>Grounded in verified Indian destinations &amp; stays.</span>
      </div>
    </form>
  );
}
