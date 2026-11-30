// Calculs simples de la messagerie et de l'espace coach (sans accès au réseau : testés dans coach.test.ts)

export interface MessageXs {
  id: number;
  adherent: string;
  coach: string;
  auteur: string;
  texte: string;
  seance_id: string | null;
  created_at: string;
  lu_le: string | null;
}

export const LONGUEUR_MAX = 2000;

/** Jour local (AAAA-MM-JJ) d'un horodatage */
export function jourLocal(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Ajoute des messages à une liste sans doublon, triée du plus ancien au plus récent */
export function fusionner(liste: MessageXs[], nouveaux: MessageXs[]): MessageXs[] {
  const parId = new Map(liste.map(m => [m.id, m]));
  for (const m of nouveaux) parId.set(m.id, m);
  return [...parId.values()].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id);
}

/** Messages regroupés par jour (pour afficher « Aujourd'hui », « Hier », une date…) */
export function grouperParJour(liste: MessageXs[]): { jour: string; messages: MessageXs[] }[] {
  const groupes: { jour: string; messages: MessageXs[] }[] = [];
  for (const m of liste) {
    const jour = jourLocal(m.created_at);
    const dernier = groupes[groupes.length - 1];
    if (dernier && dernier.jour === jour) dernier.messages.push(m);
    else groupes.push({ jour, messages: [m] });
  }
  return groupes;
}

/** Nombre de jours entiers entre un horodatage et aujourd'hui (0 = aujourd'hui) */
export function joursDepuis(iso: string, aujourdhui = new Date()): number {
  const a = new Date(jourLocal(iso) + 'T12:00:00');
  const b = new Date(jourLocal(aujourdhui.toISOString()) + 'T12:00:00');
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

/** Le message concerne-t-il la discussion avec cette personne ? */
export function dansDiscussion(m: MessageXs, avec: string): boolean {
  return m.adherent === avec || m.coach === avec;
}

/** Texte prêt à envoyer (espaces retirés), ou null s'il est vide ou trop long */
export function textePropre(s: string): string | null {
  const t = s.replace(/\s+$/g, '').replace(/^\s+/g, '');
  return t && t.length <= LONGUEUR_MAX ? t : null;
}

/** Totaux par jour (calories, protéines) pour la vue nutrition du coach */
export function totauxParJour(lignes: { date: string; kcal: number; proteines: number }[]): Record<string, { kcal: number; proteines: number }> {
  const r: Record<string, { kcal: number; proteines: number }> = {};
  for (const l of lignes) {
    const j = (r[l.date] ||= { kcal: 0, proteines: 0 });
    j.kcal += Number(l.kcal) || 0;
    j.proteines += Number(l.proteines) || 0;
  }
  for (const j of Object.values(r)) {
    j.kcal = Math.round(j.kcal);
    j.proteines = Math.round(j.proteines);
  }
  return r;
}

/** Tri de la liste des adhérents du coach : messages non lus d'abord, puis séance la plus récente, puis nom */
export function trierAdherents<T extends { non_lus: number; derniere_seance: string | null; prenom: string; nom: string }>(liste: T[]): T[] {
  return [...liste].sort((a, b) =>
    (b.non_lus > 0 ? 1 : 0) - (a.non_lus > 0 ? 1 : 0)
    || (b.derniere_seance || '').localeCompare(a.derniere_seance || '')
    || `${a.prenom} ${a.nom}`.localeCompare(`${b.prenom} ${b.nom}`));
}

/** Recherche sans accents ni majuscules dans le nom ou le numéro */
export function correspondNom(x: { prenom: string; nom: string; numero?: number | null }, q: string): boolean {
  const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const r = n(q);
  if (!r) return true;
  return n(`${x.prenom} ${x.nom}`).includes(r) || n(`${x.nom} ${x.prenom}`).includes(r) || String(x.numero ?? '') === r;
}
