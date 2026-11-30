// « Mes données » : fichier complet (JSON) et tableaux pour Excel (CSV ; séparateur « ; », accents conservés)
import { supabase } from './supabase';

export type Export = Record<string, unknown> & { genere_le?: string };
type Ligne = Record<string, unknown>;

export async function lireExport(): Promise<Export> {
  const { data, error } = await supabase.rpc('xs_export');
  if (error) throw error;
  return data as Export;
}

/** Une cellule CSV : guillemets si nécessaire, nombres avec la virgule française */
export function cellule(v: unknown): string {
  if (v === null || v === undefined) return '';
  let s: string;
  if (typeof v === 'number') s = String(v).replace('.', ',');
  else if (typeof v === 'boolean') s = v ? 'oui' : 'non';
  else if (typeof v === 'object') s = JSON.stringify(v);
  else s = String(v);
  // Évite qu'Excel interprète une cellule comme une formule
  if (/^[=+\-@\t\r]/.test(s) && typeof v !== 'number') s = "'" + s;
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Tableau CSV (avec BOM pour qu'Excel lise les accents) */
export function versCsv(lignes: Ligne[], colonnes: [string, string][]): string {
  const tete = colonnes.map(([, titre]) => cellule(titre)).join(';');
  const corps = lignes.map(l => colonnes.map(([cle]) => cellule(l[cle])).join(';'));
  return '﻿' + [tete, ...corps].join('\r\n') + '\r\n';
}

/** Tableaux proposés au téléchargement : [rubrique de l'export, colonnes] */
export const TABLEAUX: Record<string, [string, string][]> = {
  seances: [['debut', 'Début'], ['nom', 'Séance'], ['duree_s', 'Durée (s)'], ['nb_series', 'Séries'], ['volume', 'Volume (kg)'], ['ressenti', 'Ressenti (1-5)'], ['note', 'Note']],
  series: [['date', 'Date'], ['exercice', 'Exercice'], ['num', 'N° série'], ['reps', 'Répétitions'], ['kg', 'Charge (kg)'], ['duree_s', 'Durée (s)'], ['distance_km', 'Distance (km)'], ['record', 'Record']],
  pesees: [['date', 'Date'], ['poids', 'Poids (kg)']],
  mensurations: [['date', 'Date'], ['tour_taille', 'Tour de taille'], ['hanches', 'Hanches'], ['poitrine', 'Poitrine'], ['bras', 'Bras'], ['cuisse', 'Cuisse'], ['mollet', 'Mollet'], ['cou', 'Cou'], ['masse_grasse', 'Masse grasse (%)']],
  repas: [['date', 'Date'], ['repas', 'Repas'], ['nom', 'Aliment'], ['quantite_g', 'Quantité (g)'], ['kcal', 'kcal'], ['proteines', 'Protéines (g)'], ['glucides', 'Glucides (g)'], ['lipides', 'Lipides (g)'], ['fibres', 'Fibres (g)']],
  activites: [['date', 'Date'], ['type', 'Activité'], ['duree_min', 'Durée (min)'], ['distance_km', 'Distance (km)'], ['intensite', 'Intensité'], ['kcal', 'kcal'], ['note', 'Note']]
};

export function tableau(ex: Export, rubrique: keyof typeof TABLEAUX): string {
  const lignes = ((ex[rubrique] as Ligne[] | undefined) || []).slice()
    .sort((a, b) => String(a.date ?? a.debut ?? '').localeCompare(String(b.date ?? b.debut ?? '')));
  return versCsv(lignes, TABLEAUX[rubrique]);
}

export const nbLignes = (ex: Export | null, rubrique: string) => (Array.isArray(ex?.[rubrique]) ? (ex![rubrique] as unknown[]).length : 0);

/** Fait télécharger un fichier au navigateur */
export function telecharger(nom: string, contenu: string, type: string) {
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
