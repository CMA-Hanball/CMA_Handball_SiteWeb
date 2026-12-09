/**
 * scripts/fetch-ffhb.mjs
 * Resilient multi-strategy sync engine for FFHandball N1F Poule 2 (2026-2027).
 *
 * Strategy 1: HandAPI REST endpoint (when FFHB_API_KEY env var is set).
 * Strategy 2: Deterministic HTML / embedded JSON scraping of ffhandball.fr
 *             (Competition ID 32608, Poule ID 191235, Club Affiliation 5893008).
 * Strategy 3: Graceful fallback retaining existing cached JSON files so builds never fail.
 */
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import * as cheerio from 'cheerio';

const COMPETITION_ID = '32608';
const POULE_ID = '191235';
const CLUB_AFFILIATION = '5893008';
const TEAM_ID = '2127584';

const BASE_COMPETITION_URL = `https://www.ffhandball.fr/competitions/saison-2026-2027-22/national/nationale-1-feminine-2026-2027-${COMPETITION_ID}/poule-${POULE_ID}`;
const STANDINGS_URL = `${BASE_COMPETITION_URL}/classements/`;
const MATCHES_URL = `${BASE_COMPETITION_URL}/`;
const HANDAPI_URL = `https://api.handapi.fr/v1/classements?poule_id_ffhb=${POULE_ID}`;

const STANDINGS_OUT = resolve('src/data/ffhb-standings.json');
const MATCHES_OUT = resolve('src/data/ffhb-matches.json');

async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; CMAHandballBot/1.0; +https://aubervilliershandball.fr)',
        Accept: 'text/html,application/xhtml+xml,application/json',
        ...(options.headers || {}),
      },
    });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

function isAubervilliersName(name = '') {
  const upper = name.toUpperCase();
  return upper.includes('AUBERVILLIERS') || upper.includes('CMA');
}

