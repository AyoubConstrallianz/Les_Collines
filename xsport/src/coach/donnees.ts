// Messages, annonces et espace coach : lecture et écriture dans Supabase
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/session';
import { transformer, type TableSuivi } from '../lib/donnees';
import type { ContenuProgramme } from '../exercices/modeles';
import type { Progression } from '../motivation/niveaux';
import type { Niveau, Objectif } from '../lib/types';
import type { MessageXs } from './messages';
import { signalerAnnonce, signalerMessage } from '../lib/notifications';

export interface Contact { user_id: string; prenom: string; nom: string; photo_path: string | null; sports: string[]; non_lus: number }
export interface Conversation {
  avec: string; prenom: string; nom: string; photo_path: string | null; actif: boolean;
  dernier_texte: string | null; dernier_le: string | null; dernier_de_moi: boolean | null; non_lus: number;
}
export interface Annonce { id: number; titre: string; texte: string; created_at: string }
export interface AdherentSuivi {
  user_id: string; prenom: string; nom: string; numero: number | null; sports: string[]; partage: boolean;
  photo_path: string | null; objectif: Objectif | null; niveau: Niveau | null;
  derniere_seance: string | null; seances_semaine: number | null; non_lus: number;
}
export interface FicheAdherent {
  user_id: string; prenom: string; nom: string; numero: number | null; date_naissance: string | null; sexe: string | null;
  sports: string[] | null; partage: boolean; progression: Progression | null;
}

const cache = new Map<string, unknown>();
const message = (e: unknown) => (e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));

