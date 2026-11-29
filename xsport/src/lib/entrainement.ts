// Calculs de l'entraînement (sans réseau : testés dans entrainement.test.ts)
import type { Exercice, Groupe, Materiel, Mesure, Textes } from '../exercices/catalogue';

/** Une série telle qu'enregistrée dans xs_series */
export interface SerieBase { reps: number | null; kg: number | null; duree_s: number | null; distance_km: number | null }
export interface LigneSerie extends SerieBase { seance_id: string; exercice: string; num: number; date: string; record: boolean }

export interface Seance {
  id: string;
  programme_id: string | null;
  jour: number | null;
  nom: string;
  debut: string;
  fin: string;
  duree_s: number;
  volume: number;
  nb_series: number;
  ressenti: number | null;
  note: string | null;
}

/** Premier nombre d'une cible (« 8-12 » → 8) */
export function premierNombre(s: string | number | null | undefined): number | null {
  const m = /\d+([.,]\d+)?/.exec(String(s ?? ''));
  return m ? Number(m[0].replace(',', '.')) : null;
}

/** Durée lisible : 75 → « 1:15 » ; 3725 → « 1:02:05 » */
export function chrono(secondes: number): string {
  const s = Math.max(0, Math.floor(secondes));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const p = (x: number) => String(x).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(r)}` : `${m}:${p(r)}`;
}

/** Volume soulevé (kg × répétitions) */
export function volume(series: SerieBase[]): number {
  return Math.round(series.reduce((t, s) => t + (s.reps || 0) * (s.kg || 0), 0) * 10) / 10;
}

/** Valeur comparée pour les records, selon ce qu'on mesure */
export function valeurRecord(s: SerieBase, mesure: Mesure): number {
  if (mesure === 'charge') return s.kg || 0;
  if (mesure === 'reps') return s.kg ? 0 : s.reps || 0;
  if (mesure === 'duree') return s.duree_s || 0;
  return s.distance_km || 0;
}

export interface Historique {
  derniere: SerieBase[];
  date: string | null;
  meilleur: number;
}

/** Historique par exercice : séries de la dernière séance et meilleure valeur */
export function historiqueParExercice(lignes: LigneSerie[], mesure: (ex: string) => Mesure): Record<string, Historique> {
  const res: Record<string, Historique> = {};
  const triees = [...lignes].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.num - b.num));
  const derniereSeance: Record<string, string> = {};
  for (const l of triees) {
    const h = (res[l.exercice] ??= { derniere: [], date: null, meilleur: 0 });
    h.meilleur = Math.max(h.meilleur, valeurRecord(l, mesure(l.exercice)));
    if (!derniereSeance[l.exercice]) {
      derniereSeance[l.exercice] = l.seance_id;
      h.date = l.date;
    }
    if (derniereSeance[l.exercice] === l.seance_id) h.derniere.push({ reps: l.reps, kg: l.kg, duree_s: l.duree_s, distance_km: l.distance_km });
  }
  return res;
}

/** Une série bat-elle le record ? (jamais à la toute première fois) */
export function battRecord(s: SerieBase, mesure: Mesure, h: Historique | undefined, dejaCetteSeance = 0): boolean {
  if (!h || h.meilleur <= 0) return false;
  const v = valeurRecord(s, mesure);
  return v > h.meilleur && v > dejaCetteSeance;
}

/** Lundi de la semaine d'une date */
export function lundi(d = new Date()): Date {
  const j = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const decalage = (j.getDay() + 6) % 7;
  j.setDate(j.getDate() - decalage);
  return j;
}

export function resumeSemaine(seances: Seance[], aujourdhui = new Date()) {
  const debut = lundi(aujourdhui).getTime();
  const semaine = seances.filter(s => new Date(s.debut).getTime() >= debut);
  return {
    nombre: semaine.length,
    duree_s: semaine.reduce((t, s) => t + s.duree_s, 0),
    volume: Math.round(semaine.reduce((t, s) => t + Number(s.volume || 0), 0))
  };
}

/** Jour du programme à faire ensuite : celui qui suit la dernière séance faite avec ce programme */
export function prochainJour(programmeId: string, nbJours: number, seances: Seance[]): number {
  const derniere = seances
    .filter(s => s.programme_id === programmeId && s.jour !== null)
    .sort((a, b) => (a.debut < b.debut ? 1 : -1))[0];
  if (!derniere || derniere.jour === null) return 0;
  return (derniere.jour + 1) % Math.max(1, nbJours);
}

/** « é » → « e », minuscules : pour la recherche */
export function normaliser(s: string): string {
  return s.normalize('NFD').replace(/[̀-ًͯ-ْ]/g, '').toLowerCase().trim();
}

export interface FiltreExercices { recherche?: string; groupe?: Groupe | ''; materiel?: Materiel | ''; favoris?: Set<string> | null }

export function filtrerExercices(liste: Exercice[], textes: Textes | null, f: FiltreExercices): Exercice[] {
  const q = normaliser(f.recherche || '');
  return liste.filter(e => {
    if (f.groupe && e.groupe !== f.groupe) return false;
    if (f.materiel && e.materiel !== f.materiel) return false;
    if (f.favoris && !f.favoris.has(e.id)) return false;
    if (!q) return true;
    const nom = normaliser(textes?.[e.id]?.[0] || '');
    return nom.includes(q) || e.id.replace(/_/g, ' ').includes(q);
  });
}

/** Date AAAA-MM-JJ d'un horodatage, en heure locale */
export function jourDe(iso: string): string {
  const d = new Date(iso);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Identifiant unique de séance (créé sur le téléphone : renvoyer la même séance ne crée pas de doublon) */
export function nouvelId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}
