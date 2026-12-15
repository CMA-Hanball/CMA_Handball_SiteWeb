// src/content.config.ts
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const optionalString = z.string().optional().nullable().transform((v) => (v && v.trim() !== '' ? v.trim() : undefined));
const optionalNumber = z.union([z.number(), z.string(), z.null(), z.undefined()]).transform((v) => {
  if (v === null || v === undefined || v === '') return undefined;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : undefined;
});
const coerceDate = z.union([z.date(), z.string()]).transform((v) => (v instanceof Date ? v : new Date(v)));

const actualites = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/actualites' }),
  schema: z.object({
    titre: z.string(),
    datePublication: coerceDate,
    estPublie: z.boolean().default(true),
    categorie: z.enum(['n1f', 'jeunes', 'club', 'evenements']).default('club'),
    imageCouverture: optionalString,
    legendeImage: optionalString,
    auteur: z.string().default('Rédaction CMA Handball'),
    resume: z.string(),
    epingleAccueil: z.boolean().default(false),
  }),
});

const matchs = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/matchs' }),
  schema: z.object({
    idMatch: z.string(),
    journee: optionalNumber,
    division: z
      .enum(['Nationale 1 Féminine', 'Séniors Compétition', 'Filière Jeunes', 'Coupe de France'])
      .default('Nationale 1 Féminine'),
    adversaire: z.string(),
    logoAdversaire: optionalString,
    dateHeure: z.string(),
    matchADomicile: z.boolean().default(true),
    lieuPersonnalise: optionalString,
    isFeatured: z.boolean().default(false),
    urlHelloAssoBilletterie: optionalString,
    afficheMatch: optionalString,
    scoreAubervilliers: optionalNumber,
    scoreAdversaire: optionalNumber,
    noteReportAnnulation: optionalString,
  }),
});

const equipes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/equipes' }),
  schema: z.object({
    nomEquipe: z.string(),
    categorieDivision: z.string(),
    pole: z.enum(['elite', 'seniors', 'jeunes', 'ecole', 'loisir']),
    entraineurPrincipal: z.string(),
    photoOfficielleEquipe: optionalString,
    ordreAffichage: z.number().default(10),
    creneauxEntrainement: z
      .array(
        z.object({
          jour: z.string(),
          horaires: z.string(),
          lieu: z.string().default('Gymnase Guy Môquet, Aubervilliers'),
        })
      )
      .default([]),
  }),
});

const joueurs_staff = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/joueurs_staff' }),
  schema: z.object({
    nomComplet: z.string(),
    role: z.enum(['joueur', 'head_coach', 'assistant_coach', 'staff_medical', 'dirigeant']).default('joueur'),
    equipeSlug: z.string().default('nationale-1-feminine'),
    numeroMaillot: optionalNumber,
    poste: z.enum(['GB', 'ALG', 'ARG', 'DC', 'PVT', 'ARD', 'ALD', 'STAFF']).default('DC'),
    capitaine: z.boolean().default(false),
    anneeArriveeClub: optionalNumber,
    clubPrecedent: optionalString,
    photoPortrait: optionalString,
    matchsJoues: optionalNumber,
    butsMarques: optionalNumber,
    arrets: optionalNumber,
  }),
});

const evenements = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/evenements' }),
  schema: z.object({
    titreEvenement: z.string(),
    dateEvenement: coerceDate,
    horaire: optionalString,
    lieu: z.string().default('Gymnase Guy Môquet, Aubervilliers'),
    partenaireCulturel: z.string().default('Soir de Match N1F'),
    photoIllustration: optionalString,
    resume: z.string(),
  }),
});

const timeline = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/timeline' }),
  schema: z.object({
    ordreAffichage: z.number(),
    annee: z.string(),
    titre: z.string(),
    legendeHistorique: z.string(),
    photoArchive: optionalString,
    legendePhoto: optionalString,
    photos: z
      .array(
        z.object({
          image: z.string(),
          anneePrecise: optionalString,
          legende: optionalString,
          cadrage: optionalString,
        })
      )
      .default([]),
  }),
});

const galerie = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/galerie' }),
  schema: z.object({
    titreAlbum: z.string(),
    categorie: z
      .enum(['Matchs N1F', 'Jeunes & Formation', 'Événements & Supporters', 'Archives Historiques'])
      .default('Matchs N1F'),
    dateEvenement: coerceDate,
    creditPhotographe: z.string().default('CMA Handball'),
    photos: z
      .array(
        z.object({
          image: z.string(),
          legende: optionalString,
        })
      )
      .default([]),
  }),
});

const partenaires = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/partenaires' }),
  schema: z.object({
    nom: z.string(),
    categoriePartenaire: z.enum(['institutionnel', 'officiel', 'fournisseur']).default('officiel'),
    logoFichier: optionalString,
    siteWebUrl: optionalString,
    descriptionCourte: optionalString,
    ordreAffichage: z.number().default(10),
  }),
});

const presse = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/presse' }),
  schema: z.object({
    titreDocument: z.string(),
    typeDocument: z
      .enum(['Communiqué de Presse', 'Kit Média & Logos Officiels', 'Dossier de Partenariat', 'Photos HD Équipe'])
      .default('Communiqué de Presse'),
    datePublication: coerceDate,
    fichierUpload: optionalString,
    contactPresseReferent: z.string().default('presse@aubervilliershandball.fr'),
  }),
});

const anciens = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/anciens' }),
  schema: z.object({
    ordreAffichage: z.number().default(10),
    nomComplet: z.string(),
    statutInternational: optionalString,
    poste: z.string(),
    clubActuelOuMarquant: z.string(),
    clubsParcours: z.array(z.string()).default([]),
    passageCma: optionalString,
    photoPortrait: optionalString,
    statsCles: z
      .array(
        z.object({
          valeur: z.string(),
          libelle: z.string(),
        })
      )
      .default([]),
    palmares: z.array(z.string()).default([]),
    sourceStatsUrl: optionalString,
    sourceStatsLabel: optionalString,
    bioCourte: z.string(),
  }),
});

export const collections = {
  actualites,
  matchs,
  equipes,
  joueurs_staff,
  evenements,
  timeline,
  galerie,
  partenaires,
  presse,
  anciens,
};
