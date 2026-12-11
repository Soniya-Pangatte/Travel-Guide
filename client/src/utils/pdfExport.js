import { jsPDF } from 'jspdf';
import { formatDate, formatRupees } from './formatters';

export function exportItineraryPdf(trip) {
  if (!trip) return;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  function ensureSpace(required = 28) {
    if (y + required > pageHeight - 48) {
      doc.addPage();
      y = 50;
    }
  }

  function addWrappedText(text, { size = 10.5, bold = false, color = [35, 45, 40], gap = 6 } = {}) {
    if (!text) return;
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(String(text), maxWidth);
    const lineHeight = size * 1.4;
    ensureSpace(lines.length * lineHeight + gap);
    doc.text(lines, margin, y);
    y += lines.length * lineHeight + gap;
  }

  // Header
  addWrappedText('ROVEINDIA AI — TRAVEL ITINERARY', { size: 9, bold: true, color: [19, 78, 67], gap: 4 });
  addWrappedText(trip.title || 'Saved Itinerary', { size: 20, bold: true, color: [23, 35, 30], gap: 8 });
  if (trip.summary) {
    addWrappedText(trip.summary, { size: 10.5, color: [82, 96, 89], gap: 10 });
  }

  const dest = trip.states?.filter(Boolean).join(', ') || 'India';
  const metaParts = [
    trip.origin ? `Origin: ${trip.origin}` : null,
    `Destination: ${dest}`,
    Number.isFinite(trip.days) ? `Duration: ${trip.days} day(s)` : null,
    Number.isFinite(trip.people) ? `Travelers: ${trip.people}` : null,
    trip.startDate ? `Start: ${formatDate(trip.startDate)}` : null,
    trip.endDate ? `End: ${formatDate(trip.endDate)}` : null,
    trip.status ? `Status: ${trip.status}` : null,
  ].filter(Boolean);

  addWrappedText(metaParts.join('  |  '), { size: 9.5, bold: true, color: [19, 78, 67], gap: 14 });

  // Highlights
  if (trip.highlights?.length) {
    addWrappedText('Highlights', { size: 13, bold: true, color: [19, 78, 67], gap: 4 });
    trip.highlights.forEach((h) => addWrappedText(`• ${h}`, { size: 10, gap: 3 }));
    y += 8;
  }

  // Daily Schedule
  if (trip.dayPlans?.length) {
    addWrappedText('Daily Schedule', { size: 14, bold: true, color: [19, 78, 67], gap: 8 });
    for (const day of trip.dayPlans) {
      ensureSpace(70);
      addWrappedText(
        `Day ${day.day}: ${day.title || `Day ${day.day}`}${day.theme ? ` (${day.theme})` : ''}`,
        { size: 12, bold: true, color: [23, 35, 30], gap: 4 },
      );

      for (const stop of day.places || []) {
        const stopLine = [
          stop.timeSlot ? `[${stop.timeSlot.toUpperCase()}]` : null,
          stop.time || null,
          stop.placeName,
          stop.duration ? `(${stop.duration})` : null,
          Number.isFinite(stop.entryFee) && stop.entryFee > 0 ? `Entry ${formatRupees(stop.entryFee)}` : null,
        ].filter(Boolean).join(' · ');
        addWrappedText(`  • ${stopLine}`, { size: 10, gap: 2 });
        if (stop.tip) {
          addWrappedText(`     Tip: ${stop.tip}`, { size: 9, color: [95, 105, 100], gap: 3 });
        }
      }

      if (day.hotelSuggestion?.name) {
        const stayPrice = Number.isFinite(day.hotelSuggestion.pricePerNight)
          ? ` — ${formatRupees(day.hotelSuggestion.pricePerNight)}/night`
          : '';
        addWrappedText(`  Stay: ${day.hotelSuggestion.name}${day.hotelSuggestion.area ? ` (${day.hotelSuggestion.area})` : ''}${stayPrice}`, {
          size: 9.5,
          bold: true,
          color: [19, 78, 67],
          gap: 3,
        });
      }

      if (day.meals?.length) {
        const mealText = day.meals.map((m) => `${m.type}: ${m.suggestion}`).join(' | ');
        addWrappedText(`  Meals: ${mealText}`, { size: 9.5, color: [82, 96, 89], gap: 3 });
      }

      if (day.transport?.description) {
        addWrappedText(`  Transport: ${day.transport.description}`, { size: 9.5, color: [82, 96, 89], gap: 6 });
      }
    }
  }

  // Cost Breakdown
  const costEntries = Object.entries(trip.costBreakdown || {}).filter(([, val]) => Number.isFinite(Number(val)));
  if (costEntries.length) {
    y += 6;
    addWrappedText('Estimated Cost Breakdown', { size: 13, bold: true, color: [19, 78, 67], gap: 4 });
    for (const [k, v] of costEntries) {
      const label = k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
      addWrappedText(`• ${label}: ${formatRupees(v)}`, { size: 10, bold: k === 'total', gap: 3 });
    }
    addWrappedText(
      trip.budgetAnalysis?.disclaimer || 'Estimated costs are for planning only and do not represent live market prices.',
      { size: 8.5, color: [110, 120, 115], gap: 10 },
    );
  }

  // Travel Notes
  if (trip.bestTimeToVisit || trip.packingEssentials?.length || trip.travelTips?.length) {
    addWrappedText('Travel Information', { size: 13, bold: true, color: [19, 78, 67], gap: 4 });
    if (trip.bestTimeToVisit) addWrappedText(`Best time to visit: ${trip.bestTimeToVisit}`, { size: 10, gap: 3 });
    if (trip.packingEssentials?.length) {
      addWrappedText(`Packing essentials: ${trip.packingEssentials.join(', ')}`, { size: 10, gap: 4 });
    }
    for (const tip of trip.travelTips || []) {
      addWrappedText(`• ${tip}`, { size: 9.5, color: [82, 96, 89], gap: 3 });
    }
  }

  const safeSlug = String(trip.title || 'roveindia-itinerary')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'roveindia-itinerary';
  doc.save(`${safeSlug}.pdf`);
}
