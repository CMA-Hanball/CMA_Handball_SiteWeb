// src/utils/fixtures.ts
import { getCollection } from 'astro:content';
import scrapedMatchesPayload from '../data/ffhb-matches.json';
import { getBrandConfig } from './branding';
import {
  findMatchingHelloAssoEvent,
  isSpecificHelloAssoEventUrl,
} from './helloasso';

export interface UnifiedMatch {
  id: string;
  ffhbMatchId?: string;
  journee: number | null;
  division: string;
  equipeDomicile: string;
  equipeExterieur: string;
  adversaire: string;
  logoAdversaire?: string;
  isAubervilliersHome: boolean;
  scoreDomicile: number | null;
  scoreExterieur: number | null;
  scoreMiTempsDomicile?: number | null;
  scoreMiTempsExterieur?: number | null;
  statut: 'SCHEDULED' | 'FINISHED' | 'POSTPONED';
  dateIso: string;
  heureAConfirmer?: boolean;
  lieu: string;
  fdmUrl?: string | null;
  ticketUrl?: string;
  ticketWidgetUrl?: string;
  helloAssoEventSlug?: string;
  afficheMatch?: string;
  notes?: string;
  isFeatured: boolean;
}

function resolveMatchTicketing(params: {
  overrideUrl?: string;
  adversaire: string;
  dateIso: string;
  isHome: boolean;
  hasScore: boolean;
  journee: number | null;
  fallbackUrl: string;
}): { ticketUrl?: string; ticketWidgetUrl?: string; helloAssoEventSlug?: string } {
  const { overrideUrl, adversaire, dateIso, isHome, hasScore, journee, fallbackUrl } = params;
  if (!isHome || hasScore) {
    return { ticketUrl: overrideUrl || undefined };
  }

  const matchedEvent = findMatchingHelloAssoEvent({
    adversaire,
    dateIso,
    isAubervilliersHome: isHome,
    journee,
  });

  // Explicit specific HelloAsso event URL in Pages CMS wins; otherwise prefer synced API event over generic club URL.
  if (isSpecificHelloAssoEventUrl(overrideUrl)) {
    const cleanOverride = overrideUrl!.replace(/\/+$/, '');
    return {
      ticketUrl: cleanOverride,
      ticketWidgetUrl: matchedEvent?.widgetFullUrl || `${cleanOverride}/widget`,
      helloAssoEventSlug: matchedEvent?.formSlug,
    };
  }

  if (matchedEvent) {
    return {
      ticketUrl: matchedEvent.url,
      ticketWidgetUrl: matchedEvent.widgetFullUrl,
      helloAssoEventSlug: matchedEvent.formSlug,
    };
  }

  return {
    ticketUrl: overrideUrl || fallbackUrl,
  };
}