/** Chargeur avec cache par utilisateur : l'écran s'affiche tout de suite en revenant dessus */
function useCharge<T>(cle: string, lire: () => Promise<T>, actif = true) {
  const { session } = useSession();
  const uid = session?.user.id || '';
  const k = `${uid}:${cle}`;
  const [donnees, setDonnees] = useState<T | null>(() => (cache.get(k) as T | undefined) ?? null);
  const [erreur, setErreur] = useState<string | null>(null);
  const charger = useCallback(async () => {
    if (!uid || !actif) return;
    setErreur(null);
    try {
      const d = await lire();
      cache.set(k, d);
      setDonnees(d);
    } catch (e) {
      setErreur(message(e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, k, actif]);
  useEffect(() => {
    setDonnees((cache.get(k) as T | undefined) ?? null);
    charger();
  }, [k, charger]);
  return { donnees, erreur, charger };
}

async function rpc<T>(nom: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(nom, args);
  if (error) throw error;
  return data as T;
}

// ════════════════════════════════════════════════════════════════
// Pastilles : messages non lus, annonces non vues (partagées par tous les écrans)
// ════════════════════════════════════════════════════════════════
let compteurs = { messages: 0, annonces: 0 };
const abonnes = new Set<() => void>();

export async function rafraichirNotifications(): Promise<void> {
  try {
    const n = await rpc<{ messages: number; annonces: number }>('xs_notifications');
    const suivant = { messages: Number(n?.messages) || 0, annonces: Number(n?.annonces) || 0 };
    if (suivant.messages !== compteurs.messages || suivant.annonces !== compteurs.annonces) {
      compteurs = suivant;
      abonnes.forEach(f => f());
    }
  } catch {
    /* hors ligne : on réessaiera */
  }
}

export function useNotifications() {
  return useSyncExternalStore(
    f => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => compteurs
  );
}

/** À monter une fois dans l'application : compteurs à jour et messages reçus en direct */
export function useSuiviMessages(actif: boolean) {
  useEffect(() => {
    if (!actif) return;
    rafraichirNotifications();
    const minuteur = window.setInterval(() => {
      if (document.visibilityState === 'visible') rafraichirNotifications();
    }, 60000);
    const visible = () => {
      if (document.visibilityState === 'visible') rafraichirNotifications();
    };
    document.addEventListener('visibilitychange', visible);
    const canal = supabase
      .channel('xs-messages')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'xs_messages' }, charge => {
        window.dispatchEvent(new CustomEvent<MessageXs>('xs-message', { detail: charge.new as MessageXs }));
        rafraichirNotifications();
      })
      .subscribe();
    return () => {
      window.clearInterval(minuteur);
      document.removeEventListener('visibilitychange', visible);
      supabase.removeChannel(canal);
    };
  }, [actif]);
}

// ════════════════════════════════════════════════════════════════
// Messages et annonces (adhérent et coach)
// ════════════════════════════════════════════════════════════════
export const useMesCoachs = () => useCharge<Contact[]>('mes-coachs', () => rpc<Contact[]>('xs_mes_coachs'));
export const useConversations = () => useCharge<Conversation[]>('conversations', () => rpc<Conversation[]>('xs_conversations'));

export function useAnnonces() {
  return useCharge<Annonce[]>('annonces', async () => {
    const { data, error } = await supabase.from('xs_annonces').select('id,titre,texte,created_at').order('created_at', { ascending: false }).limit(50);
    if (error) throw error;
    return (data || []) as Annonce[];
  });
}

/** Discussion avec une personne (la base ne renvoie que mes propres messages) */
export async function lireMessages(avec: string): Promise<MessageXs[]> {
  const { data, error } = await supabase.from('xs_messages').select('*')
    .or(`adherent.eq.${avec},coach.eq.${avec}`).order('created_at', { ascending: false }).limit(300);
  if (error) throw error;
  return ((data || []) as MessageXs[]).reverse();
}

export async function envoyerMessage(avec: string, texte: string, seance: string | null = null): Promise<number> {
  const id = await rpc<number>('xs_envoyer_message', { p_avec: avec, p_texte: texte, p_seance: seance });
  signalerMessage(id);
  return id;
}

export async function marquerLus(avec: string): Promise<void> {
  await rpc('xs_messages_lus', { p_avec: avec });
  rafraichirNotifications();
}

export async function annoncesVues(): Promise<void> {
  await rpc('xs_annonces_vues_maj');
  rafraichirNotifications();
}

/** Commentaires du coach sur une séance */
export async function commentairesSeance(seanceId: string): Promise<MessageXs[]> {
  const { data, error } = await supabase.from('xs_messages').select('*').eq('seance_id', seanceId).order('created_at').limit(50);
  if (error) throw error;
  return (data || []) as MessageXs[];
}

/** Adhérent : laisser ou non son coach voir ses données (jamais les photos) */
export async function partagerAvecCoach(oui: boolean): Promise<void> {
  await rpc('xs_partage_coach', { p_oui: oui });
}

// ════════════════════════════════════════════════════════════════
// Espace coach
// ════════════════════════════════════════════════════════════════
export const useAdherentsSuivis = () => useCharge<AdherentSuivi[]>('coach-adherents', () => rpc<AdherentSuivi[]>('xs_coach_adherents'));
export const useFicheAdherent = (id: string) => useCharge<FicheAdherent>(`coach-fiche:${id}`, () => rpc<FicheAdherent>('xs_coach_fiche', { p_adherent: id }));

/** Données d'un adhérent suivi (la base vérifie le lien et le partage) */
export function useDonneesAdherent<T>(table: TableSuivi | 'xs_repas' | 'xs_eau' | 'xs_nutrition_reglages' | 'xs_profils' | 'xs_activites', uid: string, options: {
  ordre: string; asc?: boolean; max?: number; depuis?: { col: string; valeur: string }; actif?: boolean;
}) {
  const { ordre, asc = false, max = 300, depuis, actif = true } = options;
  return useCharge<T[]>(`coach:${table}:${uid}:${depuis?.valeur ?? ''}`, async () => {
    let q = supabase.from(table).select('*').eq('user_id', uid);
    if (depuis) q = q.gte(depuis.col, depuis.valeur);
    const { data, error } = await q.order(ordre, { ascending: asc }).limit(max);
    if (error) throw error;
    const lignes = (data || []) as Record<string, unknown>[];
    return (['xs_pesees', 'xs_mensurations', 'xs_programmes', 'xs_seances'].includes(table)
      ? lignes.map(l => transformer(table as TableSuivi, l))
      : lignes) as T[];
  }, actif && !!uid);
}

export async function coachSauverProgramme(adherent: string, id: string | null, nom: string, contenu: ContenuProgramme, activer: boolean): Promise<string> {
  return rpc<string>('xs_coach_sauver_programme', { p_adherent: adherent, p_id: id, p_nom: nom, p_contenu: contenu, p_activer: activer });
}

export async function coachSupprimerProgramme(id: string): Promise<void> {
  await rpc('xs_coach_supprimer_programme', { p_id: id });
}

export async function coachObjectifs(adherent: string, o: Partial<Record<'seances' | 'cardio_min' | 'jours_nutrition' | 'jours_eau', number | null>>): Promise<void> {
  await rpc('xs_coach_objectifs', { p_adherent: adherent, p: o });
}

/** Vide le cache d'un écran du coach (après une modification) */
export function oublier(prefixe: string) {
  for (const k of [...cache.keys()]) if (k.includes(prefixe)) cache.delete(k);
}

// ════════════════════════════════════════════════════════════════
// Portail admin : coachs et annonces
// ════════════════════════════════════════════════════════════════
export interface LigneCoach {
  employe_id: string; prenom: string; nom: string; poste: string | null; actif: boolean; sports: string[]; adherents: number;
  xs_statut: 'invite' | 'actif' | 'suspendu' | null; xs_email: string | null; invite_le: string | null; active_le: string | null;
}
export const lireCoachsAdmin = () => rpc<LigneCoach[]>('xs_admin_coachs');
export async function publierAnnonce(titre: string, texte: string): Promise<number> {
  const id = await rpc<number>('xs_admin_annonce', { p_titre: titre, p_texte: texte });
  signalerAnnonce(id);
  return id;
}
export const supprimerAnnonce = (id: number) => rpc('xs_admin_supprimer_annonce', { p_id: id });
export async function lireAnnoncesAdmin(): Promise<Annonce[]> {
  const { data, error } = await supabase.from('xs_annonces').select('id,titre,texte,created_at').order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return (data || []) as Annonce[];
}
