// src/utils/roster.ts
// Merges nightly FFHandball / HandAPI official match-sheet roster & stats
// (src/data/ffhb-roster.json for N1F & src/data/ffhb-r2m-roster.json for R2M)
// with volunteer-authored biographies, portraits, and custom positions in Pages CMS
// (src/content/joueurs_staff/*.md).
import { getCollection, render, type CollectionEntry } from 'astro:content';
import n1fRosterPayload from '../data/ffhb-roster.json';
import r2mRosterPayload from '../data/ffhb-r2m-roster.json';

export interface UnifiedRosterMember {
  id: string;
  nomComplet: string;
  role: 'joueur' | 'head_coach' | 'assistant_coach' | 'staff_medical' | 'dirigeant';
  equipeSlug: string;
  numeroMaillot?: number;
  poste: string;
  gardienne: boolean;
  capitaine: boolean;
  anneeArriveeClub?: number;
  clubPrecedent?: string;
  photoPortrait?: string;
  matchsJoues?: number;
  butsMarques?: number;
  arrets?: number;
  fromFFHB: boolean;
  cmsEntry?: CollectionEntry<'joueurs_staff'>;
  BioContent?: Awaited<ReturnType<typeof render>>['Content'];
}

function normalizeName(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const LIVE_ROSTER_BY_SLUG: Record<
  string,
  { payload: typeof n1fRosterPayload; defaultFieldPosition: string }
> = {
  'nationale-1-feminine': {
    payload: n1fRosterPayload,
    defaultFieldPosition: 'JOUEUSE',
  },
  'regionale-2-masculine': {
    payload: r2mRosterPayload,
    defaultFieldPosition: 'JOUEUR',
  },
};

export function getLiveFFHBRosterCount(teamSlug: string): number {
  const cfg = LIVE_ROSTER_BY_SLUG[teamSlug];
  if (!cfg || !Array.isArray(cfg.payload.players)) return 0;
  return cfg.payload.players.length;
}

export async function getUnifiedTeamRoster(teamSlug: string): Promise<{
  players: UnifiedRosterMember[];
  staff: UnifiedRosterMember[];
  lastUpdated: string;
}> {
  const cmsEntries = (await getCollection('joueurs_staff')).filter(
    (entry) => entry.data.equipeSlug === teamSlug
  );

  const cmsByName = new Map<string, CollectionEntry<'joueurs_staff'>>();
  for (const entry of cmsEntries) {
    cmsByName.set(normalizeName(entry.data.nomComplet), entry);
  }

  const consumedCmsIds = new Set<string>();
  const unified: UnifiedRosterMember[] = [];

  const liveConfig = LIVE_ROSTER_BY_SLUG[teamSlug];
  const livePayload = liveConfig?.payload;

  // For N1F and R2M, start from official live FFHandball / HandAPI FDME roster
  if (liveConfig && livePayload && Array.isArray(livePayload.players)) {
    for (const live of livePayload.players) {
      const cms = cmsByName.get(normalizeName(live.nomComplet));
      if (cms) consumedCmsIds.add(cms.id);
      const rendered = cms ? await render(cms) : undefined;

      const isGk = cms ? cms.data.poste === 'GB' || live.gardienne : live.gardienne;
      const poste =
        cms?.data.poste && cms.data.poste !== 'DC'
          ? cms.data.poste
          : isGk
            ? 'GB'
            : cms?.data.poste || liveConfig.defaultFieldPosition;

      unified.push({
        id: cms?.id || `ffhb-${live.playerKey}`,
        nomComplet: cms?.data.nomComplet || live.nomComplet,
        role: cms?.data.role || 'joueur',
        equipeSlug: teamSlug,
        numeroMaillot: cms?.data.numeroMaillot ?? live.numeroMaillot ?? undefined,
        poste,
        gardienne: isGk,
        capitaine: cms?.data.capitaine || live.capitaine,
        anneeArriveeClub: cms?.data.anneeArriveeClub,
        clubPrecedent: cms?.data.clubPrecedent,
        photoPortrait: cms?.data.photoPortrait,
        // Live FFHandball stats stay automatically updated nightly; CMS can fill if live is missing
        matchsJoues: live.matchsJoues ?? cms?.data.matchsJoues,
        butsMarques: live.butsMarques ?? cms?.data.butsMarques,
        arrets: live.arrets ?? cms?.data.arrets,
        fromFFHB: true,
        cmsEntry: cms,
        BioContent: rendered?.Content,
      });
    }
  }

  // Include all remaining CMS entries (staff, coaches, or newly added players not yet on a match sheet)
  for (const cms of cmsEntries) {
    if (consumedCmsIds.has(cms.id)) continue;
    const rendered = await render(cms);
    unified.push({
      id: cms.id,
      nomComplet: cms.data.nomComplet,
      role: cms.data.role,
      equipeSlug: cms.data.equipeSlug,
      numeroMaillot: cms.data.numeroMaillot,
      poste: cms.data.poste,
      gardienne: cms.data.poste === 'GB',
      capitaine: cms.data.capitaine,
      anneeArriveeClub: cms.data.anneeArriveeClub,
      clubPrecedent: cms.data.clubPrecedent,
      photoPortrait: cms.data.photoPortrait,
      matchsJoues: cms.data.matchsJoues,
      butsMarques: cms.data.butsMarques,
      arrets: cms.data.arrets,
      fromFFHB: false,
      cmsEntry: cms,
      BioContent: rendered.Content,
    });
  }

  const players = unified
    .filter((m) => m.role === 'joueur')
    .sort((a, b) => (a.numeroMaillot ?? 999) - (b.numeroMaillot ?? 999));

  const staff = unified.filter((m) => m.role !== 'joueur');

  return {
    players,
    staff,
    lastUpdated: livePayload?.lastUpdated || n1fRosterPayload.lastUpdated || '',
  };
}
