// Lecture et écriture du cardio et de la motivation dans Supabase
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/session';
import { num } from '../lib/progres';
import type { Intensite } from './activites';
import type { BadgeCatalogue, Progression } from './niveaux';

export interface ActiviteFaite { id: number; date: string; type: string; duree_min: number; distance_km: number | null; intensite: Intensite; kcal: number; note: string | null }
export interface LigneClassement { rang: number; nom: string; points: number; seances: number; moi: boolean }

const cache = new Map<string, unknown>();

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

/** Progression complète ; la base attribue au passage les badges nouvellement mérités */
export function useProgression() {
  return useCharge<Progression>('progression', async () => {
    const { data, error } = await supabase.rpc('xs_progression');
    if (error) throw error;
    return data as Progression;
  });
}

export async function lireProgression(): Promise<Progression> {
  const { data, error } = await supabase.rpc('xs_progression');
  if (error) throw error;
  return data as Progression;
}

export function useCatalogueBadges() {
  return useCharge<BadgeCatalogue[]>('badges_catalogue', async () => {
    const { data, error } = await supabase.from('xs_badges_catalogue').select('*').order('ordre');
    if (error) throw error;
    return (data || []).map(b => ({ id: String(b.id), metrique: String(b.metrique), seuil: Number(b.seuil), points: Number(b.points), ordre: Number(b.ordre) }));
  });
}

export function useActivites(depuis: string) {
  return useCharge<ActiviteFaite[]>(`activites:${depuis}`, async () => {
    const { data, error } = await supabase.from('xs_activites').select('*').gte('date', depuis).order('date', { ascending: false }).order('id', { ascending: false }).limit(500);
    if (error) throw error;
    return (data || []).map(a => ({
      id: Number(a.id), date: String(a.date), type: String(a.type), duree_min: Number(a.duree_min), distance_km: num(a.distance_km),
      intensite: a.intensite as Intensite, kcal: num(a.kcal) ?? 0, note: (a.note as string) ?? null
    }));
  });
}

export function useClassement(periode: 'mois' | 'total', actif: boolean) {
  return useCharge<LigneClassement[] | null>(`classement:${periode}:${actif}`, async () => {
    if (!actif) return null;
    const { data, error } = await supabase.rpc('xs_classement', { p_periode: periode });
    if (error) throw error;
    return data as LigneClassement[];
  });
}

export async function ajouterActivite(a: { date: string; type: string; duree_min: number; distance_km: number | null; intensite: Intensite; kcal: number; note?: string }): Promise<void> {
  const { error } = await supabase.rpc('xs_ajouter_activite', { p: a });
  if (error) throw error;
  signalerProgres();
}

export async function supprimerActivite(id: number): Promise<void> {
  const { error } = await supabase.rpc('xs_supprimer_activite', { p_id: id });
  if (error) throw error;
}

export async function majObjectifsSemaine(o: Partial<Record<'seances' | 'cardio_min' | 'jours_nutrition' | 'jours_eau', number | null>>): Promise<void> {
  const { error } = await supabase.rpc('xs_maj_objectifs_semaine', { p: o });
  if (error) throw error;
}

export async function participerClassement(oui: boolean): Promise<void> {
  const { error } = await supabase.rpc('xs_participer_classement', { p_oui: oui });
  if (error) throw error;
}

export async function badgesVus(): Promise<void> {
  const { error } = await supabase.rpc('xs_badges_vus');
  if (error) throw error;
}

/** Après une action (séance, pesée, repas…) : demande de vérifier les nouveaux badges */
export function signalerProgres() {
  window.dispatchEvent(new Event('xs-progres'));
}