export async function getUnifiedFixtures(): Promise<UnifiedMatch[]> {
  const brand = getBrandConfig();
  const cmsOverrides = await getCollection('matchs');
  const overrideById = new Map(cmsOverrides.map((entry) => [entry.data.idMatch, entry.data]));
  const consumedOverrideIds = new Set<string>();

  const mergedFromScraped: UnifiedMatch[] = (scrapedMatchesPayload.data || []).map((remote: any) => {
    const override = overrideById.get(remote.id) || (remote.ffhbMatchId ? overrideById.get(remote.ffhbMatchId) : undefined);
    if (override) consumedOverrideIds.add(override.idMatch);

    const isHome = override ? override.matchADomicile : remote.isAubervilliersHome;
    const scoreHome =
      override?.scoreAubervilliers !== undefined && isHome
        ? override.scoreAubervilliers
        : override?.scoreAdversaire !== undefined && !isHome
          ? override.scoreAdversaire
          : remote.scoreDomicile;
    const scoreAway =
      override?.scoreAdversaire !== undefined && isHome
        ? override.scoreAdversaire
        : override?.scoreAubervilliers !== undefined && !isHome
          ? override.scoreAubervilliers
          : remote.scoreExterieur;

    const hasScore = scoreHome !== null && scoreHome !== undefined && scoreAway !== null && scoreAway !== undefined;
    const adversaire =
      override?.adversaire ||
      (isHome ? remote.equipeExterieur : remote.equipeDomicile);
    const journee = override?.journee ?? remote.journee ?? null;
    const dateIso = override?.dateHeure || remote.dateIso;

    const ticketing = resolveMatchTicketing({
      overrideUrl: override?.urlHelloAssoBilletterie,
      adversaire,
      dateIso,
      isHome,
      hasScore,
      journee,
      fallbackUrl: brand.helloAssoBilletterieUrl,
    });

    return {
      id: remote.id,
      ffhbMatchId: remote.ffhbMatchId,
      journee,
      division: override?.division || remote.division || 'Nationale 1 Féminine',
      equipeDomicile: isHome ? "CLUB MUNICIPAL D'AUBERVILLIERS" : adversaire,
      equipeExterieur: isHome ? adversaire : "CLUB MUNICIPAL D'AUBERVILLIERS",
      adversaire,
      logoAdversaire: override?.logoAdversaire,
      isAubervilliersHome: isHome,
      scoreDomicile: scoreHome ?? null,
      scoreExterieur: scoreAway ?? null,
      scoreMiTempsDomicile: remote.scoreMiTempsDomicile ?? null,
      scoreMiTempsExterieur: remote.scoreMiTempsExterieur ?? null,
      statut: hasScore ? 'FINISHED' : (remote.statut as UnifiedMatch['statut']) || 'SCHEDULED',
      dateIso,
      heureAConfirmer: override?.dateHeure ? false : Boolean(remote.heureAConfirmer),
      lieu:
        override?.lieuPersonnalise ||
        (isHome ? 'Gymnase Guy Môquet, Aubervilliers' : remote.lieu),
      fdmUrl: remote.fdmUrl || null,
      ticketUrl: ticketing.ticketUrl,
      ticketWidgetUrl: ticketing.ticketWidgetUrl,
      helloAssoEventSlug: ticketing.helloAssoEventSlug,
      afficheMatch: override?.afficheMatch,
      notes: override?.noteReportAnnulation,
      isFeatured: override?.isFeatured ?? false,
    };
  });

  const extraMatches: UnifiedMatch[] = cmsOverrides
    .filter((entry) => !consumedOverrideIds.has(entry.data.idMatch))
    .map((entry) => {
      const m = entry.data;
      const isHome = m.matchADomicile;
      const scoreHome = isHome ? (m.scoreAubervilliers ?? null) : (m.scoreAdversaire ?? null);
      const scoreAway = isHome ? (m.scoreAdversaire ?? null) : (m.scoreAubervilliers ?? null);
      const hasScore = scoreHome !== null && scoreAway !== null;
      const journee = m.journee ?? null;

      const ticketing = resolveMatchTicketing({
        overrideUrl: m.urlHelloAssoBilletterie,
        adversaire: m.adversaire,
        dateIso: m.dateHeure,
        isHome,
        hasScore,
        journee,
        fallbackUrl: brand.helloAssoBilletterieUrl,
      });

      return {
        id: m.idMatch,
        journee,
        division: m.division,
        equipeDomicile: isHome ? "CLUB MUNICIPAL D'AUBERVILLIERS" : m.adversaire,
        equipeExterieur: isHome ? m.adversaire : "CLUB MUNICIPAL D'AUBERVILLIERS",
        adversaire: m.adversaire,
        logoAdversaire: m.logoAdversaire,
        isAubervilliersHome: isHome,
        scoreDomicile: scoreHome,
        scoreExterieur: scoreAway,
        statut: hasScore ? 'FINISHED' : 'SCHEDULED',
        dateIso: m.dateHeure,
        heureAConfirmer: false,
        lieu:
          m.lieuPersonnalise ||
          (isHome ? 'Gymnase Guy Môquet, Aubervilliers' : `Extérieur (${m.adversaire})`),
        ticketUrl: ticketing.ticketUrl,
        ticketWidgetUrl: ticketing.ticketWidgetUrl,
        helloAssoEventSlug: ticketing.helloAssoEventSlug,
        afficheMatch: m.afficheMatch,
        notes: m.noteReportAnnulation,
        isFeatured: m.isFeatured ?? false,
      };
    });

  return [...mergedFromScraped, ...extraMatches].sort(
    (a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime()
  );
}

export function pickNextHomeMatch(matches: UnifiedMatch[]): UnifiedMatch | undefined {
  const featured = matches.find(
    (m) => m.isFeatured && m.isAubervilliersHome && m.statut === 'SCHEDULED'
  );
  if (featured) return featured;

  const nextScheduledN1F = matches.find(
    (m) =>
      m.isAubervilliersHome &&
      m.statut === 'SCHEDULED' &&
      m.division.toLowerCase().includes('nationale 1')
  );
  if (nextScheduledN1F) return nextScheduledN1F;

  return matches.find((m) => m.isAubervilliersHome && m.statut === 'SCHEDULED') || matches[0];
}

/**
 * Picks a focused homepage window: the 2 most recent completed matches + the next 5 upcoming fixtures.
 */
export function pickHomepageFixturesWindow(matches: UnifiedMatch[]): UnifiedMatch[] {
  const finished = matches.filter((m) => m.statut === 'FINISHED');
  const upcoming = matches.filter((m) => m.statut !== 'FINISHED');
  return [...finished.slice(-2), ...upcoming.slice(0, 6)];
}

export function formatDateFr(dateInput: Date | string): string {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Paris',
  }).format(d);
}

export function formatShortDateFr(dateInput: Date | string): string {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Europe/Paris',
  }).format(d);
}

export function formatTimeFr(dateInput: Date | string, unconfirmed = false): string {
  if (unconfirmed) return 'Horaire à confirmer';
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '20h30';
  return new Intl.DateTimeFormat('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Paris',
  })
    .format(d)
    .replace(':', 'h');
}
