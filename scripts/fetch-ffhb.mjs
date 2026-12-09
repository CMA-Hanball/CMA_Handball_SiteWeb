/**
 * scripts/fetch-ffhb.mjs
 * Live FFHandball N1F Poule 2 (2026-2027) sync engine for CMA Handball.
 *
 * Official Verified Identifiers:
 * - Club Affiliation Code : 5893008 (Club Municipal d'Aubervilliers)
 * - Competition ID        : 32608 (Nationale 1 Féminine 2026-2027)
 * - Poule ID              : 191235 (Poule 2)
 * - CMA N1F Team ID       : 2127583 (CLUB MUNICIPAL D'AUBERVILLIERS)
 *
 * Strategy 1: HandAPI v1 public REST API (standings, all 22 matches, and FDME match-sheet
 *             roster & player/goalkeeper stats — no API key required; optional FFHB_API_KEY supported).
 * Strategy 2: Official ffhandball.fr Smartfire embedded JSON fallback.
 * Strategy 3: Graceful fallback retaining existing cached JSON files so builds never fail.
 */
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import * as cheerio from 'cheerio';

const COMPETITION_ID = '32608';
const POULE_ID = '191235';
const CLUB_AFFILIATION = '5893008';
const TEAM_ID = '2127583';

const HANDAPI_BASE = 'https://api.handapi.fr/v1';
const FFHB_POULE_URL = `https://www.ffhandball.fr/competitions/saison-2026-2027-22/national/nationale-1-feminine-2026-2027-${COMPETITION_ID}/poule-${POULE_ID}/`;

const STANDINGS_OUT = resolve('src/data/ffhb-standings.json');
const MATCHES_OUT = resolve('src/data/ffhb-matches.json');
const ROSTER_OUT = resolve('src/data/ffhb-roster.json');

function apiHeaders(extra = {}) {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (compatible; CMAHandballBot/1.0; +https://aubervilliershandball.fr)',
    Accept: 'application/json, text/html',
    ...extra,
  };
  if (process.env.FFHB_API_KEY) {
    headers.Authorization = `Bearer ${process.env.FFHB_API_KEY}`;
  }
  return headers;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: apiHeaders(options.headers || {}),
    });
  } finally {
    clearTimeout(timer);
  }
}

function isAubervilliers(name = '', teamId = '') {
  return String(teamId) === TEAM_ID || String(name).toUpperCase().includes('AUBERVILLIERS');
}

