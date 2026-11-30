// Machines, médias des exercices et défis : calculs simples (testés dans salle.test.ts)
import { SUPABASE_URL } from '../lib/config';
import { PAR_ID } from '../exercices/catalogue';
import type { ExoProgramme } from '../exercices/modeles';

export const SITE_XSPORT = 'https://www.lescollinesfitness.com/xsport';

/** Identifiant d'une vidéo YouTube (11 caractères) à partir d'un lien collé, ou null */
export function idYoutube(lien: string | null | undefined): string | null {
  const s = (lien || '').trim();
  if (!s) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
  const hote = u.hostname.replace(/^www\.|^m\./, '');
  let id: string | null = null;
  if (hote === 'youtu.be') id = u.pathname.split('/')[1] || null;
  else if (hote === 'youtube.com' || hote === 'youtube-nocookie.com') {
    id = u.searchParams.get('v');
    const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/);
    if (!id && m) id = m[1];
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

/** Lecteur YouTube sans cookies publicitaires */
export const urlLecteur = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1&autoplay=1`;
export const urlMiniature = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

/** Adresse publique d'une photo de la salle (machines, exercices) */
export const urlPhotoSalle = (chemin: string | null | undefined) =>
  chemin ? `${SUPABASE_URL}/storage/v1/object/public/xsport-salle/${chemin.split('/').map(encodeURIComponent).join('/')}` : null;

/** Adresse codée dans le QR code d'une machine */
export const urlMachine = (code: string) => `${SITE_XSPORT}/m/${code}`;

/** Réglages par défaut d'un exercice ajouté depuis une machine (comme dans l'éditeur de programme) */
export function exoParDefaut(id: string): ExoProgramme {
  const m = PAR_ID[id]?.mesure;
  if (m === 'cardio') return { ex: id, series: 1, reps: '15', repos: 0 };
  if (m === 'duree') return { ex: id, series: 3, reps: '30', repos: 45 };
  return { ex: id, series: 3, reps: '10-12', repos: 90 };
}

// ── Défis ──
export const METRIQUES = ['seances', 'jours_actifs', 'cardio_min', 'activites', 'jours_nutrition', 'volume_kg'] as const;
export type Metrique = (typeof METRIQUES)[number];

export interface Defi {
  id: number; titre: string; description: string | null; metrique: Metrique; cible: number;
  debut: string; fin: string; points: number; etat: 'a_venir' | 'en_cours' | 'termine';
  participe: boolean; reussi_le: string | null; valeur: number; participants: number;
}

/** Part atteinte (0 à 1) */
export const partDefi = (d: Pick<Defi, 'valeur' | 'cible'>) => (d.cible > 0 ? Math.min(1, Math.max(0, Number(d.valeur) / Number(d.cible))) : 0);

/** Jours restants (inclus aujourd'hui) avant la fin, 0 si terminé */
export function joursRestants(fin: string, aujourdhui = new Date()): number {
  const a = new Date(`${fin}T12:00:00`);
  const b = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate(), 12);
  return Math.max(0, Math.round((a.getTime() - b.getTime()) / 86400000) + 1);
}

/** Défis à montrer en premier : ceux où l'on participe et en cours, puis en cours, à venir, terminés */
export function trierDefis(liste: Defi[]): Defi[] {
  const rang = (d: Defi) => (d.etat === 'en_cours' ? (d.participe ? 0 : 1) : d.etat === 'a_venir' ? 2 : 3);
  return [...liste].sort((a, b) => rang(a) - rang(b) || a.fin.localeCompare(b.fin) || a.id - b.id);
}

/** Vérifie un défi saisi dans le portail ; renvoie la liste des champs en erreur */
export function erreursDefi(d: { titre: string; cible: number | null; debut: string; fin: string; points: number | null }): string[] {
  const e: string[] = [];
  if (!d.titre.trim() || d.titre.trim().length > 80) e.push('titre');
  if (d.cible === null || !(d.cible > 0) || d.cible > 10000000) e.push('cible');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.debut)) e.push('debut');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fin) || d.fin < d.debut) e.push('fin');
  else if ((new Date(d.fin).getTime() - new Date(d.debut).getTime()) / 86400000 > 366) e.push('fin');
  if (d.points === null || d.points < 0 || d.points > 1000) e.push('points');
  return e;
}
