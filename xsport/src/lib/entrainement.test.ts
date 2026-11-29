import { describe, expect, it } from 'vitest';
import { EXERCICES, PAR_ID } from '../exercices/catalogue';
import fr from '../exercices/textes/fr';
import {
  battRecord, chrono, filtrerExercices, historiqueParExercice, lundi, premierNombre, prochainJour, resumeSemaine, volume,
  type LigneSerie, type Seance
} from './entrainement';
import { exoDepuisProgramme, nouvelleSeance, serieVersBase, versEnvoi } from './seance';

const ligne = (seance: string, exercice: string, num: number, date: string, v: Partial<LigneSerie>): LigneSerie => ({
  seance_id: seance, exercice, num, date, record: false, reps: null, kg: null, duree_s: null, distance_km: null, ...v
});
const seance = (id: string, debut: string, v: Partial<Seance> = {}): Seance => ({
  id, debut, fin: debut, programme_id: null, jour: null, nom: 'S', duree_s: 3600, volume: 1000, nb_series: 10, ressenti: null, note: null, ...v
});
const mesure = (ex: string) => PAR_ID[ex]?.mesure ?? 'charge';

describe('affichage', () => {
  it('lit le premier nombre d\'une cible', () => {
    expect(premierNombre('8-12')).toBe(8);
    expect(premierNombre('30')).toBe(30);
    expect(premierNombre('')).toBeNull();
  });
  it('formate un chronomètre', () => {
    expect(chrono(75)).toBe('1:15');
    expect(chrono(3725)).toBe('1:02:05');
    expect(chrono(-5)).toBe('0:00');
  });
});

describe('records et historique', () => {
  const lignes = [
    ligne('s1', 'developpe_couche_barre', 1, '2026-11-01', { reps: 10, kg: 50 }),
    ligne('s1', 'developpe_couche_barre', 2, '2026-11-01', { reps: 8, kg: 55 }),
    ligne('s2', 'developpe_couche_barre', 1, '2026-11-08', { reps: 10, kg: 52.5 }),
    ligne('s2', 'developpe_couche_barre', 2, '2026-11-08', { reps: 9, kg: 52.5 }),
    ligne('s2', 'gainage', 1, '2026-11-08', { duree_s: 45 })
  ];
  const h = historiqueParExercice(lignes, mesure);
  it('garde la dernière séance et le meilleur', () => {
    expect(h.developpe_couche_barre.date).toBe('2026-11-08');
    expect(h.developpe_couche_barre.derniere.map(s => s.kg)).toEqual([52.5, 52.5]);
    expect(h.developpe_couche_barre.meilleur).toBe(55);
    expect(h.gainage.meilleur).toBe(45);
  });
  it('détecte un record seulement s\'il bat le meilleur', () => {
    expect(battRecord({ reps: 5, kg: 57.5, duree_s: null, distance_km: null }, 'charge', h.developpe_couche_barre)).toBe(true);
    expect(battRecord({ reps: 12, kg: 55, duree_s: null, distance_km: null }, 'charge', h.developpe_couche_barre)).toBe(false);
    expect(battRecord({ reps: 5, kg: 60, duree_s: null, distance_km: null }, 'charge', undefined)).toBe(false);
    expect(battRecord({ reps: 5, kg: 57.5, duree_s: null, distance_km: null }, 'charge', h.developpe_couche_barre, 60)).toBe(false);
  });
  it('calcule le volume', () => {
    expect(volume(lignes)).toBe(10 * 50 + 8 * 55 + 10 * 52.5 + 9 * 52.5);
  });
});

describe('semaine et programme', () => {
  it('trouve le lundi', () => {
    expect(lundi(new Date(2026, 10, 29)).getDate()).toBe(23); // dimanche 29/11 → lundi 23/11
    expect(lundi(new Date(2026, 10, 23)).getDate()).toBe(23);
  });
  it('résume la semaine en cours', () => {
    const r = resumeSemaine([seance('a', new Date(2026, 10, 24, 18).toISOString()), seance('b', new Date(2026, 10, 20, 18).toISOString())], new Date(2026, 10, 29));
    expect(r.nombre).toBe(1);
    expect(r.duree_s).toBe(3600);
  });
  it('propose le jour suivant du programme', () => {
    const s = [seance('a', '2026-11-20T10:00:00Z', { programme_id: 'p', jour: 0 }), seance('b', '2026-11-24T10:00:00Z', { programme_id: 'p', jour: 1 })];
    expect(prochainJour('p', 3, s)).toBe(2);
    expect(prochainJour('p', 2, s)).toBe(0);
    expect(prochainJour('autre', 3, s)).toBe(0);
  });
});

describe('recherche d\'exercices', () => {
  it('ignore les accents et filtre par groupe', () => {
    expect(filtrerExercices(EXERCICES, fr, { recherche: 'developpe couche' }).map(e => e.id)).toContain('developpe_couche_barre');
    expect(filtrerExercices(EXERCICES, fr, { recherche: 'élévations' }).length).toBeGreaterThanOrEqual(2);
    expect(filtrerExercices(EXERCICES, fr, { groupe: 'cardio' }).every(e => e.groupe === 'cardio')).toBe(true);
    expect(filtrerExercices(EXERCICES, fr, { favoris: new Set(['crunch']) }).map(e => e.id)).toEqual(['crunch']);
  });
});

describe('séance en cours', () => {
  it('pré-remplit avec la cible et la charge de la dernière fois', () => {
    const e = exoDepuisProgramme({ ex: 'developpe_couche_barre', series: 3, reps: '8-10', repos: 120 }, {
      derniere: [{ kg: 50, reps: 10, duree_s: null, distance_km: null }], date: '2026-11-01', meilleur: 50
    });
    expect(e.series).toHaveLength(3);
    expect(e.series.map(s => s.kg)).toEqual(['50', '50', '50']);
    expect(e.series[0].reps).toBe('8');
  });
  it('convertit le cardio en secondes et n\'envoie que les séries cochées', () => {
    expect(serieVersBase('velo', { kg: '', reps: '', duree: '20', distance: '7,5', fait: true })).toEqual({ kg: null, reps: null, duree_s: 1200, distance_km: 7.5 });
    const s = nouvelleSeance('u', 'Test', [exoDepuisProgramme({ ex: 'crunch', series: 2, reps: '15', repos: 45 })]);
    s.exos[0].series[0].fait = true;
    const p = versEnvoi(s, new Date(), 4, '');
    expect(p.exos).toHaveLength(1);
    expect(p.exos[0].series).toEqual([{ kg: null, reps: 15, duree_s: null, distance_km: null }]);
  });
});