function titleCaseName(str = '') {
  return String(str)
    .trim()
    .toLowerCase()
    .replace(/(^|[\s'-])([a-zà-öø-ÿ])/g, (_, sep, ch) => sep + ch.toUpperCase());
}

function formatVenue(m, isHome) {
  if (isHome) return 'Gymnase Guy Môquet, Aubervilliers';
  const parts = [m.salle_nom, m.salle_ville].filter(Boolean).map((s) => titleCaseName(s));
  if (parts.length > 0) return parts.join(', ');
  return `Extérieur (${titleCaseName(m.equipe_dom_nom)})`;
}

async function fetchStandingsFromHandApi() {
  const url = `${HANDAPI_BASE}/classements?poule_id_ffhb=${POULE_ID}`;
  console.log(`[FFHB] Fetching live standings: ${url}`);
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`HandAPI standings HTTP ${res.status}`);
  const json = await res.json();
  const rows = Array.isArray(json?.data) ? json.data : [];
  if (rows.length === 0) throw new Error('Empty standings from HandAPI');

  return rows.map((row, idx) => ({
    rang: Number(row.position ?? idx + 1),
    equipeId: String(row.equipe_id_ffhb || ''),
    equipe: String(row.equipe_nom || '').trim(),
    points: Number(row.points ?? 0),
    joues: Number(row.joues ?? 0),
    gagnes: Number(row.gagnes ?? 0),
    nuls: Number(row.nuls ?? 0),
    perdus: Number(row.perdus ?? 0),
    butsPour: Number(row.buts_pour ?? 0),
    butsContre: Number(row.buts_contre ?? 0),
    differentiel: Number(row.difference ?? 0),
    forme: row.dernieres_rencontres || '',
    isAubervilliers: isAubervilliers(row.equipe_nom, row.equipe_id_ffhb),
  }));
}

async function fetchStandingsFromFFHBSmartfire() {
  console.log(`[FFHB] Fallback: Fetching Smartfire JSON from ${FFHB_POULE_URL}`);
  const res = await fetchWithTimeout(FFHB_POULE_URL);
  if (!res.ok) throw new Error(`FFHB HTML HTTP ${res.status}`);
  const html = await res.text();
  const $ = cheerio.load(html);
  const raw = $('smartfire-component[name="competitions---mini-classement-or-ads"]').attr('attributes');
  if (!raw) throw new Error('Smartfire standings component not found');
  const parsed = JSON.parse(raw);
  const rows = Array.isArray(parsed.classements) ? parsed.classements : [];
  if (rows.length === 0) throw new Error('Empty Smartfire standings');

  return rows.map((row, idx) => ({
    rang: Number(row.place ?? idx + 1),
    equipeId: String(row.ext_equipeId || ''),
    equipe: String(row.equipe_libelle || '').trim(),
    points: Number(row.point ?? 0),
    joues: Number(row.joue ?? 0),
    gagnes: Number(row.gagne ?? 0),
    nuls: Number(row.nul ?? 0),
    perdus: Number(row.perdu ?? 0),
    butsPour: Number(row.butPlus ?? 0),
    butsContre: Number(row.butMoins ?? 0),
    differentiel: Number(row.diff ?? 0),
    forme: '',
    isAubervilliers: isAubervilliers(row.equipe_libelle, row.ext_equipeId),
  }));
}

async function fetchMatchesFromHandApi() {
  const url = `${HANDAPI_BASE}/matchs?equipe_id_ffhb=${TEAM_ID}&limit=50`;
  console.log(`[FFHB] Fetching all CMA N1F matches: ${url}`);
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`HandAPI matches HTTP ${res.status}`);
  const json = await res.json();
  const list = Array.isArray(json?.data) ? json.data : [];
  if (list.length === 0) throw new Error('Empty matches list from HandAPI');

  return list
    .sort((a, b) => Number(a.journee || 0) - Number(b.journee || 0))
    .map((m) => {
      const isHome = isAubervilliers(m.equipe_dom_nom, m.equipe_dom_id_ffhb);
      const isFinished = m.statut === 'joue' && m.score_dom !== null && m.score_ext !== null;
      const journeeNum = Number(m.journee || 0);
      const slugOpp = (isHome ? m.equipe_ext_nom : m.equipe_dom_nom)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 28);

      // Handle unconfirmed midnight placeholder dates gracefully
      const dateConfirmed = !m.date_a_confirmer && !m.heure_estimee;
      const dateIso =
        !dateConfirmed && String(m.date_heure).endsWith('T00:00:00.000Z')
          ? `${String(m.date_heure).slice(0, 10)}T20:00:00+01:00`
          : m.date_heure;

      return {
        id: `j${String(journeeNum).padStart(2, '0')}-${isHome ? 'cma-' + slugOpp : slugOpp + '-cma'}`,
        ffhbMatchId: String(m.id_ffhb_match),
        journee: journeeNum,
        division: 'Nationale 1 Féminine',
        equipeDomicile: String(m.equipe_dom_nom || '').trim(),
        equipeExterieur: String(m.equipe_ext_nom || '').trim(),
        isAubervilliersHome: isHome,
        scoreDomicile: m.score_dom !== null && m.score_dom !== undefined ? Number(m.score_dom) : null,
        scoreExterieur: m.score_ext !== null && m.score_ext !== undefined ? Number(m.score_ext) : null,
        scoreMiTempsDomicile:
          m.score_mt_dom !== null && m.score_mt_dom !== undefined ? Number(m.score_mt_dom) : null,
        scoreMiTempsExterieur:
          m.score_mt_ext !== null && m.score_mt_ext !== undefined ? Number(m.score_mt_ext) : null,
        statut: isFinished ? 'FINISHED' : 'SCHEDULED',
        dateIso,
        heureAConfirmer: !dateConfirmed,
        lieu: formatVenue(m, isHome),
        fdmUrl: m.fdm_url || null,
      };
    });
}

