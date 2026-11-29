// Calculs du suivi corporel (sans accès réseau : testés dans progres.test.ts)
import { dateLocale } from './utils';

export interface Pesee { id: number; date: string; poids: number }

export const MESURES = ['tour_taille', 'hanches', 'poitrine', 'bras', 'cuisse', 'mollet', 'cou', 'masse_grasse'] as const;
export type Mesure = (typeof MESURES)[number];
export type Mensuration = { id: number; date: string } & Record<Mesure, number | null>;

export const ANGLES = ['face', 'profil', 'dos'] as const;
export type Angle = (typeof ANGLES)[number];
export interface PhotoProgres { id: number; date: string; angle: Angle; path: string }

export type Periode = '1m' | '3m' | '1a' | 'tout';
export type CategorieImc = 'maigreur' | 'normal' | 'surpoids' | 'obesite';

const p2 = (x: number) => String(x).padStart(2, '0');

/** Date du jour de l'appareil au format AAAA-MM-JJ */
export function aujourdhuiIso(d = new Date()): string {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}

/** Valeur numérique venant de la base (numeric peut arriver en texte) */
export function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return isFinite(n) ? n : null;
}

export const arrondi1 = (n: number) => Math.round(n * 10) / 10;

/** Indice de masse corporelle : poids (kg) / taille (m)² */
export function imc(poids: number | null | undefined, tailleCm: number | null | undefined): number | null {
  if (!poids || !tailleCm || tailleCm < 50) return null;
  const m = tailleCm / 100;
  return arrondi1(poids / (m * m));
}

/** Catégories de l'OMS pour l'adulte */
export function categorieImc(v: number): CategorieImc {
  if (v < 18.5) return 'maigreur';
  if (v < 25) return 'normal';
  if (v < 30) return 'surpoids';
  return 'obesite';
}

/** Position du repère sur l'échelle IMC affichée de 15 à 40 (0 → 1) */
export function positionImc(v: number): number {
  return Math.min(1, Math.max(0, (v - 15) / 25));
}

/** Première date incluse pour une période (null = depuis le début) */
export function debutPeriode(periode: Periode, aujourdhui = new Date()): string | null {
  if (periode === 'tout') return null;
  const d = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate());
  if (periode === '1m') d.setMonth(d.getMonth() - 1);
  else if (periode === '3m') d.setMonth(d.getMonth() - 3);
  else d.setFullYear(d.getFullYear() - 1);
  return aujourdhuiIso(d);
}

export function depuis<T extends { date: string }>(liste: T[], debut: string | null): T[] {
  return debut ? liste.filter(x => x.date >= debut) : liste;
}

