// Types de la nutrition (base d'aliments générée par scripts/nutrition.py)

export const CATEGORIES = [
  'maroc', 'cereales', 'feculents', 'legumineuses', 'viandes', 'poissons', 'oeufs', 'laitiers',
  'graisses', 'fruits', 'fruits_secs', 'legumes', 'sucre', 'boissons', 'rapide'
] as const;
export type Categorie = (typeof CATEGORIES)[number];

/** Valeurs pour 100 g : [kcal, protéines, glucides, lipides, fibres] */
export type Valeurs = [number, number, number, number, number];

export interface Aliment {
  id: string;
  c: Categorie;
  /** noms [fr, en, ar] */
  n: [string, string, string];
  v: Valeurs;
  /** portions : [clé, grammes] */
  u: [string, number][];
  /** source : « c » = Ciqual, « r » = recette type estimée */
  s: 'c' | 'r';
  /** code Ciqual */
  q?: string;
}

export const REPAS = ['matin', 'midi', 'gouter', 'soir'] as const;
export type Repas = (typeof REPAS)[number];

/** Ligne du journal (xs_repas) */
export interface LigneRepas {
  id: number;
  date: string;
  repas: Repas;
  aliment: string | null;
  perso_id: string | null;
  nom: string;
  quantite_g: number;
  portion: string | null;
  nb: number | null;
  kcal: number;
  proteines: number;
  glucides: number;
  lipides: number;
  fibres: number;
}

export interface AlimentPerso {
  id: string;
  nom: string;
  kcal: number;
  proteines: number;
  glucides: number;
  lipides: number;
  fibres: number;
  portion_g: number | null;
}

export interface ReglagesNutrition {
  kcal: number | null;
  proteines: number | null;
  glucides: number | null;
  lipides: number | null;
  eau_verres: number | null;
  ramadan: boolean;
}

export interface Objectifs { kcal: number; proteines: number; glucides: number; lipides: number; eau_verres: number }
export interface Totaux { kcal: number; proteines: number; glucides: number; lipides: number; fibres: number }
