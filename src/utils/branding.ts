// src/utils/branding.ts
import rawBrandConfig from '../content/config_identite/general.json';

export const TEMP_CREST_FALLBACK = '/images/brand/crest-1945-temp.jpg';
export const DEFAULT_HERO_FALLBACK = '/images/brand/hero-matchday-default.jpg';
export const DEFAULT_INSCRIPTION_EMAIL = 'inscriptions@aubervilliershandball.fr';

export interface BrandConfig {
  clubName: string;
  clubShortName: string;
  tagline: string;
  logoPrincipalActif: string;
  blasonBlancActif: string;
  blasonTemporaire1945: string;
  faviconActif: string;
  afficheHeroDefaut: string;
  kitPresseArchiveZip: string;
  dossierSponsoringPdf: string;
  emailInscriptions: string;
  helloAssoBilletterieUrl: string;
  helloAssoBilletterieWidgetUrl: string;
  brevoFormActionUrl: string;
  googleCalendarMatchsEmbedUrl: string;
  googleCalendarEntrainementsEmbedUrl: string;
  googleSiteVerification: string;
  bingSiteVerification: string;
  codeCouleurPrimaire: string;
  codeCouleurAccent: string;
}

function cleanPath(val?: string | null): string {
  if (!val) return '';
  const trimmed = val.trim();
  if (!trimmed || trimmed.startsWith('[')) return '';
  return trimmed;
}

export function getBrandConfig(): BrandConfig {
  const cfg = rawBrandConfig as Partial<BrandConfig>;
  return {
    clubName: cfg.clubName || "Club Municipal d'Aubervilliers de Handball",
    clubShortName: cfg.clubShortName || 'CMA Handball',
    tagline: cfg.tagline || 'Aubervilliers • Depuis 1945',
    logoPrincipalActif: cleanPath(cfg.logoPrincipalActif),
    blasonBlancActif: cleanPath(cfg.blasonBlancActif),
    blasonTemporaire1945: cleanPath(cfg.blasonTemporaire1945) || TEMP_CREST_FALLBACK,
    faviconActif: cleanPath(cfg.faviconActif),
    afficheHeroDefaut: cleanPath(cfg.afficheHeroDefaut) || DEFAULT_HERO_FALLBACK,
    kitPresseArchiveZip: cleanPath(cfg.kitPresseArchiveZip),
    dossierSponsoringPdf: cleanPath(cfg.dossierSponsoringPdf),
    emailInscriptions: cleanPath(cfg.emailInscriptions) || DEFAULT_INSCRIPTION_EMAIL,
    helloAssoBilletterieUrl:
      cleanPath(cfg.helloAssoBilletterieUrl) ||
      'https://www.helloasso.com/associations/club-municipal-d-aubervilliers-de-handball',
    helloAssoBilletterieWidgetUrl: cleanPath(cfg.helloAssoBilletterieWidgetUrl),
    brevoFormActionUrl: cleanPath(cfg.brevoFormActionUrl),
    googleCalendarMatchsEmbedUrl: cleanPath(cfg.googleCalendarMatchsEmbedUrl),
    googleCalendarEntrainementsEmbedUrl: cleanPath(cfg.googleCalendarEntrainementsEmbedUrl),
    googleSiteVerification: cleanPath(cfg.googleSiteVerification),
    bingSiteVerification: cleanPath(cfg.bingSiteVerification),
    codeCouleurPrimaire: cleanPath(cfg.codeCouleurPrimaire) || '#0B46B8',
    codeCouleurAccent: cleanPath(cfg.codeCouleurAccent) || '#E11D48',
  };
}

export function buildInscriptionMailto(categorie?: string): string {
  const email = getBrandConfig().emailInscriptions;
  const subject = categorie
    ? `Demande d'inscription CMA Handball — ${categorie}`
    : `Demande d'inscription — CMA Handball (Saison 2026–2027)`;
  const body = [
    'Bonjour,',
    '',
    categorie
      ? `Je souhaite obtenir les informations et démarches d'inscription pour la section : ${categorie}.`
      : "Je souhaite obtenir les informations et démarches pour m'inscrire (ou inscrire mon enfant) au CMA Handball.",
    '',
    'Nom et Prénom :',
    'Année de naissance :',
    'Téléphone :',
    '',
    'Merci et à bientôt au Gymnase Guy Môquet !',
  ].join('\n');
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function resolveClubLogo(variant: 'primary' | 'on-dark' = 'primary'): {
  src: string;
  isCustomRebrand: boolean;
  needsLightBadge: boolean;
} {
  const cfg = getBrandConfig();
  if (variant === 'on-dark' && cfg.blasonBlancActif) {
    return { src: cfg.blasonBlancActif, isCustomRebrand: true, needsLightBadge: false };
  }
  if (cfg.logoPrincipalActif) {
    return {
      src: cfg.logoPrincipalActif,
      isCustomRebrand: true,
      needsLightBadge: variant === 'on-dark',
    };
  }
  return {
    src: cfg.blasonTemporaire1945 || TEMP_CREST_FALLBACK,
    isCustomRebrand: false,
    needsLightBadge: variant === 'on-dark',
  };
}
