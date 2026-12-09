// src/utils/calendar.ts
// Single-match Google Calendar & Apple/Outlook iCal helpers.
// Phase 2 hook reserved for full-season .ics feed generation.

import type { UnifiedMatch } from './fixtures';

function toUtcCalendarStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function buildGoogleCalendarUrl(match: UnifiedMatch): string {
  const start = new Date(match.dateIso);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const title = `Handball ${match.division} : CMA Aubervilliers vs ${match.adversaire}`;
  const details = [
    `Match officiel du Club Municipal d'Aubervilliers de Handball (${match.division}).`,
    match.notes ? `Info : ${match.notes}` : '',
    match.ticketUrl ? `Billetterie HelloAsso : ${match.ticketUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${toUtcCalendarStamp(start)}/${toUtcCalendarStamp(end)}`,
    location: match.isAubervilliersHome
      ? 'Gymnase Guy Môquet, 10 Rue Édouard Poisson, 93300 Aubervilliers'
      : match.lieu,
    details,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildSingleMatchIcsDataUri(match: UnifiedMatch): string {
  const start = new Date(match.dateIso);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const summary = `CMA Handball vs ${match.adversaire} (${match.division})`;
  const description = match.ticketUrl
    ? `Billetterie HelloAsso : ${match.ticketUrl}`
    : "Match officiel du Club Municipal d'Aubervilliers de Handball.";

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CMA Handball Aubervilliers//Matchday//FR',
    'BEGIN:VEVENT',
    `UID:${match.id}@aubervilliershandball.fr`,
    `DTSTAMP:${toUtcCalendarStamp(new Date())}`,
    `DTSTART:${toUtcCalendarStamp(start)}`,
    `DTEND:${toUtcCalendarStamp(end)}`,
    `SUMMARY:${summary}`,
    `LOCATION:${match.lieu}`,
    `DESCRIPTION:${description}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}
