// Séance en cours : gardée dans le téléphone (localStorage) jusqu'à l'enregistrement,
// pour ne rien perdre si l'application se ferme ou si le réseau coupe pendant l'entraînement.
import { useSyncExternalStore } from 'react';
import { PAR_ID, type Mesure } from '../exercices/catalogue';
import type { ExoProgramme } from '../exercices/modeles';
import { nouvelId, premierNombre, type Historique, type SerieBase } from './entrainement';
import { lireNombre } from './utils';

/** Valeurs saisies telles quelles (texte), pour accepter « 22,5 » */
export interface SerieEnCours { kg: string; reps: string; duree: string; distance: string; fait: boolean; record?: boolean }
export interface ExoEnCours { ex: string; cible: string; repos: number; series: SerieEnCours[] }
export interface SeanceEnCours {
  id: string;
  uid: string;
  nom: string;
  programme_id: string | null;
  jour: number | null;
  debut: string;
  exos: ExoEnCours[];
  reposFin: number | null;
  reposDuree: number;
}

const CLE = 'xs-seance';
const REPOS_DEFAUT = 90;

function lire(): SeanceEnCours | null {
  try {
    const v = localStorage.getItem(CLE);
    return v ? (JSON.parse(v) as SeanceEnCours) : null;
  } catch {
    return null;
  }
}

let etat: SeanceEnCours | null = lire();
const abonnes = new Set<() => void>();

function publier(s: SeanceEnCours | null) {
  etat = s;
  try {
    if (s) localStorage.setItem(CLE, JSON.stringify(s));
    else localStorage.removeItem(CLE);
  } catch {
    /* stockage plein ou indisponible : la séance reste en mémoire */
  }
  abonnes.forEach(f => f());
}

// Une autre fenêtre de l'application modifie la séance
if (typeof window !== 'undefined') {
  window.addEventListener('storage', e => {
    if (e.key === CLE) {
      etat = lire();
      abonnes.forEach(f => f());
    }
  });
}

export function useSeanceEnCours(uid: string | undefined): SeanceEnCours | null {
  const s = useSyncExternalStore(
    f => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => etat
  );
  return s && uid && s.uid === uid ? s : null;
}

export const seanceActuelle = () => etat;
export const demarrer = (s: SeanceEnCours) => publier(s);
export const abandonner = () => publier(null);
export function modifier(f: (s: SeanceEnCours) => SeanceEnCours) {
  if (etat) publier(f(etat));
}

const mesureDe = (ex: string): Mesure => PAR_ID[ex]?.mesure ?? 'charge';
const texte = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n));

/** Séries pré-remplies : la cible du programme, et la charge de la dernière fois */
export function seriesInitiales(ex: string, nb: number, cible: string, h?: Historique): SerieEnCours[] {
  const m = mesureDe(ex);
  const objectif = premierNombre(cible);
  return Array.from({ length: Math.max(1, nb) }, (_, i) => {
    const avant = h?.derniere[i] ?? h?.derniere[h.derniere.length - 1];
    return {
      kg: m === 'charge' ? texte(avant?.kg) : '',
      reps: m === 'charge' || m === 'reps' ? texte(objectif ?? avant?.reps) : '',
      duree: m === 'duree' ? texte(objectif ?? avant?.duree_s) : m === 'cardio' ? texte(objectif ?? (avant?.duree_s ? Math.round(avant.duree_s / 60) : null)) : '',
      distance: m === 'cardio' ? texte(avant?.distance_km) : '',
      fait: false
    };
  });
}

export function exoDepuisProgramme(x: ExoProgramme, h?: Historique): ExoEnCours {
  return { ex: x.ex, cible: x.reps, repos: x.repos || 0, series: seriesInitiales(x.ex, x.series, x.reps, h) };
}

export function exoLibre(ex: string, h?: Historique): ExoEnCours {
  const m = mesureDe(ex);
  const cible = m === 'duree' ? '30' : m === 'cardio' ? '15' : '';
  return { ex, cible, repos: m === 'cardio' ? 0 : REPOS_DEFAUT, series: seriesInitiales(ex, m === 'cardio' ? 1 : 3, cible, h) };
}

export function nouvelleSeance(uid: string, nom: string, exos: ExoEnCours[], programme_id: string | null = null, jour: number | null = null): SeanceEnCours {
  return { id: nouvelId(), uid, nom, programme_id, jour, debut: new Date().toISOString(), exos, reposFin: null, reposDuree: 0 };
}

/** Série saisie → valeurs numériques (cardio : minutes → secondes) */
export function serieVersBase(ex: string, s: SerieEnCours): SerieBase {
  const m = mesureDe(ex);
  const n = (v: string) => {
    const x = lireNombre(v);
    return x === null || isNaN(x) ? null : x;
  };
  const duree = n(s.duree);
  return {
    kg: m === 'charge' ? n(s.kg) : null,
    reps: m === 'charge' || m === 'reps' ? (n(s.reps) === null ? null : Math.round(n(s.reps)!)) : null,
    duree_s: m === 'duree' ? (duree === null ? null : Math.round(duree)) : m === 'cardio' ? (duree === null ? null : Math.round(duree * 60)) : null,
    distance_km: m === 'cardio' ? n(s.distance) : null
  };
}

/** Données envoyées à xs_enregistrer_seance : seulement les séries cochées */
export function versEnvoi(s: SeanceEnCours, fin: Date, ressenti: number | null, note: string) {
  return {
    id: s.id,
    nom: s.nom,
    programme_id: s.programme_id,
    jour: s.jour,
    debut: s.debut,
    fin: fin.toISOString(),
    ressenti,
    note,
    exos: s.exos
      .map(e => ({ ex: e.ex, series: e.series.filter(x => x.fait).map(x => serieVersBase(e.ex, x)) }))
      .filter(e => e.series.length)
  };
}

export function seriesFaites(s: SeanceEnCours): number {
  return s.exos.reduce((t, e) => t + e.series.filter(x => x.fait).length, 0);
}
