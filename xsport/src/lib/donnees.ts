// Lecture et écriture dans Supabase : suivi corporel (lot 2) et entraînement (lot 3)
import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { useSession } from './session';
import { compresserImage } from './utils';
import { MESURES, num, type Angle, type Mensuration, type Pesee, type PhotoProgres } from './progres';
import type { Moi } from './types';
import type { LigneSerie, Seance } from './entrainement';
import type { ContenuProgramme } from '../exercices/modeles';

/** Prévient l'application qu'un progrès a eu lieu (vérification des badges) */
const progres = () => window.dispatchEvent(new Event('xs-progres'));

type Table = 'xs_pesees' | 'xs_mensurations' | 'xs_photos' | 'xs_programmes' | 'xs_seances' | 'xs_favoris';

export interface Programme { id: string; nom: string; modele: string | null; contenu: ContenuProgramme; actif: boolean; updated_at: string; coach_id?: string | null }

// Ordre de lecture de chaque table
const ORDRE: Record<Table, { col: string; asc: boolean; max: number }> = {
  xs_pesees: { col: 'date', asc: true, max: 2000 },
  xs_mensurations: { col: 'date', asc: true, max: 2000 },
  xs_photos: { col: 'date', asc: true, max: 2000 },
  xs_programmes: { col: 'updated_at', asc: false, max: 50 },
  xs_seances: { col: 'debut', asc: false, max: 300 },
  xs_favoris: { col: 'exercice', asc: true, max: 500 }
};

// Dernières données lues, par utilisateur : l'écran s'affiche tout de suite en revenant dessus
const cache = new Map<string, unknown[]>();

export type TableSuivi = Table;

/** Ligne brute de la base → objet de l'application (aussi utilisé par l'espace coach) */
export function transformer(table: Table, ligne: Record<string, unknown>): unknown {
  if (table === 'xs_favoris') return String(ligne.exercice);
  if (table === 'xs_programmes') {
    return { id: String(ligne.id), nom: String(ligne.nom), modele: (ligne.modele as string) ?? null, contenu: ligne.contenu as ContenuProgramme, actif: !!ligne.actif, updated_at: String(ligne.updated_at), coach_id: (ligne.coach_id as string) ?? null } satisfies Programme;
  }
  if (table === 'xs_seances') {
    return {
      id: String(ligne.id), programme_id: (ligne.programme_id as string) ?? null, jour: ligne.jour === null ? null : Number(ligne.jour),
      nom: String(ligne.nom), debut: String(ligne.debut), fin: String(ligne.fin), duree_s: Number(ligne.duree_s) || 0,
      volume: num(ligne.volume) ?? 0, nb_series: Number(ligne.nb_series) || 0, ressenti: ligne.ressenti === null ? null : Number(ligne.ressenti),
      note: (ligne.note as string) ?? null
    } satisfies Seance;
  }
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
    const o = ORDRE[table];
    const { data, error } = await supabase.from(table).select('*').order(o.col, { ascending: o.asc }).limit(o.max);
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
export const useProgrammes = () => useTable<Programme>('xs_programmes');
export const useSeances = () => useTable<Seance>('xs_seances');
export const useFavoris = () => useTable<string>('xs_favoris');

/** Texte d'erreur à afficher : réseau ou erreur générale */
export function estErreurReseau(e: unknown): boolean {
  const m = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e || '');
  return /fetch|network|reseau/i.test(m);
}

export async function enregistrerPesee(date: string, poids: number): Promise<Moi> {
  const { data, error } = await supabase.rpc('xs_ajouter_pesee', { p_date: date, p_poids: poids });
  if (error) throw error;
  progres();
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
  progres();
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
  progres();
}

export async function supprimerPhotoProgres(id: number): Promise<void> {
  const { data: chemin, error } = await supabase.rpc('xs_supprimer_photo', { p_id: id });
  if (error) throw error;
  if (typeof chemin === 'string' && chemin) await supabase.storage.from('xsport').remove([chemin]);
}

// ════════ Entraînement (lot 3) ════════

export async function sauverProgramme(id: string | null, nom: string, modele: string | null, contenu: ContenuProgramme, activer = false): Promise<string> {
  const { data, error } = await supabase.rpc('xs_sauver_programme', { p_id: id, p_nom: nom, p_modele: modele, p_contenu: contenu, p_activer: activer });
  if (error) throw error;
  progres();
  return String(data);
}

export async function activerProgramme(id: string | null): Promise<void> {
  const { error } = await supabase.rpc('xs_activer_programme', { p_id: id });
  if (error) throw error;
}

export async function supprimerProgramme(id: string): Promise<void> {
  const { error } = await supabase.rpc('xs_supprimer_programme', { p_id: id });
  if (error) throw error;
}

export interface Record_ { ex: string; type: 'kg' | 'reps' | 'duree_s' | 'distance_km'; valeur: number; avant: number }

export async function enregistrerSeance(p: unknown): Promise<{ id: string; records: Record_[] }> {
  const { data, error } = await supabase.rpc('xs_enregistrer_seance', { p });
  if (error) throw error;
  const r = data as { id: string; records?: Record_[] };
  progres();
  return { id: r.id, records: (r.records || []).map(x => ({ ...x, valeur: Number(x.valeur), avant: Number(x.avant) })) };
}

export async function supprimerSeance(id: string): Promise<void> {
  const { error } = await supabase.rpc('xs_supprimer_seance', { p_id: id });
  if (error) throw error;
}

export async function basculerFavori(ex: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('xs_basculer_favori', { p_exercice: ex });
  if (error) throw error;
  return !!data;
}

const versLigne = (l: Record<string, unknown>): LigneSerie => ({
  seance_id: String(l.seance_id), exercice: String(l.exercice), num: Number(l.num), date: String(l.date), record: !!l.record,
  reps: l.reps === null ? null : Number(l.reps), kg: num(l.kg), duree_s: l.duree_s === null ? null : Number(l.duree_s), distance_km: num(l.distance_km)
});

/** Séries passées de ces exercices (pour « la dernière fois » et les records) */
export async function chargerHistorique(exercices: string[]): Promise<LigneSerie[]> {
  if (!exercices.length) return [];
  const { data, error } = await supabase.from('xs_series').select('seance_id,exercice,num,date,record,reps,kg,duree_s,distance_km')
    .in('exercice', [...new Set(exercices)]).order('date', { ascending: false }).limit(3000);
  if (error) throw error;
  return (data || []).map(l => versLigne(l as Record<string, unknown>));
}

/** Détail d'une séance passée, dans l'ordre des exercices */
export async function chargerSeriesSeance(seanceId: string): Promise<LigneSerie[]> {
  const { data, error } = await supabase.from('xs_series').select('seance_id,exercice,ordre,num,date,record,reps,kg,duree_s,distance_km')
    .eq('seance_id', seanceId).order('ordre').order('num');
  if (error) throw error;
  return (data || []).map(l => versLigne(l as Record<string, unknown>));
}
