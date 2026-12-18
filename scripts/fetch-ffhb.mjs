/**
 * scripts/fetch-ffhb.mjs
 * Live FFHandball sync engine for CMA Handball (Saison 2026-2027):
 *   1. Nationale 1 Féminine (N1F — Compétition 32608, Poule 191235, Team ID 2127583)
 *   2. Régionale 2 Masculine (R2M — Compétition 32418, Poule 190525, Team ID 2119650)
 *
 * Official Verified Identifiers:
 * - Club Affiliation Code : 5893008 (Club Municipal d'Aubervilliers)
 *
 * Privacy:
 * - Never writes FFHandball licence numbers into public repository JSON files.
 * - Keeps cached JSON files intact if upstream APIs are temporarily unavailable.
 */
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import * as cheerio from 'cheerio';

const CLUB_AFFILIATION = '5893008';
const HANDAPI_BASE = 'https://api.handapi.fr/v1';

const TEAMS = [
  {
    key: 'n1f',
    label: 'Nationale 1 Féminine',
    competitionId: '32608',
    pouleId: '191235',
    teamId: '2127583',
    ffhbPouleUrl:
      'https://www.ffhandball.fr/competitions/saison-2026-2027-22/national/nationale-1-feminine-2026-2027-32608/poule-191235/',
    standingsOut: resolve('src/data/ffhb-standings.json'),
    matchesOut: resolve('src/data/ffhb-matches.json'),
    rosterOut: resolve('src/data/ffhb-roster.json'),
  },
  {
    key: 'r2m',
    label: 'Régionale 2 Masculine',
    competitionId: '32418',
    pouleId: '190525',
    teamId: '2119650',
    ffhbPouleUrl: null,
    standingsOut: resolve('src/data/ffhb-r2m-standings.json'),
    matchesOut: resolve('src/data/ffhb-r2m-matches.json'),
    rosterOut: resolve('src/data/ffhb-r2m-roster.json'),
  },
];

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

function isAubervilliers(name = '', teamId = '', expectedTeamId = '') {
  return (
    (expectedTeamId && String(teamId) === String(expectedTeamId)) ||
    String(name).toUpperCase().includes('AUBERVILLIERS')
  );
}

function titleCaseName(str = '') {
  return String(str)
    .trim()
    .toLowerCase()
    .replace(/(^|[\s'-])([a-zà-öø-ÿ])/g, (_, sep, ch) => sep + ch.toUpperCase());
}

function slugify(str = '') {
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function formatVenue(m, isHome) {
  if (isHome) return 'Gymnase Guy Môquet, Aubervilliers';
  const parts = [m.salle_nom, m.salle_ville].filter(Boolean).map((s) => titleCaseName(s));
  if (parts.length > 0) return parts.join(', ');
  return `Extérieur (${titleCaseName(m.equipe_dom_nom)})`;
}

async function fetchStandingsFromHandApi(team) {
  const url = `${HANDAPI_BASE}/classements?poule_id_ffhb=${team.pouleId}`;
  console.log(`[FFHB:${team.key.toUpperCase()}] Fetching live standings: ${url}`);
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
    isAubervilliers: isAubervilliers(row.equipe_nom, row.equipe_id_ffhb, team.teamId),
  }));
}

async function fetchStandingsFromFFHBSmartfire(team) {
  if (!team.ffhbPouleUrl) throw new Error('No Smartfire URL configured');
  console.log(`[FFHB:${team.key.toUpperCase()}] Fallback: Fetching Smartfire JSON from ${team.ffhbPouleUrl}`);
  const res = await fetchWithTimeout(team.ffhbPouleUrl);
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
    isAubervilliers: isAubervilliers(row.equipe_libelle, row.ext_equipeId, team.teamId),
  }));
}

