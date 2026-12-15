// src/utils/helloasso.ts
// Utilities for HelloAsso API v5 synced public events & automatic fixture matching.
import rawHelloAssoPayload from '../data/helloasso-events.json';

export interface HelloAssoPlace {
  name: string | null;
  address: string | null;
  zipCode: string | null;
  city: string | null;
}

export interface HelloAssoTier {
  id: number | null;
  label: string;
  description: string | null;
  priceCents: number;
  minAmountCents: number | null;
  isFree: boolean;
  tierType: string;
  saleStartDate: string | null;
  saleEndDate: string | null;
}

export interface HelloAssoEvent {
  formSlug: string;
  title: string;
  description: string;
  activityType: string | null;
  startDate: string | null;
  endDate: string | null;
  saleStartDate: string | null;
  saleEndDate: string | null;
  currency: string;
  isFree: boolean;
  minPriceCents: number;
  bannerUrl: string | null;
  logoUrl: string | null;
  place: HelloAssoPlace | null;
  url: string;
  widgetFullUrl: string;
  widgetButtonUrl: string;
  widgetVignetteHorizontalUrl: string;
  widgetVignetteVerticalUrl: string;
  widgetCounterUrl: string | null;
  tiers: HelloAssoTier[];
  updatedAt: string | null;
}

export interface HelloAssoEventsPayload {
  lastUpdated: string | null;
  organizationSlug: string;
  organizationUrl: string;
  source: string;
  status: string;
  events: HelloAssoEvent[];
}

const payload = rawHelloAssoPayload as HelloAssoEventsPayload;

export function getHelloAssoSyncMeta() {
  return {
    lastUpdated: payload.lastUpdated || null,
    organizationSlug: payload.organizationSlug || 'club-municipal-d-aubervilliers-de-handball',
    organizationUrl:
      payload.organizationUrl ||
      'https://www.helloasso.com/associations/club-municipal-d-aubervilliers-de-handball',
    source: payload.source || 'HelloAsso API v5',
    status: payload.status || 'awaiting_credentials',
    totalCount: Array.isArray(payload.events) ? payload.events.length : 0,
  };
}

export function getHelloAssoEvents(): HelloAssoEvent[] {
  return Array.isArray(payload.events) ? payload.events : [];
}

/**
 * Returns public HelloAsso events that are currently active or upcoming
 * (keeps events up to 6h past endDate/startDate so match-night check-in stays visible).
 */
export function getUpcomingHelloAssoEvents(nowMs = Date.now()): HelloAssoEvent[] {
  const graceMs = 6 * 60 * 60 * 1000;
  return getHelloAssoEvents()
    .filter((ev) => {
      const refDate = ev.endDate || ev.startDate;
      if (!refDate) return true;
      const ms = new Date(refDate).getTime();
      if (Number.isNaN(ms)) return true;
      return ms >= nowMs - graceMs;
    })
    .sort((a, b) => {
      const aMs = a.startDate ? new Date(a.startDate).getTime() : Number.MAX_SAFE_INTEGER;
      const bMs = b.startDate ? new Date(b.startDate).getTime() : Number.MAX_SAFE_INTEGER;
      return aMs - bMs;
    });
}

export function formatHelloAssoPriceFr(ev: HelloAssoEvent): string {
  if (ev.isFree || ev.minPriceCents === 0) return 'Gratuit (0 €)';
  const euros = (ev.minPriceCents / 100).toFixed(ev.minPriceCents % 100 === 0 ? 0 : 2).replace('.', ',');
  return `À partir de ${euros} €`;
}

export function formatHelloAssoPlace(place: HelloAssoPlace | null): string {
  if (!place) return 'Gymnase Guy Môquet, 10 Rue Édouard Poisson, 93300 Aubervilliers';
  const parts = [place.name, place.address, [place.zipCode, place.city].filter(Boolean).join(' ')].filter(Boolean);
  return parts.length > 0
    ? parts.join(', ')
    : 'Gymnase Guy Môquet, 10 Rue Édouard Poisson, 93300 Aubervilliers';
}

function normalizeText(str: string): string {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parisDateKey(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

const GENERIC_CLUB_TOKENS = new Set([
  'handball',
  'hand',
  'club',
  'municipal',
  'association',
  'sportive',
  'entente',
  'olympique',
  'athletique',
  'union',
  'feminin',
  'feminine',
  'feminines',
  'masculin',
  'masculins',
  'nationale',
  'n1f',
  'hbc',
  'hb',
  'as',
  'us',
  'es',
  'cs',
  'st',
  'saint',
  'sainte',
  'porte',
  'du',
  'de',
  'la',
  'le',
  'les',
  'des',
  'et',
  'en',
  'sur',
  'val',
  'metro',
  'metropole',
  'agglo',
  'grand',
  'paris',
  'aubervilliers',
  'cma',
]);

function extractOpponentKeywords(opponent: string): string[] {
  return normalizeText(opponent)
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !GENERIC_CLUB_TOKENS.has(token));
}

/**
 * Automatically links a synced HelloAsso Event to an FFHandball home match
 * when the event date matches the match day OR the opponent name appears in the
 * event title/slug (within ±3 days when dated).
 */
export function findMatchingHelloAssoEvent(match: {
  adversaire: string;
  dateIso: string;
  isAubervilliersHome: boolean;
  journee?: number | null;
}): HelloAssoEvent | undefined {
  if (!match.isAubervilliersHome) return undefined;
  const events = getUpcomingHelloAssoEvents();
  if (events.length === 0) return undefined;

  const matchDay = parisDateKey(match.dateIso);
  const matchTimeMs = new Date(match.dateIso).getTime();
  const oppKeywords = extractOpponentKeywords(match.adversaire);

  let bestMatch: { event: HelloAssoEvent; score: number } | undefined;

  for (const ev of events) {
    const haystack = normalizeText(`${ev.title} ${ev.formSlug} ${ev.description}`);
    const evDay = parisDateKey(ev.startDate);
    const evTimeMs = ev.startDate ? new Date(ev.startDate).getTime() : NaN;

    const sameDay = Boolean(matchDay && evDay && matchDay === evDay);
    const withinThreeDays =
      !Number.isNaN(matchTimeMs) &&
      !Number.isNaN(evTimeMs) &&
      Math.abs(evTimeMs - matchTimeMs) <= 3 * 24 * 60 * 60 * 1000;

    const keywordHits = oppKeywords.filter((kw) => haystack.includes(kw)).length;
    const mentionsJournee =
      match.journee != null &&
      new RegExp(`\\bj0?${match.journee}\\b|journee\\s*0?${match.journee}\\b`).test(haystack);

    let score = 0;
    if (sameDay && keywordHits > 0) score = 100 + keywordHits * 10;
    else if (sameDay && mentionsJournee) score = 95;
    else if (keywordHits > 0 && (withinThreeDays || !ev.startDate)) score = 80 + keywordHits * 10;
    else if (sameDay) score = 60;

    if (score > 0 && (!bestMatch || score > bestMatch.score)) {
      bestMatch = { event: ev, score };
    }
  }

  return bestMatch?.event;
}

/**
 * Checks whether a HelloAsso URL points to a specific Event form
 * rather than the generic club homepage.
 */
export function isSpecificHelloAssoEventUrl(url?: string | null): boolean {
  if (!url) return false;
  return /helloasso(?:-sandbox)?\.com\/associations\/[^/]+\/evenements\/[^/?#]+/i.test(url);
}
