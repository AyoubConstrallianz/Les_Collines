// Bibliothèque d'exercices XSPORT : fiche technique de chaque exercice.
// Les textes (nom, exécution, points clés) sont dans textes/fr.ts, ar.ts, en.ts, chargés à la demande.
// L'identifiant (ex. « presse_cuisses ») est enregistré dans la base : ne jamais le renommer.
import { useEffect, useState } from 'react';
import type { Langue } from '../lib/types';

export const MUSCLES = [
  'pectoraux', 'epaules', 'biceps', 'triceps', 'avant_bras', 'abdos', 'obliques', 'dos', 'trapezes',
  'lombaires', 'fessiers', 'quadriceps', 'ischios', 'adducteurs', 'mollets'
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const GROUPES = ['poitrine', 'dos', 'epaules', 'bras', 'jambes', 'fessiers', 'abdos', 'cardio', 'mobilite'] as const;
export type Groupe = (typeof GROUPES)[number];

export const MATERIELS = ['machine', 'poulie', 'halteres', 'barre', 'kettlebell', 'poids_corps', 'cardio', 'accessoire'] as const;
export type Materiel = (typeof MATERIELS)[number];

export type NiveauExo = 'debutant' | 'intermediaire' | 'avance';

/** Ce qu'on note à chaque série : charge + répétitions, répétitions seules, durée, ou durée + distance (cardio) */
export type Mesure = 'charge' | 'reps' | 'duree' | 'cardio';

export interface Exercice {
  id: string;
  groupe: Groupe;
  materiel: Materiel;
  niveau: NiveauExo;
  mesure: Mesure;
  principaux: Muscle[];
  secondaires: Muscle[];
}

type Ligne = [string, Groupe, Materiel, NiveauExo, Mesure, string, string?];
const D: NiveauExo = 'debutant';
const I: NiveauExo = 'intermediaire';
const A: NiveauExo = 'avance';

// id, groupe, matériel, niveau, mesure, muscles principaux, muscles secondaires
const LIGNES: Ligne[] = [
  // Poitrine
  ['developpe_couche_barre', 'poitrine', 'barre', I, 'charge', 'pectoraux', 'triceps epaules'],
  ['developpe_couche_halteres', 'poitrine', 'halteres', D, 'charge', 'pectoraux', 'triceps epaules'],
  ['developpe_incline_barre', 'poitrine', 'barre', I, 'charge', 'pectoraux', 'epaules triceps'],
  ['developpe_incline_halteres', 'poitrine', 'halteres', D, 'charge', 'pectoraux', 'epaules triceps'],
  ['developpe_machine', 'poitrine', 'machine', D, 'charge', 'pectoraux', 'triceps epaules'],
  ['developpe_incline_machine', 'poitrine', 'machine', D, 'charge', 'pectoraux', 'epaules triceps'],
  ['ecarte_halteres', 'poitrine', 'halteres', D, 'charge', 'pectoraux', 'epaules'],
  ['pec_deck', 'poitrine', 'machine', D, 'charge', 'pectoraux', 'epaules'],
  ['ecarte_poulie', 'poitrine', 'poulie', I, 'charge', 'pectoraux', 'epaules'],
  ['pompes', 'poitrine', 'poids_corps', D, 'reps', 'pectoraux', 'triceps epaules abdos'],
  ['dips', 'poitrine', 'poids_corps', I, 'reps', 'pectoraux triceps', 'epaules'],
  ['pull_over_haltere', 'poitrine', 'halteres', I, 'charge', 'pectoraux dos', 'triceps'],
  // Dos
  ['tractions', 'dos', 'poids_corps', A, 'reps', 'dos', 'biceps avant_bras'],
  ['tirage_vertical', 'dos', 'poulie', D, 'charge', 'dos', 'biceps'],
  ['tirage_vertical_prise_serree', 'dos', 'poulie', D, 'charge', 'dos', 'biceps'],
  ['tirage_horizontal', 'dos', 'poulie', D, 'charge', 'dos', 'biceps trapezes'],
  ['rowing_barre', 'dos', 'barre', I, 'charge', 'dos', 'biceps lombaires trapezes'],
  ['rowing_haltere', 'dos', 'halteres', D, 'charge', 'dos', 'biceps'],
  ['rowing_machine', 'dos', 'machine', D, 'charge', 'dos', 'biceps trapezes'],
  ['rowing_inverse', 'dos', 'poids_corps', D, 'reps', 'dos', 'biceps'],
  ['tirage_bras_tendus', 'dos', 'poulie', I, 'charge', 'dos', 'triceps'],
  ['souleve_de_terre', 'dos', 'barre', A, 'charge', 'lombaires fessiers ischios', 'dos trapezes avant_bras quadriceps'],
  ['hyperextensions', 'dos', 'poids_corps', D, 'reps', 'lombaires', 'fessiers ischios'],
  ['shrugs_halteres', 'dos', 'halteres', D, 'charge', 'trapezes', 'avant_bras'],
  ['face_pull', 'dos', 'poulie', I, 'charge', 'epaules trapezes', 'dos'],
  // Épaules
  ['developpe_militaire_barre', 'epaules', 'barre', I, 'charge', 'epaules', 'triceps trapezes'],
  ['developpe_epaules_halteres', 'epaules', 'halteres', D, 'charge', 'epaules', 'triceps'],
  ['developpe_epaules_machine', 'epaules', 'machine', D, 'charge', 'epaules', 'triceps'],
  ['developpe_arnold', 'epaules', 'halteres', I, 'charge', 'epaules', 'triceps'],
  ['elevations_laterales', 'epaules', 'halteres', D, 'charge', 'epaules', 'trapezes'],
  ['elevations_laterales_poulie', 'epaules', 'poulie', I, 'charge', 'epaules', 'trapezes'],
  ['elevations_frontales', 'epaules', 'halteres', D, 'charge', 'epaules', 'pectoraux'],
  ['oiseau_halteres', 'epaules', 'halteres', D, 'charge', 'epaules', 'trapezes dos'],
  ['reverse_pec_deck', 'epaules', 'machine', D, 'charge', 'epaules', 'trapezes dos'],
  // Bras
  ['curl_barre', 'bras', 'barre', D, 'charge', 'biceps', 'avant_bras'],
  ['curl_halteres', 'bras', 'halteres', D, 'charge', 'biceps', 'avant_bras'],
  ['curl_marteau', 'bras', 'halteres', D, 'charge', 'biceps avant_bras'],
  ['curl_pupitre', 'bras', 'machine', D, 'charge', 'biceps'],
  ['curl_poulie', 'bras', 'poulie', D, 'charge', 'biceps', 'avant_bras'],
  ['curl_concentre', 'bras', 'halteres', D, 'charge', 'biceps'],
  ['extension_triceps_poulie', 'bras', 'poulie', D, 'charge', 'triceps'],
  ['barre_au_front', 'bras', 'barre', I, 'charge', 'triceps'],
  ['extension_triceps_nuque', 'bras', 'halteres', D, 'charge', 'triceps'],
  ['kickback_triceps', 'bras', 'halteres', D, 'charge', 'triceps'],
  ['dips_banc', 'bras', 'poids_corps', D, 'reps', 'triceps', 'pectoraux epaules'],
  ['developpe_prise_serree', 'bras', 'barre', I, 'charge', 'triceps', 'pectoraux epaules'],
  ['curl_poignets', 'bras', 'halteres', D, 'charge', 'avant_bras'],
  // Jambes
  ['squat_barre', 'jambes', 'barre', I, 'charge', 'quadriceps fessiers', 'ischios lombaires abdos'],
  ['squat_gobelet', 'jambes', 'halteres', D, 'charge', 'quadriceps fessiers', 'abdos adducteurs'],
  ['squat_poids_corps', 'jambes', 'poids_corps', D, 'reps', 'quadriceps fessiers', 'ischios'],
  ['presse_cuisses', 'jambes', 'machine', D, 'charge', 'quadriceps fessiers', 'ischios adducteurs'],
  ['hack_squat', 'jambes', 'machine', I, 'charge', 'quadriceps', 'fessiers'],
  ['fentes_halteres', 'jambes', 'halteres', D, 'charge', 'quadriceps fessiers', 'ischios adducteurs'],
  ['fentes_bulgares', 'jambes', 'halteres', I, 'charge', 'quadriceps fessiers', 'ischios'],
  ['montees_banc', 'jambes', 'halteres', D, 'charge', 'quadriceps fessiers', 'mollets'],
  ['leg_extension', 'jambes', 'machine', D, 'charge', 'quadriceps'],
  ['leg_curl_allonge', 'jambes', 'machine', D, 'charge', 'ischios', 'mollets'],
  ['leg_curl_assis', 'jambes', 'machine', D, 'charge', 'ischios'],
  ['souleve_de_terre_roumain', 'jambes', 'barre', I, 'charge', 'ischios fessiers', 'lombaires avant_bras'],
  ['mollets_debout', 'jambes', 'machine', D, 'charge', 'mollets'],
  ['mollets_assis', 'jambes', 'machine', D, 'charge', 'mollets'],
  ['adducteurs_machine', 'jambes', 'machine', D, 'charge', 'adducteurs'],
  // Fessiers
  ['hip_thrust', 'fessiers', 'barre', I, 'charge', 'fessiers', 'ischios'],
  ['pont_fessier', 'fessiers', 'poids_corps', D, 'reps', 'fessiers', 'ischios lombaires'],
  ['abducteurs_machine', 'fessiers', 'machine', D, 'charge', 'fessiers'],
  ['kickback_fessier_poulie', 'fessiers', 'poulie', D, 'charge', 'fessiers', 'ischios'],
  ['kettlebell_swing', 'fessiers', 'kettlebell', I, 'charge', 'fessiers ischios', 'lombaires epaules abdos'],
  // Abdos
  ['crunch', 'abdos', 'poids_corps', D, 'reps', 'abdos'],
  ['crunch_poulie', 'abdos', 'poulie', I, 'charge', 'abdos', 'obliques'],
  ['crunch_bicyclette', 'abdos', 'poids_corps', D, 'reps', 'abdos obliques'],
  ['gainage', 'abdos', 'poids_corps', D, 'duree', 'abdos', 'epaules lombaires'],
  ['gainage_lateral', 'abdos', 'poids_corps', D, 'duree', 'obliques', 'abdos epaules'],
  ['releve_jambes_allonge', 'abdos', 'poids_corps', D, 'reps', 'abdos'],
  ['releve_jambes_suspendu', 'abdos', 'poids_corps', I, 'reps', 'abdos', 'avant_bras obliques'],
  ['russian_twist', 'abdos', 'poids_corps', D, 'reps', 'obliques', 'abdos'],
  ['mountain_climbers', 'abdos', 'poids_corps', D, 'duree', 'abdos', 'epaules quadriceps'],
  ['roue_abdominale', 'abdos', 'accessoire', A, 'reps', 'abdos', 'epaules lombaires dos'],
  ['dead_bug', 'abdos', 'poids_corps', D, 'reps', 'abdos', 'lombaires'],
  // Cardio
  ['tapis_course', 'cardio', 'cardio', D, 'cardio', 'quadriceps ischios mollets', 'fessiers'],
  ['marche_inclinee', 'cardio', 'cardio', D, 'cardio', 'fessiers mollets', 'ischios quadriceps'],
  ['velo', 'cardio', 'cardio', D, 'cardio', 'quadriceps', 'ischios mollets fessiers'],
  ['rameur', 'cardio', 'cardio', D, 'cardio', 'dos quadriceps', 'biceps fessiers abdos'],
  ['elliptique', 'cardio', 'cardio', D, 'cardio', 'quadriceps fessiers', 'epaules dos ischios'],
  ['stepper', 'cardio', 'cardio', D, 'cardio', 'quadriceps fessiers', 'mollets ischios'],
  ['corde_a_sauter', 'cardio', 'accessoire', D, 'duree', 'mollets', 'epaules quadriceps'],
  ['jumping_jacks', 'cardio', 'poids_corps', D, 'duree', 'mollets', 'epaules quadriceps'],
  ['burpees', 'cardio', 'poids_corps', I, 'reps', 'quadriceps pectoraux', 'epaules abdos fessiers'],
  // Mobilité et étirements
  ['etirement_ischios', 'mobilite', 'poids_corps', D, 'duree', 'ischios', 'lombaires'],
  ['etirement_quadriceps', 'mobilite', 'poids_corps', D, 'duree', 'quadriceps'],
  ['etirement_flechisseurs', 'mobilite', 'poids_corps', D, 'duree', 'quadriceps', 'abdos'],
  ['etirement_fessiers', 'mobilite', 'poids_corps', D, 'duree', 'fessiers', 'lombaires'],
  ['etirement_mollets', 'mobilite', 'poids_corps', D, 'duree', 'mollets'],
  ['etirement_pectoraux', 'mobilite', 'poids_corps', D, 'duree', 'pectoraux', 'epaules'],
  ['etirement_epaules', 'mobilite', 'poids_corps', D, 'duree', 'epaules', 'trapezes'],
  ['chat_vache', 'mobilite', 'poids_corps', D, 'reps', 'lombaires dos', 'abdos'],
  ['posture_enfant', 'mobilite', 'poids_corps', D, 'duree', 'lombaires dos', 'epaules']
];

const muscles = (s?: string) => (s ? (s.split(' ') as Muscle[]) : []);

export const EXERCICES: Exercice[] = LIGNES.map(([id, groupe, materiel, niveau, mesure, p, s]) => ({
  id, groupe, materiel, niveau, mesure, principaux: muscles(p), secondaires: muscles(s)
}));

export const PAR_ID: Record<string, Exercice> = Object.fromEntries(EXERCICES.map(e => [e.id, e]));

// ── Textes ──
/** [nom, étapes d'exécution, points clés] */
export type TexteExercice = [string, string[], string[]];
export type Textes = Record<string, TexteExercice>;

const CHARGEURS: Record<Langue, () => Promise<{ default: Textes }>> = {
  fr: () => import('./textes/fr'),
  ar: () => import('./textes/ar'),
  en: () => import('./textes/en')
};
const charges: Partial<Record<Langue, Textes>> = {};

export function chargerTextes(langue: Langue): Promise<Textes> {
  const deja = charges[langue];
  if (deja) return Promise.resolve(deja);
  return CHARGEURS[langue]().then(m => (charges[langue] = m.default));
}

/** Textes des exercices dans la langue affichée (null pendant le chargement) */
export function useTextes(langue: Langue): Textes | null {
  const [textes, setTextes] = useState<Textes | null>(charges[langue] ?? null);
  useEffect(() => {
    let actif = true;
    setTextes(charges[langue] ?? null);
    chargerTextes(langue).then(t => actif && setTextes(t)).catch(() => undefined);
    return () => {
      actif = false;
    };
  }, [langue]);
  return textes;
}

export const nomExercice = (textes: Textes | null, id: string) => textes?.[id]?.[0] ?? id.replace(/_/g, ' ');
