/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import { ACTIVITES, allure, caloriesActivite, caloriesSeance, vitesseMax, vitessePlausible } from './activites';
import { defiDuMois, etatBadges, iconeBadge, niveauDe, objectifsSemaine, type Progression } from './niveaux';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import fr from '../i18n/fr';

const prog = (stats: Record<string, number>, badges: string[] = []): Progression => ({
  stats, objectifs: { seances: 3, cardio_min: 150, jours_nutrition: 5, jours_eau: 5, personnalises: false },
  badges: badges.map(id => ({ id, obtenu_le: '2026-11-01T10:00:00Z', vu: true })), points: 0, points_mois: 0, classement: false
});

// Catalogue des badges tel que créé par le script SQL 70
const SQL = readFileSync(fileURLToPath(new URL('../../../supabase/70_xsport_motivation.sql', import.meta.url)), 'utf8');
const CATALOGUE = [...SQL.matchAll(/\('([a-z0-9_]+)',\s*'([a-z_]+)',\s*([\d.]+),\s*(\d+),\s*(\d+)\)/g)]
  .map(m => ({ id: m[1], metrique: m[2], seuil: Number(m[3]), points: Number(m[4]), ordre: Number(m[5]) }));

describe('activités', () => {
  it('ont des identifiants uniques et des MET croissants', () => {
    expect(new Set(ACTIVITES.map(a => a.id)).size).toBe(ACTIVITES.length);
    for (const a of ACTIVITES) expect(a.met[0] <= a.met[1] && a.met[1] <= a.met[2], a.id).toBe(true);
  });
  it('estiment les calories (MET × poids × heures)', () => {
    expect(caloriesActivite('course', 'moyenne', 30, 70)).toBe(343); // 9,8 × 70 × 0,5
    expect(caloriesActivite('course', 'moyenne', 30, null)).toBe(343);
    expect(caloriesActivite('inconnue', 'moyenne', 30, 70)).toBe(0);
    expect(caloriesSeance(3600, 80)).toBe(400);
  });
  it('refuse les vitesses impossibles, avec la même règle que la base', () => {
    expect(vitessePlausible('course', 1, 21.1)).toBe(false);
    expect(vitessePlausible('course', 100, 21.1)).toBe(true);
    expect(vitessePlausible('velo', 60, 35)).toBe(true);
    expect(vitessePlausible('natation', 30, 3)).toBe(true);
    expect(vitessePlausible('natation', 10, 3)).toBe(false);
    expect(vitessePlausible('yoga', 60, null)).toBe(true);
    // Chaque activité avec distance a une vitesse maximale, et le script 71 contient les mêmes valeurs
    const sql = readFileSync(fileURLToPath(new URL('../../../supabase/71_xsport_motivation_correctifs.sql', import.meta.url)), 'utf8');
    for (const a of ACTIVITES) {
      expect(vitesseMax(a.id) !== null).toBe(a.distance);
      if (a.distance) {
        const ligne = sql.split('\n').find(l => l.includes('WHEN') && l.includes(`'${a.id}'`));
        expect(ligne, a.id).toBeDefined();
        expect(ligne!).toContain(`THEN ${vitesseMax(a.id)}`);
      }
    }
  });

  it('calcule l\'allure ou la vitesse', () => {
    expect(allure('course', 30, 5)).toEqual({ type: 'allure', valeur: 6 });
    expect(allure('velo', 60, 25)).toEqual({ type: 'vitesse', valeur: 25 });
    expect(allure('course', 30, null)).toBeNull();
  });
  it('ont toutes un nom dans les traductions', () => {
    const t = fr.motivation as Record<string, string>;
    expect(ACTIVITES.map(a => a.id).filter(id => !t[`a_${id}`])).toEqual([]);
  });
});

describe('niveaux et badges', () => {
  it('donne le niveau et la progression', () => {
    expect(niveauDe(0).actuel.id).toBe('bronze');
    expect(niveauDe(500)).toMatchObject({ part: 0.5, reste: 250 });
    expect(niveauDe(500).actuel.id).toBe('argent');
    expect(niveauDe(99999)).toMatchObject({ suivant: null, part: 1 });
  });
  it('lit le catalogue du script SQL (36 badges) et chaque badge a un nom traduit', () => {
    expect(CATALOGUE.length).toBe(36);
    const t = fr.motivation as Record<string, string>;
    expect(CATALOGUE.map(b => b.id).filter(id => !t[`b_${id}`])).toEqual([]);
    expect([...new Set(CATALOGUE.map(b => b.metrique))].filter(m => !t[`m_${m}_one`] && !t[`m_${m}`])).toEqual([]);
    expect(CATALOGUE.every(b => iconeBadge(b.id) !== '⭐')).toBe(true);
  });
  it('calcule l\'état des badges', () => {
    const e = etatBadges(CATALOGUE, prog({ seances_total: 5 }, ['premiere_seance']));
    expect(e.find(b => b.id === 'premiere_seance')?.obtenu).toBeTruthy();
    expect(e.find(b => b.id === 'seances_10')?.part).toBe(0.5);
    expect(e[0].ordre).toBe(1);
  });
  it('résume la semaine et le défi du mois', () => {
    const p = prog({ semaine_seances: 2, semaine_cardio_min: 90, mois_seances: 6 });
    expect(objectifsSemaine(p)[0]).toEqual(['seances', 2, 3]);
    expect(defiDuMois(p)).toEqual({ cible: 12, fait: 6, part: 0.5, reussi: false });
  });
});
