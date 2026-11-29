// Programmes tout prêts proposés aux adhérents. Noms et descriptions : i18n « modeles.* ».
// Quand un adhérent choisit un modèle, une copie modifiable est enregistrée dans xs_programmes.
import type { Niveau, Objectif } from '../lib/types';

/** Un exercice dans un programme. reps = répétitions (« 8-12 »), secondes (mesure durée) ou minutes (cardio) */
export interface ExoProgramme { ex: string; series: number; reps: string; repos: number }
export interface JourProgramme { nom: string; exos: ExoProgramme[] }
export interface ContenuProgramme { jours: JourProgramme[] }

export interface Modele {
  id: string;
  niveau: Niveau;
  objectifs: Objectif[];
  parSemaine: number;
  jours: { cle: string; exos: ExoProgramme[] }[];
}

const e = (ex: string, series: number, reps: string, repos = 90): ExoProgramme => ({ ex, series, reps, repos });

export const MODELES: Modele[] = [
  {
    id: 'remise_en_forme', niveau: 'debutant', objectifs: ['condition', 'maintien', 'endurance'], parSemaine: 2,
    jours: [
      { cle: 'j_corps_1', exos: [
        e('velo', 1, '10', 0), e('presse_cuisses', 3, '12', 75), e('developpe_machine', 3, '12', 75),
        e('tirage_vertical', 3, '12', 75), e('developpe_epaules_machine', 2, '12', 60), e('gainage', 3, '30', 45)
      ] },
      { cle: 'j_corps_2', exos: [
        e('elliptique', 1, '10', 0), e('squat_gobelet', 3, '12', 75), e('rowing_machine', 3, '12', 75),
        e('pompes', 3, '10', 60), e('leg_curl_assis', 2, '12', 60), e('crunch', 3, '15', 45), e('etirement_ischios', 1, '30', 0)
      ] }
    ]
  },
  {
    id: 'full_body_debutant', niveau: 'debutant', objectifs: ['prise_masse', 'force', 'raffermir', 'condition'], parSemaine: 3,
    jours: [
      { cle: 'j_seance_a', exos: [
        e('presse_cuisses', 3, '10-12'), e('developpe_couche_halteres', 3, '10-12'), e('tirage_vertical', 3, '10-12'),
        e('elevations_laterales', 2, '12-15', 60), e('leg_curl_assis', 2, '12', 60), e('gainage', 3, '30', 45)
      ] },
      { cle: 'j_seance_b', exos: [
        e('squat_gobelet', 3, '10-12'), e('developpe_incline_machine', 3, '10-12'), e('rowing_haltere', 3, '10-12'),
        e('developpe_epaules_halteres', 2, '10-12', 75), e('pont_fessier', 3, '15', 60), e('releve_jambes_allonge', 3, '12', 45)
      ] }
    ]
  },
  {
    id: 'perte_poids_circuit', niveau: 'debutant', objectifs: ['perte_poids', 'endurance'], parSemaine: 3,
    jours: [
      { cle: 'j_circuit_a', exos: [
        e('velo', 1, '10', 0), e('squat_poids_corps', 3, '15', 30), e('pompes', 3, '10', 30), e('rowing_inverse', 3, '10', 30),
        e('fentes_halteres', 3, '10', 30), e('mountain_climbers', 3, '30', 30), e('marche_inclinee', 1, '15', 0)
      ] },
      { cle: 'j_circuit_b', exos: [
        e('rameur', 1, '10', 0), e('presse_cuisses', 3, '15', 30), e('developpe_machine', 3, '15', 30), e('tirage_horizontal', 3, '15', 30),
        e('pont_fessier', 3, '15', 30), e('jumping_jacks', 3, '30', 30), e('elliptique', 1, '15', 0)
      ] }
    ]
  },
  {
    id: 'fessiers_jambes', niveau: 'debutant', objectifs: ['raffermir', 'perte_poids'], parSemaine: 3,
    jours: [
      { cle: 'j_bas_1', exos: [
        e('hip_thrust', 4, '10-12'), e('squat_gobelet', 3, '12'), e('fentes_bulgares', 3, '10', 75),
        e('abducteurs_machine', 3, '15', 60), e('kickback_fessier_poulie', 3, '12-15', 45), e('marche_inclinee', 1, '15', 0)
      ] },
      { cle: 'j_haut_abdos', exos: [
        e('tirage_vertical', 3, '12', 75), e('developpe_machine', 3, '12', 75), e('rowing_haltere', 3, '12', 75),
        e('elevations_laterales', 3, '15', 60), e('crunch_bicyclette', 3, '20', 45), e('gainage_lateral', 3, '30', 45)
      ] },
      { cle: 'j_bas_2', exos: [
        e('presse_cuisses', 4, '12'), e('souleve_de_terre_roumain', 3, '10-12'), e('montees_banc', 3, '10', 75),
        e('adducteurs_machine', 3, '15', 60), e('pont_fessier', 3, '20', 45), e('stepper', 1, '12', 0)
      ] }
    ]
  },
  {
    id: 'haut_bas', niveau: 'intermediaire', objectifs: ['prise_masse', 'force', 'raffermir'], parSemaine: 4,
    jours: [
      { cle: 'j_haut_a', exos: [
        e('developpe_couche_barre', 4, '6-8', 150), e('rowing_barre', 4, '8-10', 120), e('developpe_epaules_halteres', 3, '8-10'),
        e('tirage_vertical', 3, '10-12'), e('curl_halteres', 3, '10-12', 60), e('extension_triceps_poulie', 3, '10-12', 60)
      ] },
      { cle: 'j_bas_a', exos: [
        e('squat_barre', 4, '6-8', 150), e('souleve_de_terre_roumain', 3, '8-10', 120), e('presse_cuisses', 3, '10-12'),
        e('leg_curl_allonge', 3, '10-12', 60), e('mollets_debout', 4, '12-15', 60), e('gainage', 3, '45', 45)
      ] },
      { cle: 'j_haut_b', exos: [
        e('developpe_incline_halteres', 4, '8-10', 120), e('tirage_horizontal', 4, '10-12'), e('elevations_laterales', 3, '12-15', 60),
        e('pec_deck', 3, '12-15', 60), e('curl_marteau', 3, '10-12', 60), e('barre_au_front', 3, '10-12', 60)
      ] },
      { cle: 'j_bas_b', exos: [
        e('hip_thrust', 4, '8-10', 120), e('fentes_bulgares', 3, '10'), e('leg_extension', 3, '12-15', 60),
        e('leg_curl_assis', 3, '12-15', 60), e('mollets_assis', 3, '15', 45), e('releve_jambes_suspendu', 3, '12', 45)
      ] }
    ]
  },
  {
    id: 'ppl', niveau: 'intermediaire', objectifs: ['prise_masse'], parSemaine: 3,
    jours: [
      { cle: 'j_push', exos: [
        e('developpe_couche_barre', 4, '6-8', 150), e('developpe_incline_halteres', 3, '8-10'), e('developpe_militaire_barre', 3, '8-10', 120),
        e('elevations_laterales', 3, '12-15', 60), e('ecarte_poulie', 3, '12-15', 60), e('extension_triceps_poulie', 3, '10-12', 60)
      ] },
      { cle: 'j_pull', exos: [
        e('tractions', 4, '6-10', 120), e('rowing_barre', 4, '8-10', 120), e('tirage_vertical_prise_serree', 3, '10-12'),
        e('face_pull', 3, '15', 60), e('curl_barre', 3, '8-10', 60), e('curl_marteau', 3, '10-12', 60)
      ] },
      { cle: 'j_legs', exos: [
        e('squat_barre', 4, '6-8', 150), e('presse_cuisses', 3, '10-12', 120), e('souleve_de_terre_roumain', 3, '8-10', 120),
        e('leg_curl_assis', 3, '12', 60), e('mollets_debout', 4, '12-15', 60), e('crunch_poulie', 3, '12-15', 45)
      ] }
    ]
  },
  {
    id: 'force_bases', niveau: 'avance', objectifs: ['force'], parSemaine: 3,
    jours: [
      { cle: 'j_seance_a', exos: [
        e('squat_barre', 5, '5', 180), e('developpe_couche_barre', 5, '5', 180), e('rowing_barre', 5, '5', 150), e('gainage', 3, '45', 60)
      ] },
      { cle: 'j_seance_b', exos: [
        e('squat_barre', 5, '5', 180), e('developpe_militaire_barre', 5, '5', 180), e('souleve_de_terre', 1, '5', 240), e('tractions', 3, '6-8', 120)
      ] }
    ]
  }
];

export const MODELE_PAR_ID: Record<string, Modele> = Object.fromEntries(MODELES.map(m => [m.id, m]));

const RANG: Record<Niveau, number> = { debutant: 0, intermediaire: 1, avance: 2 };

/** Modèles triés pour un adhérent : son objectif d'abord, puis le niveau le plus proche (sans dépasser son niveau) */
export function recommander(objectif: Objectif | null | undefined, niveau: Niveau | null | undefined): Modele[] {
  const n = RANG[niveau || 'debutant'];
  const score = (m: Modele) =>
    (objectif && m.objectifs.includes(objectif) ? 10 : 0) - Math.abs(RANG[m.niveau] - n) * 3 - (RANG[m.niveau] > n ? 4 : 0);
  return [...MODELES].sort((a, b) => score(b) - score(a));
}

/** Copie d'un modèle avec les noms de jours traduits */
export function contenuDepuisModele(m: Modele, nomJour: (cle: string) => string): ContenuProgramme {
  return { jours: m.jours.map(j => ({ nom: nomJour(j.cle), exos: j.exos.map(x => ({ ...x })) })) };
}
