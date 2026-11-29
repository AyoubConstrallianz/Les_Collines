import type { LigneAdmin } from './types';
import { dateLocale } from './utils';

export type Filtre = 'tous' | 'non' | 'invites' | 'actifs' | 'suspendus';

/** minuscules, sans accents ni espaces superflus */
export function normaliser(s: string | null | undefined): string {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function correspond(l: LigneAdmin, recherche: string): boolean {
  const q = normaliser(recherche);
  if (!q) return true;
  const chiffres = q.replace(/\D/g, '');
  const nom = normaliser(`${l.prenom} ${l.nom}`);
  const nomInverse = normaliser(`${l.nom} ${l.prenom}`);
  if (nom.includes(q) || nomInverse.includes(q)) return true;
  if (normaliser(l.xs_email || l.email_fiche).includes(q)) return true;
  if (chiffres && String(l.numero ?? '') === chiffres) return true;
  if (chiffres.length >= 4 && String(l.telephone || '').replace(/\D/g, '').includes(chiffres)) return true;
  return false;
}

export function filtrer(lignes: LigneAdmin[], recherche: string, filtre: Filtre): LigneAdmin[] {
  return lignes.filter(l => {
    if (filtre === 'non' && l.xs_statut) return false;
    if (filtre === 'invites' && l.xs_statut !== 'invite') return false;
    if (filtre === 'actifs' && l.xs_statut !== 'actif') return false;
    if (filtre === 'suspendus' && l.xs_statut !== 'suspendu') return false;
    return correspond(l, recherche);
  });
}

export function statistiques(lignes: LigneAdmin[]) {
  return {
    actifs: lignes.filter(l => l.xs_statut === 'actif').length,
    attente: lignes.filter(l => l.xs_statut === 'invite').length,
    sansEmail: lignes.filter(l => !l.email_fiche && !l.xs_email).length,
    suspendus: lignes.filter(l => l.xs_statut === 'suspendu').length
  };
}

/** État de l'abonnement d'après sa date de fin : ok, bientôt fini (≤ 7 jours), expiré, aucun */
export function etatAbonnement(fin: string | null, aujourdhui = new Date()): 'ok' | 'bientot' | 'expire' | 'aucun' {
  if (!fin) return 'aucun';
  const f = dateLocale(fin);
  if (!f) return 'aucun';
  const jour = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate());
  const ecart = Math.round((f.getTime() - jour.getTime()) / 86400000);
  if (ecart < 0) return 'expire';
  return ecart <= 7 ? 'bientot' : 'ok';
}

export const EMAIL_VALIDE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
