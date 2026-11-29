import { describe, expect, it } from 'vitest';
import fr from './fr';
import ar from './ar';
import en from './en';

// Une clé française « reste_one » / « reste_other » correspond à la base « reste » (formes du pluriel)
const PLURIEL = /_(zero|one|two|few|many|other)$/;
const bases = (o: Record<string, Record<string, string>>) =>
  new Set(Object.entries(o).flatMap(([g, v]) => Object.keys(v).map(k => `${g}.${k.replace(PLURIEL, '')}`)));
const variables = (s: string) => (s.match(/{{\s*\w+\s*}}/g) || []).map(x => x.replace(/\s/g, '')).sort();

describe('traductions', () => {
  const ref = bases(fr as unknown as Record<string, Record<string, string>>);

  for (const [nom, langue] of [['ar', ar], ['en', en]] as const) {
    it(`${nom} contient toutes les clés du français`, () => {
      const l = bases(langue);
      expect([...ref].filter(k => !l.has(k))).toEqual([]);
      expect([...l].filter(k => !ref.has(k))).toEqual([]);
    });

    it(`${nom} garde les mêmes variables {{…}}`, () => {
      for (const [g, v] of Object.entries(fr as unknown as Record<string, Record<string, string>>)) {
        for (const [k, texte] of Object.entries(v)) {
          if (PLURIEL.test(k)) continue;
          expect(variables(langue[g][k] ?? ''), `${nom}:${g}.${k}`).toEqual(variables(texte));
        }
      }
    });
  }

  it("l'arabe a toutes les formes du pluriel pour chaque clé plurielle", () => {
    const formes = ['zero', 'one', 'two', 'few', 'many', 'other'];
    for (const [g, v] of Object.entries(ar)) {
      const plurielles = new Set(Object.keys(v).filter(k => PLURIEL.test(k)).map(k => k.replace(PLURIEL, '')));
      for (const b of plurielles) for (const f of formes) expect(v[`${b}_${f}`], `ar:${g}.${b}_${f}`).toBeTruthy();
    }
  });
});
