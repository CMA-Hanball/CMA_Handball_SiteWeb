/**
 * scripts/fetch-helloasso.mjs
 * Synchronisation automatique des événements & billetteries publiques HelloAsso (API v5)
 * pour le Club Municipal d'Aubervilliers de Handball (CMA Handball).
 *
 * Authentification : OAuth 2.0 Client Credentials (https://api.helloasso.com/oauth2/token)
 * Variables d'environnement (stockées dans GitHub Actions Secrets — jamais dans le dépôt) :
 *   - HELLOASSO_CLIENT_ID     : Identifiant client API HelloAsso (Mon compte → Intégrations et API)
 *   - HELLOASSO_CLIENT_SECRET : Secret client API HelloAsso
 *   - HELLOASSO_ORG_SLUG      : Optionnel (défaut dérivé de general.json : club-municipal-d-aubervilliers-de-handball)
 *   - HELLOASSO_ENV           : Optionnel ("production" par défaut, ou "sandbox")
 *
 * Confidentialité :
 *   Ce script ne récupère et n'enregistre QUE les métadonnées publiques des événements
 *   (titre, dates, lieu, bannières, tarifs publics, liens de réservation et widgets iframe).
 *   Aucune commande, aucun paiement et aucune donnée personnelle n'est jamais consultée ni enregistrée.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const OUT_PATH = resolve('src/data/helloasso-events.json');
const GENERAL_CONFIG_PATH = resolve('src/content/config_identite/general.json');
const DEFAULT_ORG_SLUG = 'club-municipal-d-aubervilliers-de-handball';

const IS_SANDBOX = (process.env.HELLOASSO_ENV || 'production').toLowerCase() === 'sandbox';
const AUTH_URL = IS_SANDBOX
  ? 'https://api.helloasso-sandbox.com/oauth2/token'
  : 'https://api.helloasso.com/oauth2/token';
const API_BASE = IS_SANDBOX
  ? 'https://api.helloasso-sandbox.com/v5'
  : 'https://api.helloasso.com/v5';
const WEB_BASE = IS_SANDBOX ? 'https://www.helloasso-sandbox.com' : 'https://www.helloasso.com';

const STRICT_MODE = process.argv.includes('--strict');

function deriveOrgSlugFromConfig() {
  if (process.env.HELLOASSO_ORG_SLUG?.trim()) {
    return process.env.HELLOASSO_ORG_SLUG.trim();
  }
  try {
    const raw = JSON.parse(readFileSync(GENERAL_CONFIG_PATH, 'utf-8'));
    const url = String(raw.helloAssoBilletterieUrl || '');
    const match = url.match(/helloasso(?:-sandbox)?\.com\/associations\/([^/?#]+)/i);
    if (match?.[1]) return match[1].trim();
  } catch {
    // Fall back to default slug
  }
  return DEFAULT_ORG_SLUG;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': 'CMAHandballBot/1.0 (+https://aubervilliershandball.fr)',
        Accept: 'application/json',
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function getAccessToken(clientId, clientSecret) {
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
  });

  const res = await fetchWithTimeout(AUTH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `Échec authentification OAuth2 HelloAsso (HTTP ${res.status})${errText ? `: ${errText.slice(0, 200)}` : ''}`
    );
  }

  const data = await res.json();
  if (!data?.access_token) {
    throw new Error('Réponse OAuth2 HelloAsso sans access_token.');
  }
  return data.access_token;
}

async function fetchAllPublicEventForms(orgSlug, token) {
  const forms = [];
  let continuationToken = null;
  let pageIndex = 1;
  const maxPages = 10;

  while (pageIndex <= maxPages) {
    const params = new URLSearchParams({
      formTypes: 'Event',
      states: 'Public',
      pageSize: '100',
    });
    if (continuationToken) {
      params.set('continuationToken', continuationToken);
    } else if (pageIndex > 1) {
      params.set('pageIndex', String(pageIndex));
    }

    const url = `${API_BASE}/organizations/${encodeURIComponent(orgSlug)}/forms?${params.toString()}`;
    console.log(`[HelloAsso] Récupération des événements publics (page ${pageIndex})...`);
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(
        `Échec GET /organizations/${orgSlug}/forms (HTTP ${res.status})${errText ? `: ${errText.slice(0, 200)}` : ''}`
      );
    }

    const json = await res.json();
    const batch = Array.isArray(json?.data) ? json.data : [];
    for (const item of batch) {
      if (item?.formType === 'Event' && item?.state === 'Public') {
        forms.push(item);
      }
    }

    const pagination = json?.pagination || {};
    const totalPages = Number(pagination.totalPages || 1);
    const nextToken = pagination.continuationToken || null;

    if (batch.length === 0 || pageIndex >= totalPages) {
      break;
    }

    continuationToken = nextToken;
    pageIndex += 1;
  }

  return forms;
}

async function fetchEventPublicDetails(orgSlug, formSlug, token) {
  const url = `${API_BASE}/organizations/${encodeURIComponent(orgSlug)}/forms/Event/${encodeURIComponent(formSlug)}/public`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    console.warn(`[HelloAsso] Détails publics indisponibles pour ${formSlug} (HTTP ${res.status}).`);
    return null;
  }
  return res.json();
}

function sanitizeTier(tier) {
  const priceCents = typeof tier?.price === 'number' ? tier.price : 0;
  const minAmountCents = typeof tier?.minAmount === 'number' ? tier.minAmount : null;
  const isFree = priceCents === 0 && (!minAmountCents || minAmountCents === 0);

  return {
    id: tier?.id ?? null,
    label: String(tier?.label || 'Billet').trim(),
    description: tier?.description ? String(tier.description).trim() : null,
    priceCents,
    minAmountCents,
    isFree,
    tierType: tier?.tierType || 'Registration',
    saleStartDate: tier?.saleStartDate || null,
    saleEndDate: tier?.saleEndDate || null,
  };
}

function normalizeEvent(summary, detail, orgSlug) {
  const merged = detail || summary;
  const formSlug = String(merged.formSlug || summary.formSlug || '').trim();
  const baseEventUrl =
    merged.url ||
    summary.url ||
    `${WEB_BASE}/associations/${orgSlug}/evenements/${formSlug}`;

  const rawTiers = Array.isArray(detail?.tiers) ? detail.tiers : [];
  const tiers = rawTiers
    .filter((t) => t?.tierType !== 'Donation' && t?.tierType !== 'MonthlyDonation')
    .map(sanitizeTier);

  const numericPrices = tiers.map((t) => (t.isFree ? 0 : t.priceCents));
  const minPriceCents = numericPrices.length > 0 ? Math.min(...numericPrices) : 0;
  const isFree = tiers.length === 0 ? true : tiers.some((t) => t.isFree);

  const place = detail?.place || summary?.place || null;
  const normalizedPlace = place
    ? {
        name: place.name ? String(place.name).trim() : null,
        address: place.address ? String(place.address).trim() : null,
        zipCode: place.zipCode ? String(place.zipCode).trim() : null,
        city: place.city ? String(place.city).trim() : null,
      }
    : null;

  return {
    formSlug,
    title: String(merged.title || summary.title || formSlug).trim(),
    description: merged.description ? String(merged.description).trim() : '',
    activityType: detail?.activityType || summary?.activityType || null,
    startDate: merged.startDate || summary.startDate || null,
    endDate: merged.endDate || summary.endDate || null,
    saleStartDate: detail?.saleStartDate || summary?.saleStartDate || null,
    saleEndDate: detail?.saleEndDate || summary?.saleEndDate || null,
    currency: merged.currency || 'EUR',
    isFree,
    minPriceCents,
    bannerUrl: merged.banner?.publicUrl || summary.banner?.publicUrl || null,
    logoUrl: merged.logo?.publicUrl || summary.logo?.publicUrl || null,
    place: normalizedPlace,
    url: baseEventUrl,
    widgetFullUrl:
      merged.widgetFullUrl || summary.widgetFullUrl || `${baseEventUrl}/widget`,
    widgetButtonUrl:
      merged.widgetButtonUrl || summary.widgetButtonUrl || `${baseEventUrl}/widget-bouton`,
    widgetVignetteHorizontalUrl:
      merged.widgetVignetteHorizontalUrl ||
      summary.widgetVignetteHorizontalUrl ||
      `${baseEventUrl}/widget-vignette-horizontale`,
    widgetVignetteVerticalUrl:
      merged.widgetVignetteVerticalUrl ||
      summary.widgetVignetteVerticalUrl ||
      `${baseEventUrl}/widget-vignette`,
    widgetCounterUrl:
      merged.widgetCounterUrl || summary.widgetCounterUrl || null,
    tiers,
    updatedAt: merged.meta?.updatedAt || summary.meta?.updatedAt || null,
  };
}

function sortEvents(events) {
  const now = Date.now();
  return [...events].sort((a, b) => {
    const aTime = a.startDate ? new Date(a.startDate).getTime() : Number.MAX_SAFE_INTEGER;
    const bTime = b.startDate ? new Date(b.startDate).getTime() : Number.MAX_SAFE_INTEGER;
    const aUpcoming = aTime >= now - 6 * 3600 * 1000;
    const bUpcoming = bTime >= now - 6 * 3600 * 1000;

    if (aUpcoming && !bUpcoming) return -1;
    if (!aUpcoming && bUpcoming) return 1;
    if (aUpcoming && bUpcoming) return aTime - bTime; // Soonest first
    return bTime - aTime; // Most recent past event first
  });
}

function writeCachePayload(payload) {
  mkdirSync(dirname(OUT_PATH), { recursive: true });
  writeFileSync(OUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8');
}

async function run() {
  const orgSlug = deriveOrgSlugFromConfig();
  const orgUrl = `${WEB_BASE}/associations/${orgSlug}`;
  const clientId = process.env.HELLOASSO_CLIENT_ID?.trim();
  const clientSecret = process.env.HELLOASSO_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    console.log(
      '[HelloAsso] Identifiants API absents (HELLOASSO_CLIENT_ID / HELLOASSO_CLIENT_SECRET). ' +
        'Synchronisation ignorée — le cache local est conservé.'
    );
    if (!existsSync(OUT_PATH)) {
      writeCachePayload({
        lastUpdated: null,
        organizationSlug: orgSlug,
        organizationUrl: orgUrl,
        source: 'HelloAsso API v5',
        status: 'awaiting_credentials',
        events: [],
      });
    }
    return;
  }

  try {
    console.log(`[HelloAsso] Authentification OAuth2 (${IS_SANDBOX ? 'sandbox' : 'production'}) pour "${orgSlug}"...`);
    const token = await getAccessToken(clientId, clientSecret);

    const summaries = await fetchAllPublicEventForms(orgSlug, token);
    console.log(`[HelloAsso] ${summaries.length} événement(s) public(s) détecté(s). Enrichissement des tarifs & lieux...`);

    const normalized = [];
    for (const summary of summaries) {
      if (!summary.formSlug) continue;
      let detail = null;
      try {
        detail = await fetchEventPublicDetails(orgSlug, summary.formSlug, token);
      } catch (err) {
        console.warn(`[HelloAsso] Erreur détail ${summary.formSlug}: ${err.message}`);
      }
      normalized.push(normalizeEvent(summary, detail, orgSlug));
    }

    const sortedEvents = sortEvents(normalized);

    writeCachePayload({
      lastUpdated: new Date().toISOString(),
      organizationSlug: orgSlug,
      organizationUrl: orgUrl,
      source: `HelloAsso API v5 (${IS_SANDBOX ? 'sandbox' : 'production'})`,
      status: 'synced',
      events: sortedEvents,
    });

    console.log(`[HelloAsso] Synchronisation terminée : ${sortedEvents.length} événement(s) écrit(s) dans src/data/helloasso-events.json.`);
  } catch (err) {
    console.error(`[HelloAsso] Erreur lors de la synchronisation : ${err.message}`);
    if (!existsSync(OUT_PATH)) {
      writeCachePayload({
        lastUpdated: null,
        organizationSlug: orgSlug,
        organizationUrl: orgUrl,
        source: 'HelloAsso API v5',
        status: 'error',
        events: [],
      });
    }
    if (STRICT_MODE) {
      process.exitCode = 1;
    }
  }
}

run();