async function fetchRosterFromMatchSheets(matches) {
  const playedMatches = matches.filter((m) => m.statut === 'FINISHED' && m.ffhbMatchId);
  console.log(`[FFHB] Aggregating official N1F roster & stats from ${playedMatches.length} played match sheets...`);

  const playersMap = new Map();
  const officialsMap = new Map();

  for (const m of playedMatches) {
    try {
      const res = await fetchWithTimeout(`${HANDAPI_BASE}/matchs/${m.ffhbMatchId}`);
      if (!res.ok) continue;
      const json = await res.json();
      const detail = json?.data;
      if (!detail) continue;

      const cmaSide = m.isAubervilliersHome ? 'dom' : 'ext';

      for (const comp of detail.compositions || []) {
        if (comp.cote !== cmaSide || !comp.joueur) continue;
        const licence = String(comp.joueur.numero_licence || `${comp.joueur.nom}-${comp.joueur.prenom}`);
        const existing = playersMap.get(licence) || {
          numeroLicence: licence,
          prenom: titleCaseName(comp.joueur.prenom),
          nom: String(comp.joueur.nom || '').trim().toUpperCase(),
          nomComplet: `${titleCaseName(comp.joueur.prenom)} ${titleCaseName(comp.joueur.nom)}`,
          numeroMaillot: comp.numero_maillot ?? null,
          gardienne: Boolean(comp.gardien),
          capitaine: Boolean(comp.capitaine),
          matchsJoues: 0,
          butsMarques: 0,
          tirs: 0,
          arrets: 0,
          septMetres: 0,
          exclusions2min: 0,
        };

        existing.matchsJoues += 1;
        existing.butsMarques += Number(comp.buts || 0);
        existing.tirs += Number(comp.tirs || 0);
        existing.arrets += Number(comp.arrets || 0);
        existing.septMetres += Number(comp.sept_metres_reussis || 0);
        existing.exclusions2min += Number(comp.exclusions_2min || 0);
        if (comp.numero_maillot != null) existing.numeroMaillot = Number(comp.numero_maillot);
        if (comp.gardien) existing.gardienne = true;
        if (comp.capitaine) existing.capitaine = true;

        playersMap.set(licence, existing);
      }

      for (const off of detail.officiels || []) {
        if (off.cote !== cmaSide) continue;
        const rawName = off.nom_complet || [off.prenom, off.nom].filter(Boolean).join(' ');
        if (!rawName) continue;
        const key = rawName.toUpperCase();
        if (!officialsMap.has(key)) {
          officialsMap.set(key, {
            nomComplet: titleCaseName(rawName),
            roleCode: off.role || off.lettre || 'Officiel',
            matchsSurBanc: 1,
          });
        } else {
          officialsMap.get(key).matchsSurBanc += 1;
        }
      }
    } catch (err) {
      console.warn(`[FFHB] Skipping match sheet ${m.ffhbMatchId}: ${err.message}`);
    }
  }

  const players = Array.from(playersMap.values()).sort((a, b) => {
    if (a.numeroMaillot != null && b.numeroMaillot != null) return a.numeroMaillot - b.numeroMaillot;
    return b.butsMarques - a.butsMarques;
  });

  const staff = Array.from(officialsMap.values()).sort((a, b) => b.matchsSurBanc - a.matchsSurBanc);
  return { players, staff };
}

async function run() {
  mkdirSync(dirname(STANDINGS_OUT), { recursive: true });

  // 1. Standings
  try {
    let standings;
    try {
      standings = await fetchStandingsFromHandApi();
    } catch (err) {
      console.warn(`[FFHB] HandAPI standings error (${err.message}), trying ffhandball.fr Smartfire...`);
      standings = await fetchStandingsFromFFHBSmartfire();
    }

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
          source: 'FFHandball / HandAPI Officiel',
          data: standings,
        },
        null,
        2
      ),
      'utf-8'
    );
    console.log(`[FFHB] Synced ${standings.length} live standings rows.`);
  } catch (err) {
    console.warn(`[FFHB] Standings sync failed (${err.message}). Keeping existing cache.`);
    if (!existsSync(STANDINGS_OUT)) {
      writeFileSync(STANDINGS_OUT, JSON.stringify({ lastUpdated: new Date().toISOString(), data: [] }, null, 2));
    }
  }

  // 2. Matches + 3. Roster & Stats from official FDME match sheets
  try {
    const matches = await fetchMatchesFromHandApi();
    writeFileSync(
      MATCHES_OUT,
      JSON.stringify(
        {
          lastUpdated: new Date().toISOString(),
          season: '2026-2027',
          competitionId: COMPETITION_ID,
          pouleId: POULE_ID,
          teamId: TEAM_ID,
          source: 'FFHandball / HandAPI Officiel',
          data: matches,
        },
        null,
        2
      ),
      'utf-8'
    );
    console.log(`[FFHB] Synced ${matches.length} official N1F matches.`);

    const roster = await fetchRosterFromMatchSheets(matches);
    if (roster.players.length > 0) {
      writeFileSync(
        ROSTER_OUT,
        JSON.stringify(
          {
            lastUpdated: new Date().toISOString(),
            season: '2026-2027',
            teamId: TEAM_ID,
            source: 'FFHandball FDME / HandAPI Officiel',
            players: roster.players,
            staff: roster.staff,
          },
          null,
          2
        ),
        'utf-8'
      );
      console.log(
        `[FFHB] Synced ${roster.players.length} official N1F players and ${roster.staff.length} staff members from FDME match sheets.`
      );
    }
  } catch (err) {
    console.warn(`[FFHB] Matches/roster sync failed (${err.message}). Keeping existing cache.`);
    if (!existsSync(MATCHES_OUT)) {
      writeFileSync(MATCHES_OUT, JSON.stringify({ lastUpdated: new Date().toISOString(), data: [] }, null, 2));
    }
  }
}

run();
