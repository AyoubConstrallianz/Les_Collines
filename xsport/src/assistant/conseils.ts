// Assistant : conseils personnalisés calculés à partir des données de l'adhérent (sans intelligence artificielle, gratuit).
// Testé dans conseils.test.ts. Chaque règle renvoie au plus un conseil ; on montre les plus importants.
import { PAR_ID } from '../exercices/catalogue';
import type { Objectif } from '../lib/types';

export interface DonneesConseils {
  aujourdhui: Date;
  /** séances terminées (ordre quelconque) */
  seances: { debut: string }[];
  /** séries des 30 derniers jours */
  series: { exercice: string; date: string; record: boolean }[];
  pesees: { date: string; poids: number }[];
  objectif: Objectif | null;
  /** repas des 7 derniers jours */
  repas: { date: string; proteines: number }[];
  objectifProteines: number | null;
  /** verres d'eau par jour (7 derniers jours) */
  eau: Record<string, number>;
  objectifEau: number | null;
  /** séances de la semaine et objectif */
  seancesSemaine: number | null;
  objectifSeances: number | null;
  /** prochaine séance du programme suivi */
  prochaine: { jour: string; programme: string; id: string } | null;
}

export type TonConseil = 'bravo' | 'conseil' | 'rappel';
export interface Conseil { id: string; ton: TonConseil; cle: string; params?: Record<string, string | number>; lien?: string; priorite: number }

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const jourDe = (s: string) => (s.length > 10 ? iso(new Date(s)) : s);
export function ecartJours(a: string, b: string): number {
  return Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86400000);
}
const GROUPES_SUIVIS = ['jambes', 'dos', 'poitrine', 'epaules'] as const;

