// Activités cardio et sportives, avec leur dépense énergétique (MET : Compendium of Physical Activities, Ainsworth et al.)
// Calories ≈ MET × poids (kg) × durée (heures).

export type Intensite = 'facile' | 'moyenne' | 'intense';
export type FamilleActivite = 'salle' | 'cours' | 'dehors';

export interface Activite {
  id: string;
  famille: FamilleActivite;
  icone: string;
  /** MET selon l'intensité : facile, moyenne, intense */
  met: [number, number, number];
  distance: boolean;
}

const a = (id: string, famille: FamilleActivite, icone: string, met: [number, number, number], distance = false): Activite => ({ id, famille, icone, met, distance });

export const ACTIVITES: Activite[] = [
  // En salle
  a('tapis_course', 'salle', '🏃', [5, 8.3, 10.5], true),
  a('tapis_marche', 'salle', '🚶', [3, 4.3, 6], true),
  a('velo_salle', 'salle', '🚴', [3.5, 6.8, 8.8], true),
  a('rameur', 'salle', '🚣', [4.8, 7, 8.5], true),
  a('elliptique', 'salle', '⭕', [4.6, 5, 7]),
  a('stepper', 'salle', '🪜', [6, 8.8, 9]),
  a('musculation', 'salle', '🏋️', [3.5, 5, 6]),
  // Cours collectifs
  a('cycling', 'cours', '🚲', [6.8, 8.5, 10.8]),
  a('zumba', 'cours', '💃', [5.5, 6.5, 8.8]),
  a('boxe', 'cours', '🥊', [5.5, 7.8, 12.8]),
  a('cross_training', 'cours', '🔥', [5, 8, 11]),
  a('hiit', 'cours', '⚡', [6, 8, 10]),
  a('step_aerobic', 'cours', '🎵', [5, 7, 8.5]),
  a('arts_martiaux', 'cours', '🥋', [5.3, 7.5, 10.3]),
  a('yoga', 'cours', '🧘', [2.5, 3, 4]),
  a('pilates', 'cours', '🤸', [3, 3.5, 4.5]),
  a('danse', 'cours', '🎶', [4.8, 6, 7.8]),
  // Dehors
  a('course', 'dehors', '🏃', [7, 9.8, 11.5], true),
  a('marche', 'dehors', '🚶', [2.8, 3.5, 5], true),
  a('randonnee', 'dehors', '⛰️', [5.3, 6, 7.8], true),
  a('velo', 'dehors', '🚴', [4, 6.8, 10], true),
  a('natation', 'dehors', '🏊', [5.8, 7, 9.8], true),
  a('football', 'dehors', '⚽', [7, 8, 10]),
  a('basket', 'dehors', '🏀', [6, 6.5, 8]),
  a('tennis', 'dehors', '🎾', [5, 7.3, 8]),
  a('padel', 'dehors', '🎾', [5, 6, 7.5]),
  a('corde_a_sauter', 'dehors', '🪢', [8.8, 11.8, 12.3])
];

export const ACTIVITE_PAR_ID: Record<string, Activite> = Object.fromEntries(ACTIVITES.map(x => [x.id, x]));
const RANG: Record<Intensite, number> = { facile: 0, moyenne: 1, intense: 2 };

/** Calories dépensées (arrondies) ; poids inconnu → 70 kg */
export function caloriesActivite(id: string, intensite: Intensite, minutes: number, poids: number | null | undefined): number {
  const act = ACTIVITE_PAR_ID[id];
  if (!act || !minutes || minutes <= 0) return 0;
  return Math.round(act.met[RANG[intensite]] * (poids && poids > 25 ? poids : 70) * (minutes / 60));
}

/** Calories estimées d'une séance de musculation (MET 5) */
export function caloriesSeance(dureeSecondes: number, poids: number | null | undefined): number {
  return Math.round(5 * (poids && poids > 25 ? poids : 70) * (dureeSecondes / 3600));
}

/** Vitesse maximale plausible en km/h (même règle que la base : xs_vitesse_max, script 71) */
export function vitesseMax(id: string): number | null {
  if (['course', 'tapis_course', 'marche', 'tapis_marche', 'randonnee'].includes(id)) return 25;
  if (id === 'velo' || id === 'velo_salle') return 70;
  if (id === 'rameur') return 25;
  if (id === 'natation') return 8;
  return null;
}

/** Distance possible dans ce temps ? */
export function vitessePlausible(id: string, minutes: number, km: number | null): boolean {
  if (!km) return true;
  const max = vitesseMax(id);
  return max !== null && minutes > 0 && km / (minutes / 60) <= max;
}

/** Allure en min/km (course, marche) ou vitesse en km/h (vélo, natation, rameur) */
export function allure(id: string, minutes: number, km: number | null): { type: 'allure' | 'vitesse'; valeur: number } | null {
  if (!km || km <= 0 || !minutes) return null;
  if (['course', 'marche', 'randonnee', 'tapis_course', 'tapis_marche'].includes(id)) return { type: 'allure', valeur: minutes / km };
  return { type: 'vitesse', valeur: km / (minutes / 60) };
}
