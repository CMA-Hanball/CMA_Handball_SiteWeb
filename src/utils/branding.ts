// src/utils/branding.ts
import rawBrandConfig from '../content/config_identite/general.json';

export const TEMP_CREST_FALLBACK = '/images/brand/crest-1945-temp.jpg';
export const DEFAULT_HERO_FALLBACK = '/images/brand/hero-matchday-default.jpg';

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
  helloAssoBilletterieUrl: string;
  helloAssoBilletterieWidgetUrl: string;
  helloAssoAdhesionUrl: string;
  helloAssoAdhesionWidgetUrl: string;
  brevoFormActionUrl: string;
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
    helloAssoBilletterieUrl:
      cleanPath(cfg.helloAssoBilletterieUrl) ||
      'https://www.helloasso.com/associations/cma-handball/evenements',
    helloAssoBilletterieWidgetUrl:
      cleanPath(cfg.helloAssoBilletterieWidgetUrl) ||
      'https://www.helloasso.com/associations/cma-handball/evenements/championnat-nationale-1-feminine/widget',
    helloAssoAdhesionUrl:
      cleanPath(cfg.helloAssoAdhesionUrl) ||
      'https://www.helloasso.com/associations/cma-handball/adhesions/saison-2026-2027',
    helloAssoAdhesionWidgetUrl:
      cleanPath(cfg.helloAssoAdhesionWidgetUrl) ||
      'https://www.helloasso.com/associations/cma-handball/adhesions/saison-2026-2027/widget',
    brevoFormActionUrl: cleanPath(cfg.brevoFormActionUrl),
    codeCouleurPrimaire: cleanPath(cfg.codeCouleurPrimaire) || '#1D2B64',
    codeCouleurAccent: cleanPath(cfg.codeCouleurAccent) || '#E11D48',
  };
}

/**
 * Resolves the active crest/logo path with strict fallback protection:
 * 1. If a volunteer uploaded a custom white variant (for dark surfaces) -> use it.
 * 2. Else if a volunteer uploaded a new primary logo -> use it.
 * 3. Else -> always render the uploaded current crest (/images/brand/crest-1945-temp.jpg).
 */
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
