// Lecture et écriture de la nutrition dans Supabase
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/session';
import { num } from '../lib/progres';
import type { AlimentPerso, LigneRepas, ReglagesNutrition, Repas } from './types';

/** Prévient l'application qu'un progrès a eu lieu (vérification des badges) */
const progres = () => window.dispatchEvent(new Event('xs-progres'));

const cache = new Map<string, unknown>();

/** Petit chargeur générique avec cache par utilisateur */
function useCharge<T>(cle: string, lire: () => Promise<T>) {
  const { session } = useSession();
  const uid = session?.user.id || '';
  const k = `${uid}:${cle}`;
  const [donnees, setDonnees] = useState<T | null>(() => (cache.get(k) as T | undefined) ?? null);
  const [erreur, setErreur] = useState<string | null>(null);
  const charger = useCallback(async () => {
    if (!uid) return;
    setErreur(null);
    try {
      const d = await lire();
      cache.set(k, d);
      setDonnees(d);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, k]);
  useEffect(() => {
    setDonnees((cache.get(k) as T | undefined) ?? null);
    charger();
  }, [k, charger]);
  return { donnees, erreur, charger };
}

const versLigne = (l: Record<string, unknown>): LigneRepas => ({
  id: Number(l.id), date: String(l.date), repas: l.repas as Repas, aliment: (l.aliment as string) ?? null, perso_id: (l.perso_id as string) ?? null,
  nom: String(l.nom), quantite_g: num(l.quantite_g) ?? 0, portion: (l.portion as string) ?? null, nb: num(l.nb),
  kcal: num(l.kcal) ?? 0, proteines: num(l.proteines) ?? 0, glucides: num(l.glucides) ?? 0, lipides: num(l.lipides) ?? 0, fibres: num(l.fibres) ?? 0
});

/** Journal depuis une date (AAAA-MM-JJ) */
export function useJournal(depuis: string) {
  return useCharge<LigneRepas[]>(`repas:${depuis}`, async () => {
    const { data, error } = await supabase.from('xs_repas').select('*').gte('date', depuis).order('date').order('id').limit(3000);
    if (error) throw error;
    return (data || []).map(l => versLigne(l as Record<string, unknown>));
  });
}

export function useEau(depuis: string) {
  return useCharge<Record<string, number>>(`eau:${depuis}`, async () => {
    const { data, error } = await supabase.from('xs_eau').select('date,verres').gte('date', depuis);
    if (error) throw error;
    return Object.fromEntries((data || []).map(l => [String(l.date), Number(l.verres)]));
  });
}

export function useReglagesNutrition() {
  return useCharge<ReglagesNutrition | null>('reglages_nutrition', async () => {
    const { data, error } = await supabase.from('xs_nutrition_reglages').select('*').maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
    return { kcal: n(data.kcal), proteines: n(data.proteines), glucides: n(data.glucides), lipides: n(data.lipides), eau_verres: n(data.eau_verres), ramadan: !!data.ramadan };
  });
}

export function useAlimentsPerso() {
  return useCharge<AlimentPerso[]>('aliments_perso', async () => {
    const { data, error } = await supabase.from('xs_aliments_perso').select('*').order('nom').limit(300);
    if (error) throw error;
    return (data || []).map(a => ({
      id: String(a.id), nom: String(a.nom), kcal: num(a.kcal) ?? 0, proteines: num(a.proteines) ?? 0, glucides: num(a.glucides) ?? 0,
      lipides: num(a.lipides) ?? 0, fibres: num(a.fibres) ?? 0, portion_g: num(a.portion_g)
    }));
  });
}

export function useAlimentsFavoris() {
  return useCharge<string[]>('aliments_favoris', async () => {
    const { data, error } = await supabase.from('xs_aliments_favoris').select('aliment').limit(300);
    if (error) throw error;
    return (data || []).map(f => String(f.aliment));
  });
}

export interface NouvelleLigne {
  date: string; repas: Repas; aliment?: string | null; perso_id?: string | null; nom: string; quantite_g: number;
  portion?: string | null; nb?: number | null; kcal: number; proteines: number; glucides: number; lipides: number; fibres: number;
}

export async function ajouterRepas(lignes: NouvelleLigne[]): Promise<void> {
  const { error } = await supabase.rpc('xs_ajouter_repas', { p: lignes });
  if (error) throw error;
  progres();
}

export async function supprimerRepas(id: number): Promise<void> {
  const { error } = await supabase.rpc('xs_supprimer_repas', { p_id: id });
  if (error) throw error;
}

export async function majEau(date: string, verres: number): Promise<void> {
  const { error } = await supabase.rpc('xs_eau_jour', { p_date: date, p_verres: verres });
  if (error) throw error;
  progres();
}

export async function sauverAlimentPerso(a: Partial<AlimentPerso> & { nom: string; kcal: number }): Promise<string> {
  const { data, error } = await supabase.rpc('xs_sauver_aliment_perso', { p: a });
  if (error) throw error;
  return String(data);
}

export async function supprimerAlimentPerso(id: string): Promise<void> {
  const { error } = await supabase.rpc('xs_supprimer_aliment_perso', { p_id: id });
  if (error) throw error;
}

export async function basculerAlimentFavori(id: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('xs_basculer_aliment_favori', { p_aliment: id });
  if (error) throw error;
  return !!data;
}

export async function enregistrerReglages(r: ReglagesNutrition): Promise<void> {
  const { error } = await supabase.rpc('xs_reglages_nutrition', { p: r });
  if (error) throw error;
}
