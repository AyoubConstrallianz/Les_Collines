import { describe, expect, it } from 'vitest';
import { EXERCICES, GROUPES, MATERIELS, MUSCLES, PAR_ID } from './catalogue';
import { MODELES, contenuDepuisModele, recommander } from './modeles';
import fr from './textes/fr';
import ar from './textes/ar';
import en from './textes/en';

describe('bibliothèque d\'exercices', () => {
  it('a des identifiants uniques et des valeurs connues', () => {
    expect(new Set(EXERCICES.map(e => e.id)).size).toBe(EXERCICES.length);
    expect(EXERCICES.length).toBeGreaterThanOrEqual(90);
    for (const e of EXERCICES) {
      expect(GROUPES, e.id).toContain(e.groupe);
      expect(MATERIELS, e.id).toContain(e.materiel);
      expect(e.principaux.length, e.id).toBeGreaterThan(0);
      for (const m of [...e.principaux, ...e.secondaires]) expect(MUSCLES, `${e.id}:${m}`).toContain(m);
    }
  });

  for (const [nom, textes] of [['fr', fr], ['ar', ar], ['en', en]] as const) {
    it(`a tous les textes en ${nom}`, () => {
      const ids = EXERCICES.map(e => e.id);
      expect(Object.keys(textes).filter(k => !PAR_ID[k]), 'textes en trop').toEqual([]);
      expect(ids.filter(id => !textes[id]), 'textes manquants').toEqual([]);
      for (const id of ids) {
        const [n, etapes, points] = textes[id];
        expect(n.trim().length, id).toBeGreaterThan(2);
        expect(etapes.length, id).toBeGreaterThanOrEqual(3);
        expect(points.length, id).toBeGreaterThanOrEqual(1);
      }
    });
  }
});

describe('programmes tout prêts', () => {
  it('n\'utilisent que des exercices existants', () => {
    for (const m of MODELES) {
      for (const j of m.jours) {
        expect(j.exos.length).toBeGreaterThan(0);
        for (const x of j.exos) {
          expect(PAR_ID[x.ex], `${m.id}:${x.ex}`).toBeTruthy();
          expect(x.series).toBeGreaterThan(0);
        }
      }
    }
  });
  it('recommande d\'abord l\'objectif de l\'adhérent, sans dépasser son niveau', () => {
    expect(recommander('perte_poids', 'debutant')[0].objectifs).toContain('perte_poids');
    expect(recommander('force', 'debutant')[0].niveau).toBe('debutant');
    expect(recommander('force', 'avance')[0].id).toBe('force_bases');
    expect(recommander(null, null).length).toBe(MODELES.length);
  });
  it('copie un modèle avec les noms de jours traduits', () => {
    const c = contenuDepuisModele(MODELES[0], cle => `nom:${cle}`);
    expect(c.jours[0].nom).toBe('nom:' + MODELES[0].jours[0].cle);
    c.jours[0].exos[0].series = 99;
    expect(MODELES[0].jours[0].exos[0].series).not.toBe(99);
  });
});
