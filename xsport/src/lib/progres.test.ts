import { describe, expect, it } from 'vitest';
import {
  aujourdhuiIso, categorieImc, comparer, debutPeriode, dernieresValeurs, graduations, grouperPhotos, imc,
  poidsAuJour, positionImc, progressionObjectif, resumePoids, serie, signe, type Mensuration
} from './progres';

const mens = (id: number, date: string, v: Partial<Mensuration>): Mensuration => ({
  id, date, tour_taille: null, hanches: null, poitrine: null, bras: null, cuisse: null, mollet: null, cou: null, masse_grasse: null, ...v
});

describe('IMC', () => {
  it('calcule poids / taille²', () => {
    expect(imc(70, 175)).toBe(22.9);
    expect(imc(null, 175)).toBeNull();
    expect(imc(70, null)).toBeNull();
  });
  it('classe selon les seuils de l\'OMS', () => {
    expect(categorieImc(18.4)).toBe('maigreur');
    expect(categorieImc(18.5)).toBe('normal');
    expect(categorieImc(24.9)).toBe('normal');
    expect(categorieImc(25)).toBe('surpoids');
    expect(categorieImc(30)).toBe('obesite');
  });
  it('place le repère entre 15 et 40', () => {
    expect(positionImc(10)).toBe(0);
    expect(positionImc(27.5)).toBe(0.5);
    expect(positionImc(45)).toBe(1);
  });
});

describe('poids', () => {
  const pesees = [
    { id: 2, date: '2026-10-15', poids: 82 },
    { id: 1, date: '2026-09-01', poids: 85.4 },
    { id: 3, date: '2026-11-20', poids: 80.1 }
  ];
  it('résume depuis la première pesée', () => {
    expect(resumePoids(pesees)).toEqual({ depart: 85.4, actuel: 80.1, variation: -5.3, min: 80.1, max: 85.4, derniere: '2026-11-20' });
  });
  it('part du poids initial du profil quand il existe', () => {
    expect(resumePoids(pesees, 88).variation).toBe(-7.9);
  });
  it('sans pesée : seulement le départ', () => {
    expect(resumePoids([], 70)).toMatchObject({ depart: 70, actuel: null, variation: null });
  });
  it('progression vers l\'objectif, en perte comme en prise', () => {
    expect(progressionObjectif(90, 85, 80)).toBe(0.5);
    expect(progressionObjectif(60, 63, 66)).toBe(0.5);
    expect(progressionObjectif(90, 92, 80)).toBe(0);
    expect(progressionObjectif(90, 78, 80)).toBe(1);
    expect(progressionObjectif(90, 85, null)).toBeNull();
  });
  it('retrouve le poids proche d\'une date de photo', () => {
    expect(poidsAuJour(pesees, '2026-10-20')).toBe(82);
    expect(poidsAuJour(pesees, '2026-08-01')).toBeNull();
    expect(poidsAuJour(pesees, '2026-11-10')).toBeNull(); // dernière pesée à plus de 14 jours
  });
});

describe('périodes et graduations', () => {
  it('calcule le début d\'une période', () => {
    const j = new Date(2026, 10, 29);
    expect(aujourdhuiIso(j)).toBe('2026-11-29');
    expect(debutPeriode('1m', j)).toBe('2026-10-29');
    expect(debutPeriode('3m', j)).toBe('2026-08-29');
    expect(debutPeriode('1a', j)).toBe('2025-11-29');
    expect(debutPeriode('tout', j)).toBeNull();
  });
  it('produit des graduations rondes qui encadrent les valeurs', () => {
    const g = graduations(80.1, 85.4);
    expect(g.bas).toBeLessThanOrEqual(80.1);
    expect(g.haut).toBeGreaterThanOrEqual(85.4);
    expect(g.valeurs.length).toBeGreaterThanOrEqual(3);
    expect(g.valeurs.length).toBeLessThanOrEqual(7);
    const g2 = graduations(72, 72);
    expect(g2.bas).toBeLessThan(72);
    expect(g2.haut).toBeGreaterThan(72);
  });
});

describe('mensurations', () => {
  const l = [
    mens(1, '2026-09-01', { tour_taille: 92, hanches: 104, bras: 33 }),
    mens(2, '2026-11-01', { tour_taille: 88.5, bras: 34, cou: 38 })
  ];
  it('compare deux dates sur les mesures communes', () => {
    expect(comparer(l[0], l[1])).toEqual([
      { mesure: 'tour_taille', avant: 92, apres: 88.5, ecart: -3.5 },
      { mesure: 'bras', avant: 33, apres: 34, ecart: 1 }
    ]);
  });
  it('donne la série d\'une mesure et les dernières valeurs', () => {
    expect(serie(l, 'tour_taille').map(p => p.valeur)).toEqual([92, 88.5]);
    expect(serie(l, 'cou')).toEqual([{ date: '2026-11-01', valeur: 38 }]);
    expect(dernieresValeurs(l)).toMatchObject({ hanches: { valeur: 104, date: '2026-09-01' }, tour_taille: { valeur: 88.5 } });
  });
});

describe('photos et affichage', () => {
  it('regroupe les photos par date, la plus récente d\'abord', () => {
    const g = grouperPhotos([
      { id: 1, date: '2026-09-01', angle: 'face', path: 'a' },
      { id: 2, date: '2026-11-01', angle: 'dos', path: 'b' },
      { id: 3, date: '2026-09-01', angle: 'profil', path: 'c' }
    ]);
    expect(g.map(x => x.date)).toEqual(['2026-11-01', '2026-09-01']);
    expect(Object.keys(g[1].angles).sort()).toEqual(['face', 'profil']);
  });
  it('affiche le signe des écarts', () => {
    const f = (x: number) => x.toFixed(1);
    expect(signe(-3.2, f)).toBe('−3.2');
    expect(signe(1, f)).toBe('+1.0');
    expect(signe(0, f)).toBe('0.0');
  });
});
