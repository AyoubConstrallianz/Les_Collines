import type { Langue, Profil } from './types';

const LOCALES: Record<Langue, string> = { fr: 'fr-FR', ar: 'ar-MA', en: 'en-GB' };

/** « 2026-03-14 » → Date locale (sans décalage de fuseau) */
export function dateLocale(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isNaN(d.getTime()) ? null : d;
}

/** Âge en années révolues à la date donnée */
export function ageDepuis(naissance: string | null | undefined, aujourdhui = new Date()): number | null {
  if (!naissance) return null;
  const n = dateLocale(naissance);
  if (!n) return null;
  let age = aujourdhui.getFullYear() - n.getFullYear();
  const pasEncore = aujourdhui.getMonth() < n.getMonth()
    || (aujourdhui.getMonth() === n.getMonth() && aujourdhui.getDate() < n.getDate());
  if (pasEncore) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

export function formatDate(
  iso: string | null | undefined,
  langue: Langue,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }
): string {
  if (!iso) return '';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? dateLocale(iso) : new Date(iso);
  if (!d || isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(LOCALES[langue], { ...options, numberingSystem: 'latn' }).format(d);
}

export function formatNombre(n: number | null | undefined, langue: Langue, decimales = 1): string {
  if (n === null || n === undefined || isNaN(Number(n))) return '';
  return new Intl.NumberFormat(LOCALES[langue], { maximumFractionDigits: decimales, numberingSystem: 'latn' }).format(Number(n));
}

/** Accepte « 72,5 » comme « 72.5 » ; renvoie null si vide, NaN si invalide */
export function lireNombre(s: string): number | null {
  const t = String(s ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (!t) return null;
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}

/** « Femme » / « F » → F ; « Homme » / « H » / « M » → H */
export function normSexe(s: string | null | undefined): 'F' | 'H' | null {
  const v = String(s || '').trim().toUpperCase();
  if (v.startsWith('F')) return 'F';
  if (v.startsWith('H') || v.startsWith('M')) return 'H';
  return null;
}

export function reglesMdp(mdp: string) {
  return { longueur: mdp.length >= 8, chiffre: /\d/.test(mdp) };
}

export function profilComplet(p: Profil | null | undefined): boolean {
  return !!(p && p.taille_cm && p.poids_actuel && p.objectif);
}

export function initiales(prenom?: string, nom?: string): string {
  return ((prenom || '').trim().charAt(0) + (nom || '').trim().charAt(0)).toUpperCase() || 'X';
}

/** Liste des disciplines du client (colonne sports en JSON ou ancienne colonne sport) */
export function listeSports(sports: unknown): string[] {
  if (Array.isArray(sports)) return sports.map(String).filter(Boolean);
  if (typeof sports === 'string' && sports.trim()) return [sports.trim()];
  return [];
}

/** Ajoute n jours à une date « AAAA-MM-JJ » */
export function plusJours(iso: string, n: number): string {
  const d = dateLocale(iso);
  if (!d) return '';
  d.setDate(d.getDate() + n);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Part de l'abonnement déjà écoulée (0 → 1), pour la barre de progression */
export function partEcoulee(debut: string | null, fin: string | null, aujourdhui = new Date()): number {
  const d = debut ? dateLocale(debut) : null;
  const f = fin ? dateLocale(fin) : null;
  if (!d || !f) return 0;
  const total = f.getTime() - d.getTime() + 86400000;
  if (total <= 0) return 1;
  const jour = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate());
  return Math.min(1, Math.max(0, (jour.getTime() - d.getTime() + 86400000) / total));
}

/** Réduit une photo (côté le plus long ≤ max px) en JPEG, pour économiser l'espace et les données mobiles */
export async function compresserImage(fichier: File, max = 512, qualite = 0.85): Promise<Blob> {
  const url = URL.createObjectURL(fichier);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ko(new Error('image'));
      i.src = url;
    });
    const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * r));
    const h = Math.max(1, Math.round(img.naturalHeight * r));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.drawImage(img, 0, 0, w, h);
    return await new Promise<Blob>((ok, ko) => c.toBlob(b => (b ? ok(b) : ko(new Error('blob'))), 'image/jpeg', qualite));
  } finally {
    URL.revokeObjectURL(url);
  }
}
