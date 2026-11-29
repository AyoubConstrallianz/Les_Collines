// Lecture et écriture du suivi corporel dans Supabase (pesées, mensurations, photos de progression)
import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { useSession } from './session';
import { compresserImage } from './utils';
import { MESURES, num, type Angle, type Mensuration, type Pesee, type PhotoProgres } from './progres';
import type { Moi } from './types';

type Table = 'xs_pesees' | 'xs_mensurations' | 'xs_photos';

// Dernières données lues, par utilisateur : l'écran s'affiche tout de suite en revenant dessus
const cache = new Map<string, unknown[]>();

function transformer(table: Table, ligne: Record<string, unknown>): unknown {
  if (table === 'xs_pesees') return { id: Number(ligne.id), date: String(ligne.date), poids: num(ligne.poids) ?? 0 } satisfies Pesee;
  if (table === 'xs_photos') return { id: Number(ligne.id), date: String(ligne.date), angle: ligne.angle as Angle, path: String(ligne.path) } satisfies PhotoProgres;
  const m = { id: Number(ligne.id), date: String(ligne.date) } as Mensuration;
  for (const k of MESURES) m[k] = num(ligne[k]);
  return m;
}

function useTable<T>(table: Table) {
  const { session } = useSession();
  const uid = session?.user.id || '';
  const cle = `${uid}:${table}`;
  const [donnees, setDonnees] = useState<T[] | null>(() => (cache.get(cle) as T[] | undefined) ?? null);
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(async () => {
    if (!uid) return;
    setErreur(null);
    const { data, error } = await supabase.from(table).select('*').order('date', { ascending: true }).limit(2000);
    if (error) {
      setErreur(error.message || 'erreur');
      return;
    }
    const liste = (data || []).map(l => transformer(table, l as Record<string, unknown>)) as T[];
    cache.set(cle, liste);
    setDonnees(liste);
  }, [uid, cle, table]);

  useEffect(() => {
    setDonnees((cache.get(cle) as T[] | undefined) ?? null);
    charger();
  }, [cle, charger]);

  return { donnees, erreur, charger };
}

export const usePesees = () => useTable<Pesee>('xs_pesees');
export const useMensurations = () => useTable<Mensuration>('xs_mensurations');
export const usePhotos = () => useTable<PhotoProgres>('xs_photos');

/** Texte d'erreur à afficher : réseau ou erreur générale */
export function estErreurReseau(e: unknown): boolean {
  const m = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e || '');
  return /fetch|network|reseau/i.test(m);
}

export async function enregistrerPesee(date: string, poids: number): Promise<Moi> {
  const { data, error } = await supabase.rpc('xs_ajouter_pesee', { p_date: date, p_poids: poids });
  if (error) throw error;
  return data as Moi;
}

export async function supprimerPesee(id: number): Promise<Moi> {
  const { data, error } = await supabase.rpc('xs_supprimer_pesee', { p_id: id });
  if (error) throw error;
  return data as Moi;
}

export async function enregistrerMensurations(date: string, valeurs: Partial<Record<(typeof MESURES)[number], number | null>>): Promise<void> {
  const { error } = await supabase.rpc('xs_maj_mensuration', { p: { date, ...valeurs } });
  if (error) throw error;
}

export async function supprimerMensuration(id: number): Promise<void> {
  const { error } = await supabase.rpc('xs_supprimer_mensuration', { p_id: id });
  if (error) throw error;
}

/** Réduit la photo (1280 px), l'envoie dans le dossier privé de l'adhérent puis l'enregistre */
export async function envoyerPhotoProgres(uid: string, date: string, angle: Angle, fichier: File): Promise<void> {
  const image = await compresserImage(fichier, 1280, 0.82);
  const chemin = `${uid}/progres-${date}-${angle}-${Date.now()}.jpg`;
  const { error } = await supabase.storage.from('xsport').upload(chemin, image, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  const { data: ancien, error: e2 } = await supabase.rpc('xs_ajouter_photo', { p_date: date, p_angle: angle, p_path: chemin });
  if (e2) {
    await supabase.storage.from('xsport').remove([chemin]);
    throw e2;
  }
  if (typeof ancien === 'string' && ancien) await supabase.storage.from('xsport').remove([ancien]);
}

export async function supprimerPhotoProgres(id: number): Promise<void> {
  const { data: chemin, error } = await supabase.rpc('xs_supprimer_photo', { p_id: id });
  if (error) throw error;
  if (typeof chemin === 'string' && chemin) await supabase.storage.from('xsport').remove([chemin]);
}
