// Calculs nutritionnels (testés dans calculs.test.ts)
import type { Niveau, Objectif } from '../lib/types';
import { normaliser } from '../lib/entrainement';
import type { Aliment, LigneRepas, Objectifs, ReglagesNutrition, Repas, Totaux, Valeurs } from './types';

/** Valeurs pour une quantité en grammes, arrondies */
export function pourQuantite(v: Valeurs, grammes: number): Totaux {
  const r = (x: number, d = 1) => Math.round((x * grammes) / 100 * 10 ** d) / 10 ** d;
  return { kcal: r(v[0], 0), proteines: r(v[1]), glucides: r(v[2]), lipides: r(v[3]), fibres: r(v[4]) };
}

export function totaux(lignes: Pick<LigneRepas, 'kcal' | 'proteines' | 'glucides' | 'lipides' | 'fibres'>[]): Totaux {
  const t = lignes.reduce((a, l) => ({
    kcal: a.kcal + Number(l.kcal), proteines: a.proteines + Number(l.proteines), glucides: a.glucides + Number(l.glucides),
    lipides: a.lipides + Number(l.lipides), fibres: a.fibres + Number(l.fibres)
  }), { kcal: 0, proteines: 0, glucides: 0, lipides: 0, fibres: 0 });
  const r = (x: number) => Math.round(x * 10) / 10;
  return { kcal: Math.round(t.kcal), proteines: r(t.proteines), glucides: r(t.glucides), lipides: r(t.lipides), fibres: r(t.fibres) };
}

/** Métabolisme de base (Mifflin-St Jeor) */
export function metabolismeBase(sexe: 'F' | 'H', poids: number, tailleCm: number, age: number): number {
  return 10 * poids + 6.25 * tailleCm - 5 * age + (sexe === 'H' ? 5 : -161);
}

/** Activité : on suppose un adhérent qui s'entraîne ; le niveau indique la fréquence probable */
const ACTIVITE: Record<Niveau, number> = { debutant: 1.375, intermediaire: 1.55, avance: 1.725 };
const AJUSTEMENT: Record<Objectif, number> = {
  perte_poids: -0.15, prise_masse: 0.1, force: 0.05, endurance: 0, raffermir: -0.1, maintien: 0, condition: 0
};
const PROTEINES_PAR_KG: Record<Objectif, number> = {
  perte_poids: 1.8, prise_masse: 1.8, force: 1.8, endurance: 1.4, raffermir: 1.6, maintien: 1.2, condition: 1.4
};

export interface DonneesProfil { sexe: 'F' | 'H' | null; poids: number | null; taille: number | null; age: number | null; objectif: Objectif | null; niveau: Niveau | null }

/** Objectifs estimés ; null si le profil ne permet pas le calcul */
export function objectifsEstimes(d: DonneesProfil): Objectifs | null {
  if (!d.sexe || !d.poids || !d.taille || d.age === null || d.age < 14) return null;
  const objectif = d.objectif ?? 'maintien';
  const besoin = metabolismeBase(d.sexe, d.poids, d.taille, d.age) * ACTIVITE[d.niveau ?? 'debutant'];
  const minimum = d.sexe === 'H' ? 1500 : 1200;
  const kcal = Math.max(minimum, Math.round((besoin * (1 + AJUSTEMENT[objectif])) / 10) * 10);
  const proteines = Math.round(d.poids * PROTEINES_PAR_KG[objectif]);
  const lipides = Math.round((kcal * 0.3) / 9);
  const glucides = Math.max(50, Math.round((kcal - proteines * 4 - lipides * 9) / 4));
  const eau_verres = Math.min(16, Math.max(6, Math.round((d.poids * 35) / 250)));
  return { kcal, proteines, glucides, lipides, eau_verres };
}

/** Objectifs finaux : valeurs choisies par l'adhérent, sinon l'estimation */
export function objectifsFinaux(estimes: Objectifs | null, r: ReglagesNutrition | null): Objectifs | null {
  const base = estimes ?? (r?.kcal ? { kcal: r.kcal, proteines: 0, glucides: 0, lipides: 0, eau_verres: 8 } : null);
  if (!base) return null;
  const o = {
    kcal: r?.kcal ?? base.kcal,
    proteines: r?.proteines ?? base.proteines,
    lipides: r?.lipides ?? base.lipides,
    glucides: r?.glucides ?? base.glucides,
    eau_verres: r?.eau_verres ?? base.eau_verres
  };
  // Si seules les calories ont été changées, on garde les mêmes proportions
  if (r?.kcal && estimes && !r.proteines && !r.glucides && !r.lipides) {
    const k = r.kcal / estimes.kcal;
    o.proteines = Math.round(estimes.proteines * k);
    o.glucides = Math.round(estimes.glucides * k);
    o.lipides = Math.round(estimes.lipides * k);
  }
  return o;
}

/** Ordre et nom des repas (mode Ramadan : Ftour, Dîner, Shour) */
export function ordreRepas(ramadan: boolean): Repas[] {
  return ramadan ? ['midi', 'soir', 'matin', 'gouter'] : ['matin', 'midi', 'gouter', 'soir'];
}

/** Repas proposé selon l'heure */
export function repasDeLHeure(heure: number, ramadan: boolean): Repas {
  if (ramadan) return heure >= 2 && heure < 6 ? 'matin' : heure >= 6 && heure < 21 ? 'midi' : 'soir';
  if (heure < 11) return 'matin';
  if (heure < 15) return 'midi';
  if (heure < 18) return 'gouter';
  return 'soir';
}

export function nomAliment(a: Aliment, langue: 'fr' | 'en' | 'ar'): string {
  return a.n[langue === 'fr' ? 0 : langue === 'en' ? 1 : 2];
}

/** Recherche dans les trois langues, sans accents */
export function chercherAliments(liste: Aliment[], q: string): Aliment[] {
  const n = normaliser(q);
  if (!n) return liste;
  const mots = n.split(/\s+/);
  return liste
    .map(a => {
      const noms = a.n.map(normaliser);
      const ok = mots.every(m => noms.some(x => x.includes(m)));
      const debut = noms.some(x => x.startsWith(mots[0]));
      return { a, score: ok ? (debut ? 2 : 1) : 0 };
    })
    .filter(x => x.score)
    .sort((x, y) => y.score - x.score)
    .map(x => x.a);
}

/** Aliments récents (les plus souvent mangés ces 30 derniers jours, puis les plus récents) */
export function recents(lignes: LigneRepas[], max = 20): string[] {
  const compte = new Map<string, { n: number; dernier: string }>();
  for (const l of lignes) {
    const cle = l.aliment ?? (l.perso_id ? `perso:${l.perso_id}` : null);
    if (!cle) continue;
    const c = compte.get(cle) ?? { n: 0, dernier: '' };
    c.n += 1;
    if (l.date > c.dernier) c.dernier = l.date;
    compte.set(cle, c);
  }
  return [...compte.entries()]
    .sort((a, b) => b[1].n - a[1].n || (a[1].dernier < b[1].dernier ? 1 : -1))
    .slice(0, max)
    .map(([k]) => k);
}

/** Jours d'une semaine (lundi → dimanche) en AAAA-MM-JJ */
export function joursSemaine(lundi: Date): string[] {
  const p = (x: number) => String(x).padStart(2, '0');
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() + i);
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  });
}
