import { useState } from 'react';
import { Link } from 'react-router-dom';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import { formatRupees } from '../../utils/formatters';

export default function ItineraryDayCard({
  dayPlan,
  editable = false,
  regenerating = false,
  onMovePlace,
  onReorderPlace,
  onRemovePlace,
  onReplacePlace,
  onAddActivity,
  onRegenerateDay,
}) {
  const places = dayPlan.places || [];
  const meals = dayPlan.meals || [];
  const [dragIndex, setDragIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);

  return (
    <article className="itinerary-day">
      <header className="itinerary-day__header">
        <div className="itinerary-day__number">{String(dayPlan.day).padStart(2, '0')}</div>
        <div>
          <p className="itinerary-day__eyebrow">
            Day {dayPlan.day}
            {dayPlan.theme ? ` · ${dayPlan.theme}` : ''}
            {dayPlan.estimatedDuration ? ` · ${dayPlan.estimatedDuration}` : ''}
          </p>
          <h3>{dayPlan.title || `Day ${dayPlan.day}`}</h3>
        </div>
        <div className="itinerary-day__header-right">
          {Number.isFinite(dayPlan.estimatedDayCost) && (
            <p className="itinerary-day__cost">{formatRupees(dayPlan.estimatedDayCost)} <span>estimated</span></p>
          )}
          {editable && onRegenerateDay && (
            <Button
              variant="secondary"
              type="button"
              disabled={regenerating}
              onClick={() => onRegenerateDay(dayPlan.day)}
            >
              {regenerating ? 'Regenerating…' : 'Regenerate Day'}
            </Button>
          )}
        </div>
      </header>

      {places.length > 0 ? (
        <ol className="itinerary-stops">
          {places.map((place, index) => (
            <li
              className={`itinerary-stop${editable ? ' itinerary-stop--draggable' : ''}${dragOverIndex === index ? ' itinerary-stop--drag-over' : ''}`}
              key={`${place.placeName || 'stop'}-${index}`}
              draggable={editable}
              onDragStart={() => setDragIndex(index)}
              onDragOver={(event) => {
                if (!editable) return;
                event.preventDefault();
                if (dragOverIndex !== index) setDragOverIndex(index);
              }}
              onDragLeave={() => {
                if (dragOverIndex === index) setDragOverIndex(null);
              }}
              onDrop={(event) => {
                if (!editable) return;
                event.preventDefault();
                if (dragIndex !== null && dragIndex !== index) {
                  onReorderPlace?.(dayPlan.day, dragIndex, index);
                }
                setDragIndex(null);
                setDragOverIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setDragOverIndex(null);
              }}
            >
              <span className="itinerary-stop__marker" aria-hidden="true" />
              <div className="itinerary-stop__content">
                <div className="itinerary-stop__heading">
                  <div className="itinerary-stop__title-wrap">
                    {editable && <span className="itinerary-stop__drag-handle" aria-hidden="true" title="Drag to reorder">⋮⋮</span>}
                    <h4>
                      {place.placeId ? (
                        <Link to={`/places/${place.placeId}`}>{place.placeName}</Link>
                      ) : (
                        place.placeName
                      )}
                    </h4>
                    {place.timeSlot && <Badge variant="neutral">{place.timeSlot}</Badge>}
                    {place.isVerifiedCatalog !== undefined && (
                      <Badge variant={place.isVerifiedCatalog ? 'brand' : 'neutral'}>
                        {place.isVerifiedCatalog ? 'Verified catalog' : 'AI estimate'}
                      </Badge>
                    )}
                  </div>
                  {place.time && <time>{place.time}</time>}
                </div>
                <div className="itinerary-stop__meta">
                  {place.type && <span>{place.type}</span>}
                  {place.duration && <span>{place.duration}</span>}
                  {Number.isFinite(place.entryFee) && (
                    <span>
                      Entry {formatRupees(place.entryFee)}
                      {place.isEstimatedFee ? ' (est.)' : ''}
                    </span>
                  )}
                </div>
                {place.tip && <p>{place.tip}</p>}
                {editable && (
                  <div className="itinerary-stop__edit-actions">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => onMovePlace?.(dayPlan.day, index, -1)}
                    >
                      ↑ Move up
                    </button>
                    <button
                      type="button"
                      disabled={index === places.length - 1}
                      onClick={() => onMovePlace?.(dayPlan.day, index, 1)}
                    >
                      ↓ Move down
                    </button>
                    <button
                      type="button"
                      onClick={() => onReplacePlace?.(dayPlan.day, index, place)}
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      className="itinerary-stop__remove"
                      onClick={() => onRemovePlace?.(dayPlan.day, index)}
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="planner-empty-result">No activities scheduled for this day yet.</p>
      )}

      {editable && onAddActivity && (
        <div className="itinerary-day__add-bar">
          <Button variant="secondary" type="button" onClick={() => onAddActivity(dayPlan.day)}>
            + Add activity to Day {dayPlan.day}
          </Button>
        </div>
      )}

      <div className="itinerary-day__extras">
        {dayPlan.hotelSuggestion && (
          <section className="itinerary-extra">
            <p className="itinerary-extra__label">
              Stay {dayPlan.hotelSuggestion.isVerifiedCatalog ? '· Verified catalog' : '· Estimate'}
            </p>
            <h4>
              {dayPlan.hotelSuggestion.hotelId ? (
                <Link to={`/hotels/${dayPlan.hotelSuggestion.hotelId}`}>{dayPlan.hotelSuggestion.name}</Link>
              ) : (
                dayPlan.hotelSuggestion.name
              )}
            </h4>
            <p>
              {[dayPlan.hotelSuggestion.area, dayPlan.hotelSuggestion.category].filter(Boolean).join(' · ')}
              {Number.isFinite(dayPlan.hotelSuggestion.pricePerNight) && ` · ${formatRupees(dayPlan.hotelSuggestion.pricePerNight)} / night`}
            </p>
          </section>
        )}
        {meals.length > 0 && (
          <section className="itinerary-extra">
            <p className="itinerary-extra__label">Food recommendations (est.)</p>
            <ul>
              {meals.map((meal, index) => (
                <li key={`${meal.type || 'meal'}-${index}`}>
                  <span>{meal.type && `${meal.type}: `}{meal.suggestion}</span>
                  {Number.isFinite(meal.estimatedCost) && <span>{formatRupees(meal.estimatedCost)}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
        {dayPlan.transport && (
          <section className="itinerary-extra">
            <p className="itinerary-extra__label">Getting around</p>
            <p>{dayPlan.transport.description}</p>
            <p>
              {dayPlan.transport.estimatedDuration ? `${dayPlan.transport.estimatedDuration} · ` : ''}
              {Number.isFinite(dayPlan.transport.estimatedCost) && `${formatRupees(dayPlan.transport.estimatedCost)} estimated`}
            </p>
          </section>
        )}
      </div>
      {dayPlan.notes && <p className="itinerary-day__notes">{dayPlan.notes}</p>}
    </article>
  );
}