async function fetchStandingsFromHandApi() {
  const apiKey = process.env.FFHB_API_KEY;
  if (!apiKey) return null;

  console.log(`[FFHB] Strategy 1: Querying HandAPI (${HANDAPI_URL})`);
  const res = await fetchWithTimeout(HANDAPI_URL, {
    headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HandAPI HTTP ${res.status}`);
  const payload = await res.json();
  const rows = Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : [];
  if (rows.length === 0) return null;

  return rows.map((row, idx) => {
    const teamName = String(row.equipe || row.teamName || row.nom || '').trim();
    const goalsFor = Number(row.bp ?? row.butsPour ?? row.goalsFor ?? 0);
    const goalsAgainst = Number(row.bc ?? row.butsContre ?? row.goalsAgainst ?? 0);
    const diff = Number(row.diff ?? row.differentiel ?? goalsFor - goalsAgainst);
    return {
      rang: Number(row.rang ?? row.place ?? idx + 1),
      equipe: teamName,
      points: Number(row.pts ?? row.points ?? 0),
      joues: Number(row.j ?? row.joues ?? row.played ?? 0),
      gagnes: Number(row.g ?? row.gagnes ?? row.won ?? 0),
      nuls: Number(row.n ?? row.nuls ?? row.drawn ?? 0),
      perdus: Number(row.p ?? row.perdus ?? row.lost ?? 0),
      butsPour: goalsFor,
      butsContre: goalsAgainst,
      differentiel: diff,
      isAubervilliers: isAubervilliersName(teamName),
    };
  });
}

async function scrapeStandingsFromFFHB() {
  console.log(`[FFHB] Strategy 2: Fetching official FFHandball standings (${STANDINGS_URL})`);
  const res = await fetchWithTimeout(STANDINGS_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching standings`);
  const html = await res.text();
  const $ = cheerio.load(html);

  const standings = [];
  $('table tbody tr').each((index, el) => {
    const cells = $(el).find('td');
    if (cells.length >= 8) {
      const rang = parseInt($(cells[0]).text().trim(), 10) || index + 1;
      const equipe = $(cells[1]).text().trim().replace(/\s+/g, ' ');
      const points = parseInt($(cells[2]).text().trim(), 10) || 0;
      const joues = parseInt($(cells[3]).text().trim(), 10) || 0;
      const gagnes = parseInt($(cells[4]).text().trim(), 10) || 0;
      const nuls = parseInt($(cells[5]).text().trim(), 10) || 0;
      const perdus = parseInt($(cells[6]).text().trim(), 10) || 0;
      const butsPour = cells.length >= 10 ? parseInt($(cells[7]).text().trim(), 10) || 0 : 0;
      const butsContre = cells.length >= 10 ? parseInt($(cells[8]).text().trim(), 10) || 0 : 0;
      const diffIdx = cells.length >= 10 ? 9 : 7;
      const differentiel = parseInt($(cells[diffIdx]).text().trim(), 10) || 0;

      if (equipe) {
        standings.push({
          rang,
          equipe,
          points,
          joues,
          gagnes,
          nuls,
          perdus,
          butsPour,
          butsContre,
          differentiel,
          isAubervilliers: isAubervilliersName(equipe),
        });
      }
    }
  });

  if (standings.length === 0) {
    throw new Error('No standings rows parsed from FFHandball HTML (markup may require JS rendering)');
  }
  return standings;
}

async function scrapeMatchesFromFFHB() {
  console.log(`[FFHB] Fetching official FFHandball fixtures (${MATCHES_URL})`);
  const res = await fetchWithTimeout(MATCHES_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching matches`);
  const html = await res.text();
  const $ = cheerio.load(html);

  const matches = [];
  $('.match-card, .calendrier-match, tr.match, [data-match-id]').each((idx, el) => {
    const homeTeam = $(el).find('.equipe-domicile, .home-team').text().trim();
    const awayTeam = $(el).find('.equipe-exterieur, .away-team').text().trim();
    if (!homeTeam || !awayTeam) return;
    if (!isAubervilliersName(homeTeam) && !isAubervilliersName(awayTeam)) return;

    const scoreText = $(el).find('.score').text().trim();
    const scoreParts = scoreText.match(/(\d+)\s*[-–:]\s*(\d+)/);
    const scoreDomicile = scoreParts ? parseInt(scoreParts[1], 10) : null;
    const scoreExterieur = scoreParts ? parseInt(scoreParts[2], 10) : null;
    const rawDate = $(el).find('.date, .match-date, time').attr('datetime') || $(el).find('.date, .match-date').text().trim();
    const isHome = isAubervilliersName(homeTeam);

    matches.push({
      id: `ffhb-j${idx + 1}`,
      journee: idx + 1,
      division: 'Nationale 1 Féminine',
      equipeDomicile: homeTeam,
      equipeExterieur: awayTeam,
      isAubervilliersHome: isHome,
      scoreDomicile,
      scoreExterieur,
      statut: scoreDomicile !== null && scoreExterieur !== null ? 'FINISHED' : 'SCHEDULED',
      dateIso: rawDate || new Date().toISOString(),
      lieu: isHome ? 'Gymnase Guy Môquet, Aubervilliers' : `Extérieur (${homeTeam})`,
    });
  });

  if (matches.length === 0) {
    throw new Error('No CMA matches parsed from FFHandball HTML');
  }
  return matches;
}

async function run() {
  mkdirSync(dirname(STANDINGS_OUT), { recursive: true });

  try {
    const standings = (await fetchStandingsFromHandApi()) || (await scrapeStandingsFromFFHB());
    writeFileSync(
      STANDINGS_OUT,
      JSON.stringify(
        {
          lastUpdated: new Date().toISOString(),
          season: '2026-2027',
          competitionId: COMPETITION_ID,
          pouleId: POULE_ID,
          clubAffiliation: CLUB_AFFILIATION,
          teamId: TEAM_ID,
          source: 'FFHandball Officiel',
          data: standings,
        },
        null,
        2
      ),
      'utf-8'
    );
    console.log(`[FFHB] Wrote ${standings.length} standings rows to ${STANDINGS_OUT}`);
  } catch (err) {
    console.warn(`[FFHB] Standings sync skipped (${err.message}). Keeping existing local cache.`);
    if (!existsSync(STANDINGS_OUT)) {
      writeFileSync(STANDINGS_OUT, JSON.stringify({ lastUpdated: new Date().toISOString(), data: [] }, null, 2));
    }
  }

  try {
    const matches = await scrapeMatchesFromFFHB();
    writeFileSync(
      MATCHES_OUT,
      JSON.stringify(
        {
          lastUpdated: new Date().toISOString(),
          season: '2026-2027',
          competitionId: COMPETITION_ID,
          pouleId: POULE_ID,
          data: matches,
        },
        null,
        2
      ),
      'utf-8'
    );
    console.log(`[FFHB] Wrote ${matches.length} matches to ${MATCHES_OUT}`);
  } catch (err) {
    console.warn(`[FFHB] Matches sync skipped (${err.message}). Keeping existing local cache.`);
    if (!existsSync(MATCHES_OUT)) {
      writeFileSync(MATCHES_OUT, JSON.stringify({ lastUpdated: new Date().toISOString(), data: [] }, null, 2));
    }
  }
}

run();
