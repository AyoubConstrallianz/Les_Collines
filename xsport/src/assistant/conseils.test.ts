import { describe, expect, it } from 'vitest';
import { conseils, ecartJours, type DonneesConseils } from './conseils';

const auj = new Date(2026, 11, 3, 18); // jeudi 3 décembre 2026
const jour = (n: number) => { const d = new Date(2026, 11, 3 - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const vide: DonneesConseils = { aujourdhui: auj, seances: [], series: [], pesees: [], objectif: null, repas: [], objectifProteines: null, eau: {},
  objectifEau: null, seancesSemaine: null, objectifSeances: null, prochaine: null };
const ids = (d: Partial<DonneesConseils>, max = 10) => conseils({ ...vide, ...d }, max).map(c => c.id);

describe('assistant : conseils', () => {
  it('écart en jours', () => {
    expect(ecartJours('2026-11-30', '2026-12-03')).toBe(3);
  });
  it('première séance si aucune', () => {
    expect(ids({})).toEqual(['premiere']);
  });
  it('rappel après 5 jours sans séance, pas avant', () => {
    expect(ids({ seances: [{ debut: jour(5) + 'T18:00:00' }] })).toContain('inactif');
    expect(ids({ seances: [{ debut: jour(4) + 'T18:00:00' }] })).not.toContain('inactif');
  });
  it('objectif de la semaine en retard le jeudi', () => {
    const c = conseils({ ...vide, seances: [{ debut: jour(1) }], seancesSemaine: 1, objectifSeances: 3 }, 10).find(x => x.id === 'semaine');
    expect(c?.params).toEqual({ reste: 2, jours: 4 });
    expect(ids({ seances: [{ debut: jour(1) }], seancesSemaine: 1, objectifSeances: 6 })).not.toContain('semaine');
  });
  it('bravo pour un record de la semaine', () => {
    const c = conseils({ ...vide, seances: [{ debut: jour(2) }], series: [{ exercice: 'presse_cuisses', date: jour(2), record: true }] }, 10).find(x => x.id === 'record');
    expect(c?.params?.exercice).toBe('presse_cuisses');
  });
  it('jambes oubliées quand on s’entraîne régulièrement', () => {
    const seances = [1, 3, 5, 8].map(n => ({ debut: jour(n) }));
    const series = [
      ...[1, 3, 5].map(n => ({ exercice: 'developpe_couche_halteres', date: jour(n), record: false })),
      ...[1, 3, 5].map(n => ({ exercice: 'tirage_vertical', date: jour(n), record: false })),
      ...[1].map(n => ({ exercice: 'developpe_militaire_barre', date: jour(n), record: false })),
      { exercice: 'presse_cuisses', date: jour(15), record: false }
    ];
    const c = conseils({ ...vide, seances, series }, 10).find(x => x.id === 'groupe');
    expect(c?.params?.groupe).toBe('jambes');
    expect(c?.params?.n).toBe(15);
  });
  it('poids : bravo si l’objectif avance, conseil sinon', () => {
    const pesees = [{ date: jour(30), poids: 86 }, { date: jour(1), poids: 84.2 }];
    expect(conseils({ ...vide, seances: [{ debut: jour(1) }], pesees, objectif: 'perte_poids' }, 10).find(x => x.id === 'poids')?.cle).toBe('c_poids_perdu');
    expect(conseils({ ...vide, seances: [{ debut: jour(1) }], pesees, objectif: 'prise_masse' }, 10).find(x => x.id === 'poids')).toBeUndefined();
    const hausse = [{ date: jour(30), poids: 80 }, { date: jour(1), poids: 82 }];
    expect(conseils({ ...vide, seances: [{ debut: jour(1) }], pesees: hausse, objectif: 'perte_poids' }, 10).find(x => x.id === 'poids')?.cle).toBe('c_poids_hausse');
  });
  it('pesée oubliée depuis plus de 2 semaines', () => {
    expect(ids({ seances: [{ debut: jour(1) }], pesees: [{ date: jour(20), poids: 80 }] })).toContain('pesee');
    expect(ids({ seances: [{ debut: jour(1) }], pesees: [{ date: jour(10), poids: 80 }] })).not.toContain('pesee');
  });
  it('protéines trop basses 3 jours sur 4 (aujourd’hui ne compte pas encore)', () => {
    const repas = [1, 2, 3, 4].map((n, i) => ({ date: jour(n), proteines: i === 0 ? 140 : 70 })).concat([{ date: jour(0), proteines: 5 }]);
    const c = conseils({ ...vide, seances: [{ debut: jour(1) }], repas, objectifProteines: 140 }, 10).find(x => x.id === 'proteines');
    expect(c?.params).toEqual({ n: 3, total: 4 });
  });
  it('au plus 3 conseils, les plus importants d’abord', () => {
    const r = conseils({ ...vide, seances: [{ debut: jour(6) }], pesees: [{ date: jour(30), poids: 86 }, { date: jour(20), poids: 84 }], objectif: 'perte_poids',
      prochaine: { jour: 'Séance A', programme: 'Full body', id: 'p1' } });
    expect(r.length).toBe(3);
    expect(r.map(c => c.id)).toEqual(['inactif', 'poids', 'prochaine']);
  });
});