async function fetchMatchesFromHandApi(team) {
  const url = `${HANDAPI_BASE}/matchs?equipe_id_ffhb=${team.teamId}&limit=50`;
  console.log(`[FFHB:${team.key.toUpperCase()}] Fetching all matches: ${url}`);
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`HandAPI matches HTTP ${res.status}`);
  const json = await res.json();
  const list = Array.isArray(json?.data) ? json.data : [];
  if (list.length === 0) throw new Error('Empty matches list from HandAPI');

  return list
    .sort((a, b) => Number(a.journee || 0) - Number(b.journee || 0))
    .map((m) => {
      const isHome = isAubervilliers(m.equipe_dom_nom, m.equipe_dom_id_ffhb, team.teamId);
      const isFinished = m.statut === 'joue' && m.score_dom !== null && m.score_ext !== null;
      const journeeNum = Number(m.journee || 0);
      const slugOpp = slugify(isHome ? m.equipe_ext_nom : m.equipe_dom_nom).slice(0, 28);

      const dateConfirmed = !m.date_a_confirmer && !m.heure_estimee;
      const dateIso =
        !dateConfirmed && String(m.date_heure).endsWith('T00:00:00.000Z')
          ? `${String(m.date_heure).slice(0, 10)}T20:00:00+01:00`
          : m.date_heure;

      return {
        id: `j${String(journeeNum).padStart(2, '0')}-${isHome ? 'cma-' + slugOpp : slugOpp + '-cma'}`,
        ffhbMatchId: String(m.id_ffhb_match),
        journee: journeeNum,
        division: team.label,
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

async function fetchRosterFromMatchSheets(team, matches) {
  const playedMatches = matches.filter((m) => m.statut === 'FINISHED' && m.ffhbMatchId);
  console.log(
    `[FFHB:${team.key.toUpperCase()}] Aggregating official roster & stats from ${playedMatches.length} played match sheets...`
  );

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
        const prenom = titleCaseName(comp.joueur.prenom);
        const nomUpper = String(comp.joueur.nom || '').trim().toUpperCase();
        const nomComplet = `${prenom} ${titleCaseName(comp.joueur.nom)}`;
        // Deduplicate internally using normalized full name (never persist licence numbers in public JSON)
        const key = slugify(`${prenom}-${nomUpper}`);
        if (!key) continue;

        const existing = playersMap.get(key) || {
          playerKey: `${team.key}-${key}`,
          prenom,
          nom: nomUpper,
          nomComplet,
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

        playersMap.set(key, existing);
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
      console.warn(`[FFHB:${team.key.toUpperCase()}] Skipping match sheet ${m.ffhbMatchId}: ${err.message}`);
    }
  }

  const players = Array.from(playersMap.values()).sort((a, b) => {
    if (a.numeroMaillot != null && b.numeroMaillot != null) return a.numeroMaillot - b.numeroMaillot;
    return b.butsMarques - a.butsMarques;
  });

  const staff = Array.from(officialsMap.values()).sort((a, b) => b.matchsSurBanc - a.matchsSurBanc);
  return { players, staff };
}

async function syncTeam(team) {
  mkdirSync(dirname(team.standingsOut), { recursive: true });

  // 1. Standings
  try {
    let standings;
    try {
      standings = await fetchStandingsFromHandApi(team);
    } catch (err) {
      if (team.ffhbPouleUrl) {
        console.warn(
          `[FFHB:${team.key.toUpperCase()}] HandAPI standings error (${err.message}), trying ffhandball.fr Smartfire...`
        );
        standings = await fetchStandingsFromFFHBSmartfire(team);
      } else {
        throw err;
      }
    }

    writeFileSync(
      team.standingsOut,
      JSON.stringify(
        {
          lastUpdated: new Date().toISOString(),
          season: '2026-2027',
          division: team.label,
          competitionId: team.competitionId,
          pouleId: team.pouleId,
          clubAffiliation: CLUB_AFFILIATION,
          teamId: team.teamId,
          source: 'FFHandball / HandAPI Officiel',
          data: standings,
        },
        null,
        2
      ),
      'utf-8'
    );
    console.log(`[FFHB:${team.key.toUpperCase()}] Synced ${standings.length} live standings rows.`);
  } catch (err) {
    console.warn(`[FFHB:${team.key.toUpperCase()}] Standings sync failed (${err.message}). Keeping existing cache.`);
    if (!existsSync(team.standingsOut)) {
      writeFileSync(
        team.standingsOut,
        JSON.stringify({ lastUpdated: new Date().toISOString(), division: team.label, data: [] }, null, 2)
      );
    }
  }

  // 2. Matches + 3. Roster & Stats from official FDME match sheets
  try {
    const matches = await fetchMatchesFromHandApi(team);
    writeFileSync(
      team.matchesOut,
      JSON.stringify(
        {
          lastUpdated: new Date().toISOString(),
          season: '2026-2027',
          division: team.label,
          competitionId: team.competitionId,
          pouleId: team.pouleId,
          teamId: team.teamId,
          source: 'FFHandball / HandAPI Officiel',
          data: matches,
        },
        null,
        2
      ),
      'utf-8'
    );
    console.log(`[FFHB:${team.key.toUpperCase()}] Synced ${matches.length} official matches.`);

    const roster = await fetchRosterFromMatchSheets(team, matches);
    if (roster.players.length > 0) {
      writeFileSync(
        team.rosterOut,
        JSON.stringify(
          {
            lastUpdated: new Date().toISOString(),
            season: '2026-2027',
            division: team.label,
            teamId: team.teamId,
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
        `[FFHB:${team.key.toUpperCase()}] Synced ${roster.players.length} official players and ${roster.staff.length} staff members from FDME match sheets.`
      );
    }
  } catch (err) {
    console.warn(`[FFHB:${team.key.toUpperCase()}] Matches/roster sync failed (${err.message}). Keeping existing cache.`);
    if (!existsSync(team.matchesOut)) {
      writeFileSync(
        team.matchesOut,
        JSON.stringify({ lastUpdated: new Date().toISOString(), division: team.label, data: [] }, null, 2)
      );
    }
    if (!existsSync(team.rosterOut)) {
      writeFileSync(
        team.rosterOut,
        JSON.stringify({ lastUpdated: new Date().toISOString(), division: team.label, players: [], staff: [] }, null, 2)
      );
    }
  }
}

async function run() {
  for (const team of TEAMS) {
    await syncTeam(team);
  }
}

run();