export function conseils(d: DonneesConseils, max = 3): Conseil[] {
  const auj = iso(d.aujourdhui);
  const liste: Conseil[] = [];
  const jours = [...new Set(d.seances.map(s => jourDe(s.debut)))].sort();
  const derniere = jours[jours.length - 1] ?? null;
  const seances14 = d.seances.filter(s => ecartJours(jourDe(s.debut), auj) < 14).length;

  // 1. Première séance / reprise
  if (!derniere) {
    liste.push({ id: 'premiere', ton: 'conseil', cle: 'c_premiere', lien: '/entrainement/programmes', priorite: 90 });
  } else {
    const n = ecartJours(derniere, auj);
    if (n >= 5) liste.push({ id: 'inactif', ton: 'rappel', cle: 'c_inactif', params: { n }, lien: '/entrainement', priorite: 85 });
  }

  // 2. Objectif de séances de la semaine en retard (à partir du jeudi)
  const dow = d.aujourdhui.getDay() === 0 ? 7 : d.aujourdhui.getDay();
  if (d.objectifSeances && d.seancesSemaine !== null && dow >= 4 && d.seancesSemaine < d.objectifSeances) {
    const reste = d.objectifSeances - d.seancesSemaine;
    if (reste <= 8 - dow) liste.push({ id: 'semaine', ton: 'rappel', cle: 'c_semaine', params: { reste, jours: 8 - dow }, lien: '/entrainement', priorite: 65 });
  }

  // 3. Record récent
  const record = d.series.filter(s => s.record && ecartJours(s.date, auj) <= 7).sort((a, b) => b.date.localeCompare(a.date))[0];
  if (record) liste.push({ id: 'record', ton: 'bravo', cle: 'c_record', params: { exercice: record.exercice }, lien: `/entrainement/exercices/${record.exercice}`, priorite: 70 });

  // 4. Groupe musculaire négligé (quand on s'entraîne régulièrement)
  if (seances14 >= 3 && d.series.length) {
    const dernierPar: Record<string, string> = {};
    for (const s of d.series) {
      const g = PAR_ID[s.exercice]?.groupe;
      if (g && (!dernierPar[g] || s.date > dernierPar[g])) dernierPar[g] = s.date;
    }
    const negliges = GROUPES_SUIVIS
      .map(g => ({ g, n: dernierPar[g] ? ecartJours(dernierPar[g], auj) : 31 }))
      .filter(x => x.n >= 10)
      .sort((a, b) => b.n - a.n);
    if (negliges.length) liste.push({ id: 'groupe', ton: 'conseil', cle: negliges[0].n > 30 ? 'c_groupe_jamais' : 'c_groupe', params: { groupe: negliges[0].g, n: negliges[0].n }, lien: '/entrainement/exercices', priorite: 60 });
  }

  // 5. Prochaine séance du programme (si pas encore de séance aujourd'hui)
  if (d.prochaine && derniere !== auj) {
    liste.push({ id: 'prochaine', ton: 'conseil', cle: 'c_prochaine', params: { jour: d.prochaine.jour, programme: d.prochaine.programme }, lien: `/entrainement/programmes/${d.prochaine.id}`, priorite: 55 });
  }

  // 6. Poids sur un mois, selon l'objectif
  const pesees = [...d.pesees].sort((a, b) => a.date.localeCompare(b.date));
  const recentes = pesees.filter(p => ecartJours(p.date, auj) <= 35);
  if (recentes.length >= 2) {
    const ecart = Math.round((recentes[recentes.length - 1].poids - recentes[0].poids) * 10) / 10;
    if (d.objectif === 'perte_poids' && ecart <= -1) liste.push({ id: 'poids', ton: 'bravo', cle: 'c_poids_perdu', params: { kg: Math.abs(ecart) }, lien: '/progres', priorite: 75 });
    else if (d.objectif === 'prise_masse' && ecart >= 1) liste.push({ id: 'poids', ton: 'bravo', cle: 'c_poids_pris', params: { kg: ecart }, lien: '/progres', priorite: 75 });
    else if (d.objectif === 'perte_poids' && ecart >= 1.5) liste.push({ id: 'poids', ton: 'conseil', cle: 'c_poids_hausse', params: { kg: ecart }, lien: '/nutrition', priorite: 50 });
  }
  // 7. Pesée oubliée
  const dernierePesee = pesees[pesees.length - 1];
  if (dernierePesee && ecartJours(dernierePesee.date, auj) > 14) {
    liste.push({ id: 'pesee', ton: 'rappel', cle: 'c_pesee', params: { n: ecartJours(dernierePesee.date, auj) }, lien: '/progres?ajouter=1', priorite: 40 });
  }

  // 8. Protéines insuffisantes plusieurs jours
  if (d.objectifProteines) {
    const parJour: Record<string, number> = {};
    for (const r of d.repas) if (ecartJours(r.date, auj) < 7 && r.date < auj) parJour[r.date] = (parJour[r.date] || 0) + (Number(r.proteines) || 0);
    const notes = Object.values(parJour);
    const bas = notes.filter(p => p < d.objectifProteines! * 0.8).length;
    if (notes.length >= 4 && bas >= 3) liste.push({ id: 'proteines', ton: 'conseil', cle: 'c_proteines', params: { n: bas, total: notes.length }, lien: '/nutrition', priorite: 58 });
  }

  // 9. Eau
  if (d.objectifEau) {
    const jEau = Object.entries(d.eau).filter(([j]) => ecartJours(j, auj) < 7 && j < auj);
    const sous = jEau.filter(([, v]) => v < d.objectifEau!).length;
    if (jEau.length >= 3 && sous >= Math.ceil(jEau.length * 0.6)) liste.push({ id: 'eau', ton: 'conseil', cle: 'c_eau', params: { n: sous, total: jEau.length }, lien: '/nutrition', priorite: 30 });
  }

  // 10. Régularité
  if (d.objectifSeances && seances14 >= d.objectifSeances * 2) liste.push({ id: 'regulier', ton: 'bravo', cle: 'c_regulier', params: { n: seances14 }, lien: '/motivation', priorite: 45 });

  return liste.sort((a, b) => b.priorite - a.priorite).slice(0, max);
}