export function trierParDate<T extends { date: string }>(liste: T[]): T[] {
  return [...liste].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export interface ResumePoids {
  depart: number | null;
  actuel: number | null;
  variation: number | null;
  min: number | null;
  max: number | null;
  derniere: string | null;
}

/** Résumé des pesées ; le départ est le poids initial du profil s'il existe, sinon la première pesée */
export function resumePoids(pesees: Pesee[], poidsInitial?: number | null): ResumePoids {
  const l = trierParDate(pesees);
  if (!l.length) {
    const d = num(poidsInitial);
    return { depart: d, actuel: null, variation: null, min: null, max: null, derniere: null };
  }
  const valeurs = l.map(p => p.poids);
  const depart = num(poidsInitial) ?? l[0].poids;
  const actuel = l[l.length - 1].poids;
  return {
    depart,
    actuel,
    variation: arrondi1(actuel - depart),
    min: Math.min(...valeurs),
    max: Math.max(...valeurs),
    derniere: l[l.length - 1].date
  };
}

/** Part du chemin parcouru vers le poids cible (0 → 1), que l'objectif soit de perdre ou de prendre */
export function progressionObjectif(depart: number | null, actuel: number | null, cible: number | null | undefined): number | null {
  if (depart === null || actuel === null || cible === null || cible === undefined) return null;
  if (depart === cible) return actuel === cible ? 1 : null;
  return Math.min(1, Math.max(0, (depart - actuel) / (depart - cible)));
}

/** Graduations « rondes » couvrant [min, max] (pas de 0,5 / 1 / 2 / 5 / 10…) */
export function graduations(min: number, max: number, cible = 4): { bas: number; haut: number; pas: number; valeurs: number[] } {
  if (!isFinite(min) || !isFinite(max)) return { bas: 0, haut: 1, pas: 1, valeurs: [0, 1] };
  if (max - min < 1) {
    const centre = (min + max) / 2;
    min = centre - 0.5;
    max = centre + 0.5;
  }
  const brut = (max - min) / cible;
  const puissance = Math.pow(10, Math.floor(Math.log10(brut)));
  const pas = [1, 2, 2.5, 5, 10].map(m => m * puissance).find(p => p >= brut) ?? 10 * puissance;
  const bas = Math.floor(min / pas) * pas;
  const haut = Math.ceil(max / pas) * pas;
  const valeurs: number[] = [];
  for (let v = bas; v <= haut + pas / 1000; v += pas) valeurs.push(Math.round(v * 100) / 100);
  return { bas, haut, pas, valeurs };
}

/** Jours écoulés entre deux dates AAAA-MM-JJ */
export function joursEntre(a: string, b: string): number {
  const da = dateLocale(a);
  const db = dateLocale(b);
  if (!da || !db) return 0;
  return Math.round((db.getTime() - da.getTime()) / 86400000);
}

/** Écart entre deux mensurations, mesure par mesure (seulement celles présentes aux deux dates) */
export function comparer(avant: Mensuration, apres: Mensuration): { mesure: Mesure; avant: number; apres: number; ecart: number }[] {
  const res: { mesure: Mesure; avant: number; apres: number; ecart: number }[] = [];
  for (const m of MESURES) {
    const a = num(avant[m]);
    const b = num(apres[m]);
    if (a !== null && b !== null) res.push({ mesure: m, avant: a, apres: b, ecart: arrondi1(b - a) });
  }
  return res;
}

/** Points d'une mesure dans le temps (dates où elle a été prise) */
export function serie(mensurations: Mensuration[], mesure: Mesure): { date: string; valeur: number }[] {
  return trierParDate(mensurations)
    .map(m => ({ date: m.date, valeur: num(m[mesure]) }))
    .filter((p): p is { date: string; valeur: number } => p.valeur !== null);
}

/** Dernière valeur connue de chaque mesure, avec sa date */
export function dernieresValeurs(mensurations: Mensuration[]): Partial<Record<Mesure, { valeur: number; date: string }>> {
  const res: Partial<Record<Mesure, { valeur: number; date: string }>> = {};
  for (const m of trierParDate(mensurations)) {
    for (const k of MESURES) {
      const v = num(m[k]);
      if (v !== null) res[k] = { valeur: v, date: m.date };
    }
  }
  return res;
}

/** Photos regroupées par date (la plus récente d'abord) */
export function grouperPhotos(photos: PhotoProgres[]): { date: string; angles: Partial<Record<Angle, PhotoProgres>> }[] {
  const parDate = new Map<string, Partial<Record<Angle, PhotoProgres>>>();
  for (const p of photos) {
    const g = parDate.get(p.date) || {};
    g[p.angle] = p;
    parDate.set(p.date, g);
  }
  return [...parDate.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([date, angles]) => ({ date, angles }));
}

/** Pesée du jour ou, à défaut, la plus proche avant cette date (au plus 14 jours avant) */
export function poidsAuJour(pesees: Pesee[], date: string): number | null {
  let meilleur: Pesee | null = null;
  for (const p of pesees) {
    if (p.date <= date && (!meilleur || p.date > meilleur.date)) meilleur = p;
  }
  return meilleur && joursEntre(meilleur.date, date) <= 14 ? meilleur.poids : null;
}

/** « +1,2 » / « −3,4 » (vrai signe moins) ; « 0 » sans signe */
export function signe(n: number, formater: (x: number) => string): string {
  if (n === 0) return formater(0);
  return (n > 0 ? '+' : '−') + formater(Math.abs(n));
}
