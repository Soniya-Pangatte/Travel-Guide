function toNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

const PRICE_DISCLAIMER = 'Estimated costs are for planning only and do not represent live market prices.';

function normalizeCostBreakdown(rawBreakdown = {}, dayPlans = [], people = 1) {
  let accommodationFromDays = 0;
  let foodFromDays = 0;
  let transportFromDays = 0;
  let activitiesFromDays = 0;

  const rooms = Math.max(1, Math.ceil((Number(people) || 1) / 2));

  for (const day of dayPlans || []) {
    if (day?.hotelSuggestion && Number.isFinite(Number(day.hotelSuggestion.pricePerNight))) {
      accommodationFromDays += Number(day.hotelSuggestion.pricePerNight) * rooms;
    }
    if (day?.transport && Number.isFinite(Number(day.transport.estimatedCost))) {
      transportFromDays += Number(day.transport.estimatedCost);
    }
    for (const meal of day?.meals || []) {
      if (Number.isFinite(Number(meal?.estimatedCost))) {
        foodFromDays += Number(meal.estimatedCost) * (Number(people) || 1);
      }
    }
    for (const place of day?.places || []) {
      if (Number.isFinite(Number(place?.entryFee))) {
        activitiesFromDays += Number(place.entryFee) * (Number(people) || 1);
      }
    }
  }

  const hasDayCosts = accommodationFromDays + foodFromDays + transportFromDays + activitiesFromDays > 0;

  const accommodation = Math.round(
    hasDayCosts && accommodationFromDays > 0
      ? accommodationFromDays
      : toNumber(rawBreakdown.accommodation ?? rawBreakdown.hotels),
  );
  const transportation = Math.round(
    hasDayCosts && transportFromDays > 0
      ? transportFromDays
      : toNumber(rawBreakdown.transportation ?? rawBreakdown.transport ?? rawBreakdown.intercityTravel)
        + toNumber(rawBreakdown.localTransport),
  );
  const food = Math.round(
    hasDayCosts && foodFromDays > 0
      ? foodFromDays
      : toNumber(rawBreakdown.food),
  );
  const activities = Math.round(
    hasDayCosts && activitiesFromDays > 0
      ? activitiesFromDays
      : toNumber(rawBreakdown.activities),
  );
  const miscellaneous = Math.round(
    rawBreakdown.miscellaneous !== undefined || rawBreakdown.misc !== undefined
      ? toNumber(rawBreakdown.miscellaneous ?? rawBreakdown.misc)
      : Math.round((accommodation + transportation + food + activities) * 0.08),
  );

  const total = accommodation + transportation + food + activities + miscellaneous;

  return {
    accommodation,
    transportation,
    food,
    activities,
    miscellaneous,
    total,
  };
}

function analyzeBudget({ dayPlans = [], costBreakdown = {}, availableBudget = 0, people = 1, groundedHotels = [], groundedPlaces = [] }) {
  const normalized = normalizeCostBreakdown(costBreakdown, dayPlans, people);
  const budget = toNumber(availableBudget, 0);
  const estimatedTotal = normalized.total;
  const difference = budget > 0 ? budget - estimatedTotal : 0;
  const percentUsed = budget > 0 ? Math.round((estimatedTotal / budget) * 100) : 100;

  let status = 'within_budget';
  if (budget > 0) {
    if (estimatedTotal > budget * 1.05) status = 'over_budget';
    else if (estimatedTotal > budget * 0.9) status = 'tight';
  }

  const expensiveItems = [];
  for (const day of dayPlans || []) {
    if (day?.hotelSuggestion && Number(day.hotelSuggestion.pricePerNight) >= 5000) {
      expensiveItems.push({
        day: day.day,
        category: 'accommodation',
        name: day.hotelSuggestion.name,
        estimatedCost: Number(day.hotelSuggestion.pricePerNight),
        note: 'High nightly stay cost relative to budget tiers',
      });
    }
    if (day?.transport && Number(day.transport.estimatedCost) >= 2500) {
      expensiveItems.push({
        day: day.day,
        category: 'transportation',
        name: day.transport.description || `Day ${day.day} transport`,
        estimatedCost: Number(day.transport.estimatedCost),
        note: 'High daily transit spend',
      });
    }
    for (const place of day?.places || []) {
      if (Number(place?.entryFee) >= 1000) {
        expensiveItems.push({
          day: day.day,
          category: 'activities',
          name: place.placeName,
          estimatedCost: Number(place.entryFee),
          note: 'Premium ticket or activity fee',
        });
      }
    }
  }

  expensiveItems.sort((a, b) => b.estimatedCost - a.estimatedCost);

  const cheaperAlternatives = [];
  const budgetHotels = (groundedHotels || [])
    .filter((h) => Number.isFinite(Number(h.pricePerNight)) && Number(h.pricePerNight) <= 3000)
    .sort((a, b) => a.pricePerNight - b.pricePerNight);

  if (budgetHotels.length && (status === 'over_budget' || expensiveItems.some((item) => item.category === 'accommodation'))) {
    const pick = budgetHotels[0];
    cheaperAlternatives.push({
      category: 'accommodation',
      suggestion: `Consider ${pick.name} in ${pick.city || 'the city'} (~₹${Number(pick.pricePerNight).toLocaleString('en-IN')}/night, verified catalog stay).`,
      hotelId: String(pick._id),
      isVerifiedCatalog: true,
    });
  } else if (status === 'over_budget') {
    cheaperAlternatives.push({
      category: 'accommodation',
      suggestion: 'Switch luxury stays to verified mid-range guesthouses or hostels (Zostel/boutique stays) to save 40–65%.',
      isVerifiedCatalog: false,
    });
  }

  const freePlaces = (groundedPlaces || []).filter(
    (p) => p.entryFee?.adult === 0 || p.entryFee === 0,
  );
  if (freePlaces.length) {
    cheaperAlternatives.push({
      category: 'activities',
      suggestion: `Include free-entry catalog spots such as ${freePlaces.slice(0, 2).map((p) => p.name).join(' and ')}.`,
      isVerifiedCatalog: true,
    });
  }

  if (normalized.transportation > normalized.total * 0.28) {
    cheaperAlternatives.push({
      category: 'transportation',
      suggestion: 'Use Sleeper/3AC trains or state buses for intercity legs and shared autos locally.',
      isVerifiedCatalog: false,
    });
  }

  if (status === 'over_budget' || normalized.food > normalized.total * 0.3) {
    cheaperAlternatives.push({
      category: 'food',
      suggestion: 'Swap hotel dining for local thali restaurants and street-food hubs to trim food spend by ~35%.',
      isVerifiedCatalog: false,
    });
  }

  return {
    costBreakdown: normalized,
    budgetAnalysis: {
      availableBudget: budget,
      estimatedTotal,
      difference,
      percentUsed,
      status,
      expensiveItems: expensiveItems.slice(0, 6),
      cheaperAlternatives: cheaperAlternatives.slice(0, 5),
      disclaimer: PRICE_DISCLAIMER,
    },
  };
}

module.exports = {
  PRICE_DISCLAIMER,
  normalizeCostBreakdown,
  analyzeBudget,
};
