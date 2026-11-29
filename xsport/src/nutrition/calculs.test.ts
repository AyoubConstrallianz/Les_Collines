import { describe, expect, it } from 'vitest';
import { ALIMENTS } from './aliments';
import fr from '../i18n/fr';
import { CATEGORIES, type LigneRepas } from './types';
import {
  chercherAliments, joursSemaine, metabolismeBase, objectifsEstimes, objectifsFinaux, ordreRepas, pourQuantite, recents, repasDeLHeure, totaux
} from './calculs';

const PAR_ID = Object.fromEntries(ALIMENTS.map(a => [a.id, a]));

describe('base d\'aliments', () => {
  it('est complète et cohérente', () => {
    expect(ALIMENTS.length).toBeGreaterThanOrEqual(170);
    expect(new Set(ALIMENTS.map(a => a.id)).size).toBe(ALIMENTS.length);
    for (const a of ALIMENTS) {
      expect(CATEGORIES, a.id).toContain(a.c);
      expect(a.n.every(x => x.trim().length > 1), a.id).toBe(true);
      expect(a.u.length, a.id).toBeGreaterThan(0);
      expect(a.v[0], a.id).toBeGreaterThanOrEqual(0);
      expect(a.v[0], a.id).toBeLessThanOrEqual(950);
      // Les calories ne peuvent pas dépasser ce que permettent les macronutriments (marge pour l'alcool et les arrondis)
      expect(a.v[0], a.id).toBeLessThanOrEqual(4 * a.v[1] + 4 * a.v[2] + 9 * a.v[3] + 2 * a.v[4] + 30);
      expect(a.v[1] + a.v[2] + a.v[3] + a.v[4], a.id).toBeLessThanOrEqual(101);
      if (a.s === 'c') expect(a.q, a.id).toBeTruthy();
    }
  });
  it('a une traduction pour chaque unité de portion', () => {
    const textes = fr.nutrition as Record<string, string>;
    const unites = new Set(ALIMENTS.flatMap(a => a.u.map(u => u[0])));
    expect([...unites].filter(u => !textes[`u_${u}`])).toEqual([]);
    expect(textes.u_portion).toBeTruthy();
  });
  it('contient les plats marocains attendus', () => {
    for (const id of ['harira', 'couscous', 'msemen', 'baghrir', 'tajine_poulet_olives', 'bissara', 'the_menthe', 'amlou', 'sellou']) {
      expect(PAR_ID[id]?.c, id).toBe('maroc');
    }
  });
  it('donne des valeurs vraisemblables', () => {
    const bol = pourQuantite(PAR_ID.harira.v, 300).kcal;
    expect(bol).toBeGreaterThan(120);
    expect(bol).toBeLessThan(320);
    expect(pourQuantite(PAR_ID.msemen.v, 80).kcal).toBeGreaterThan(200);
    expect(PAR_ID.eau.v[0]).toBe(0);
  });
});

describe('calculs', () => {
  it('calcule une portion', () => {
    expect(pourQuantite([200, 10, 20, 5, 2], 150)).toEqual({ kcal: 300, proteines: 15, glucides: 30, lipides: 7.5, fibres: 3 });
  });
  it('additionne le journal', () => {
    const l = [{ kcal: 120.4, proteines: 5, glucides: 10, lipides: 2, fibres: 1 }, { kcal: 80, proteines: 2.25, glucides: 4, lipides: 1, fibres: 0 }];
    expect(totaux(l)).toEqual({ kcal: 200, proteines: 7.3, glucides: 14, lipides: 3, fibres: 1 });
  });
  it('estime les besoins (Mifflin-St Jeor)', () => {
    expect(metabolismeBase('H', 80, 180, 30)).toBe(1780);
    expect(metabolismeBase('F', 60, 165, 30)).toBe(1320.25);
    const o = objectifsEstimes({ sexe: 'H', poids: 80, taille: 180, age: 30, objectif: 'perte_poids', niveau: 'debutant' })!;
    expect(o.kcal).toBe(2080); // 1780 × 1,375 × 0,85
    expect(o.proteines).toBe(144);
    expect(o.proteines * 4 + o.glucides * 4 + o.lipides * 9).toBeGreaterThan(o.kcal - 20);
    expect(o.eau_verres).toBe(11);
  });
  it('ne descend pas sous un minimum et refuse un profil incomplet', () => {
    expect(objectifsEstimes({ sexe: 'F', poids: 45, taille: 150, age: 60, objectif: 'perte_poids', niveau: 'debutant' })!.kcal).toBe(1200);
    expect(objectifsEstimes({ sexe: null, poids: 70, taille: 170, age: 30, objectif: null, niveau: null })).toBeNull();
  });
  it('applique les objectifs choisis par l\'adhérent', () => {
    const est = { kcal: 2000, proteines: 150, glucides: 200, lipides: 67, eau_verres: 10 };
    const r = { kcal: 2200, proteines: null, glucides: null, lipides: null, eau_verres: null, ramadan: false };
    expect(objectifsFinaux(est, r)).toEqual({ kcal: 2200, proteines: 165, glucides: 220, lipides: 74, eau_verres: 10 });
    expect(objectifsFinaux(est, { ...r, kcal: null, proteines: 120 })!.proteines).toBe(120);
    expect(objectifsFinaux(null, null)).toBeNull();
  });
});

describe('repas et recherche', () => {
  it('range les repas selon le mode Ramadan', () => {
    expect(ordreRepas(false)).toEqual(['matin', 'midi', 'gouter', 'soir']);
    expect(ordreRepas(true)[0]).toBe('midi');
    expect(repasDeLHeure(8, false)).toBe('matin');
    expect(repasDeLHeure(13, false)).toBe('midi');
    expect(repasDeLHeure(20, false)).toBe('soir');
    expect(repasDeLHeure(4, true)).toBe('matin');
  });
  it('cherche dans les trois langues sans accents', () => {
    expect(chercherAliments(ALIMENTS, 'harira')[0].id).toBe('harira');
    expect(chercherAliments(ALIMENTS, 'pates').map(a => a.id)).toContain('pates');
    expect(chercherAliments(ALIMENTS, 'حريرة')[0].id).toBe('harira');
    expect(chercherAliments(ALIMENTS, 'chicken').length).toBeGreaterThan(2);
  });
  it('classe les aliments récents', () => {
    const l = (aliment: string, date: string) => ({ aliment, date, perso_id: null } as LigneRepas);
    expect(recents([l('a', '2026-11-01'), l('b', '2026-11-02'), l('a', '2026-11-03'), l('c', '2026-11-04')])).toEqual(['a', 'c', 'b']);
  });
  it('liste les jours de la semaine', () => {
    expect(joursSemaine(new Date(2026, 10, 23))).toEqual(['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29']);
  });
});
