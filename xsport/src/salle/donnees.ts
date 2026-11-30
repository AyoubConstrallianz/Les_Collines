// Machines, photos et vidéos des exercices, défis : lecture et écriture dans Supabase
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { supabase } from '../lib/supabase';
import { compresserImage } from '../lib/utils';
import type { Defi } from './salle';

export interface Machine {
  id: string; code: string; nom: string; zone: string | null; description: string | null;
  photo_path: string | null; exercices: string[]; actif: boolean; updated_at?: string;
}
export interface Media { exercice: string; photo_path: string | null; youtube: string | null }
export interface LigneClassementDefi { rang: number; nom: string; valeur: number; reussi: boolean; moi: boolean }
export interface DefiAdmin extends Omit<Defi, 'etat' | 'participe' | 'reussi_le' | 'valeur'> { reussis: number }
export interface StatsAdmin {
  adherents_actifs: number; adherents_invites: number; coachs_actifs: number; actifs_7j: number;
  seances_7j: number; seances_30j: number; activites_7j: number; repas_7j: number; messages_7j: number; scans_30j: number;
  par_jour: { date: string; seances: number }[]; machines: { nom: string; scans: number }[];
  defis: { titre: string; fin: string; participants: number; reussis: number }[];
}

async function rpc<T>(nom: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(nom, args);
  if (error) throw error;
  return data as T;
}

/** Petit chargeur (sans cache) */
function useLecture<T>(lire: () => Promise<T>, cle: string) {
  const [donnees, setDonnees] = useState<T | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const charger = useCallback(async () => {
    setErreur(null);
    try {
      setDonnees(await lire());
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);
  useEffect(() => { charger(); }, [charger]);
  return { donnees, erreur, charger };
}

// ── Photos et vidéos des exercices : lues une fois, partagées par tous les écrans ──
let medias: Record<string, Media> | null = null;
let chargement: Promise<void> | null = null;
const abonnes = new Set<() => void>();
export function rechargerMedias(): Promise<void> {
  chargement = (async () => {
    try {
      const { data, error } = await supabase.from('xs_exercices_medias').select('exercice,photo_path,youtube').limit(1000);
      if (error) throw error;
      medias = Object.fromEntries(((data || []) as Media[]).map(m => [m.exercice, m]));
    } catch {
      medias = medias ?? {};
    }
    abonnes.forEach(f => f());
  })();
  return chargement;
}
export function useMedias(): Record<string, Media> {
  const m = useSyncExternalStore(f => { abonnes.add(f); return () => abonnes.delete(f); }, () => medias);
  useEffect(() => {
    if (!medias && !chargement) rechargerMedias();
  }, []);
  return m ?? {};
}

// ── Machines ──
export const scannerMachine = (code: string) => rpc<Machine>('xs_scanner_machine', { p_code: code });
export function useMachines() {
  return useLecture<Machine[]>(async () => {
    const { data, error } = await supabase.from('xs_machines').select('*').order('zone', { nullsFirst: false }).order('nom').limit(500);
    if (error) throw error;
    return (data || []) as Machine[];
  }, 'machines');
}
export const sauverMachine = (m: Partial<Machine>) => rpc<string>('xs_admin_sauver_machine', { p: m });
export const supprimerMachine = (id: string) => rpc('xs_admin_supprimer_machine', { p_id: id });

/** Envoie une photo de la salle (réduite à 1280 px) ; renvoie son chemin */
export async function envoyerPhotoSalle(dossier: 'machines' | 'exercices', nom: string, fichier: File): Promise<string> {
  const image = await compresserImage(fichier, 1280, 0.82);
  const chemin = `${dossier}/${nom.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 60)}-${Date.now()}.jpg`;
  const { error } = await supabase.storage.from('xsport-salle').upload(chemin, image, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return chemin;
}
export async function supprimerPhotoSalle(chemin: string | null | undefined) {
  if (chemin) await supabase.storage.from('xsport-salle').remove([chemin]).catch(() => undefined);
}

export const sauverMedia = (exercice: string, photo: string | null, youtube: string | null) =>
  rpc('xs_admin_media_exercice', { p_exercice: exercice, p_photo: photo, p_youtube: youtube });

// ── Défis ──
export const useDefis = () => useLecture<Defi[]>(() => rpc<Defi[]>('xs_defis'), 'defis');
export const participerDefi = (id: number, oui: boolean) => rpc('xs_defi_participer', { p_id: id, p_oui: oui });
export const classementDefi = (id: number) => rpc<LigneClassementDefi[]>('xs_defi_classement', { p_id: id });

export const useDefisAdmin = () => useLecture<DefiAdmin[]>(() => rpc<DefiAdmin[]>('xs_admin_defis'), 'defis-admin');
export const sauverDefi = (d: Record<string, unknown>) => rpc<number>('xs_admin_sauver_defi', { p: d });
export const supprimerDefi = (id: number) => rpc('xs_admin_supprimer_defi', { p_id: id });

export const useStatsAdmin = () => useLecture<StatsAdmin>(() => rpc<StatsAdmin>('xs_admin_stats'), 'stats');

// ── Aide : questions fréquentes (portail admin) ──
export const sauverFaq = (q: Record<string, unknown>) => rpc<number>('xs_admin_sauver_faq', { p: q });
export const supprimerFaq = (id: number) => rpc('xs_admin_supprimer_faq', { p_id: id });
