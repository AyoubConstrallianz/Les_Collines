// Niveaux, badges et objectifs de la semaine (affichage ; les calculs officiels sont faits par la base)

export const NIVEAUX = [
  { id: 'bronze', min: 0, couleur: '#C98A4B' },
  { id: 'argent', min: 250, couleur: '#B8C0C8' },
  { id: 'or', min: 750, couleur: '#E8C547' },
  { id: 'platine', min: 2000, couleur: '#7FD1D9' },
  { id: 'elite', min: 5000, couleur: '#D9E519' }
] as const;
export type NiveauId = (typeof NIVEAUX)[number]['id'];

/** Niveau atteint et progression vers le suivant (0 → 1) */
export function niveauDe(points: number) {
  let i = 0;
  while (i + 1 < NIVEAUX.length && points >= NIVEAUX[i + 1].min) i++;
  const actuel = NIVEAUX[i];
  const suivant = NIVEAUX[i + 1] ?? null;
  const part = suivant ? (points - actuel.min) / (suivant.min - actuel.min) : 1;
  return { actuel, suivant, part: Math.min(1, Math.max(0, part)), reste: suivant ? suivant.min - points : 0 };
}

/** Icône par famille de badge (le préfixe de l'identifiant) */
const ICONES: [RegExp, string][] = [
  [/^profil/, '👤'], [/seance|^mois/, '🏋️'], [/programme/, '📋'], [/record/, '🏆'], [/tonne/, '💪'],
  [/^semaines/, '🔥'], [/^cardio/, '❤️'], [/^distance/, '🏃'], [/touche/, '🧭'], [/^nutrition/, '🥗'],
  [/^eau/, '💧'], [/pesee/, '⚖️'], [/mesures/, '📏'], [/photo/, '📸'], [/objectif_poids/, '🎯']
];
export function iconeBadge(id: string): string {
  return ICONES.find(([r]) => r.test(id))?.[1] ?? '⭐';
}

export interface BadgeCatalogue { id: string; metrique: string; seuil: number; points: number; ordre: number }
export interface BadgeObtenu { id: string; obtenu_le: string; vu: boolean }
export type Stats = Record<string, number>;

export interface Progression {
  stats: Stats;
  objectifs: { seances: number; cardio_min: number; jours_nutrition: number; jours_eau: number; personnalises: boolean; coach?: string | null };
  badges: BadgeObtenu[];
  points: number;
  points_mois: number;
  classement: boolean;
}

/** Badges avec leur état : obtenu (date) ou progression vers le seuil */
export function etatBadges(catalogue: BadgeCatalogue[], p: Progression | null) {
  const obtenus = new Map((p?.badges ?? []).map(b => [b.id, b]));
  return [...catalogue].sort((a, b) => a.ordre - b.ordre).map(c => {
    const o = obtenus.get(c.id);
    const valeur = Number(p?.stats?.[c.metrique] ?? 0);
    return { ...c, obtenu: o ?? null, valeur, part: o ? 1 : Math.min(1, valeur / Number(c.seuil)) };
  });
}

/** Objectifs de la semaine : [clé, fait, objectif] */
export function objectifsSemaine(p: Progression) {
  const s = p.stats;
  return [
    ['seances', Number(s.semaine_seances ?? 0), p.objectifs.seances],
    ['cardio_min', Number(s.semaine_cardio_min ?? 0), p.objectifs.cardio_min],
    ['jours_nutrition', Number(s.semaine_jours_nutrition ?? 0), p.objectifs.jours_nutrition],
    ['jours_eau', Number(s.semaine_jours_eau ?? 0), p.objectifs.jours_eau]
  ] as const;
}

/** Défi du mois : nombre de séances (objectif de la semaine × 4) */
export function defiDuMois(p: Progression) {
  const cible = Math.max(4, p.objectifs.seances * 4);
  const fait = Number(p.stats.mois_seances ?? 0);
  return { cible, fait, part: Math.min(1, fait / cible), reussi: fait >= cible };
}
