/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { erreursDefi, exoParDefaut, idYoutube, joursRestants, METRIQUES, partDefi, trierDefis, urlMachine, urlPhotoSalle, type Defi } from './salle';

describe('liens YouTube', () => {
  it('lit les différentes formes de lien', () => {
    for (const l of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ?si=abc', 'youtube.com/shorts/dQw4w9WgXcQ',
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=3s', 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'dQw4w9WgXcQ']) {
      expect(idYoutube(l), l).toBe('dQw4w9WgXcQ');
    }
  });
  it('refuse le reste', () => {
    for (const l of ['', 'https://vimeo.com/123', 'https://www.youtube.com/watch?v=court', 'https://evil.com/watch?v=dQw4w9WgXcQ', 'javascript:alert(1)']) {
      expect(idYoutube(l), l).toBeNull();
    }
  });
});

describe('machines', () => {
  it('adresse du QR code et des photos', () => {
    expect(urlMachine('a1b2c3d4')).toBe('https://www.lescollinesfitness.com/xsport/m/a1b2c3d4');
    expect(urlPhotoSalle('machines/x y.jpg')).toMatch(/\/storage\/v1\/object\/public\/xsport-salle\/machines\/x%20y\.jpg$/);
    expect(urlPhotoSalle(null)).toBeNull();
  });
  it('réglages par défaut selon le type d’exercice', () => {
    expect(exoParDefaut('presse_cuisses')).toEqual({ ex: 'presse_cuisses', series: 3, reps: '10-12', repos: 90 });
    expect(exoParDefaut('velo').series).toBe(1);
    expect(exoParDefaut('gainage').reps).toBe('30');
  });
});

describe('défis', () => {
  const d = (id: number, etat: Defi['etat'], participe: boolean, fin: string): Defi =>
    ({ id, titre: 't', description: null, metrique: 'seances', cible: 12, debut: '2026-12-01', fin, points: 50, etat, participe, reussi_le: null, valeur: 3, participants: 1 });
  it('progression bornée entre 0 et 1', () => {
    expect(partDefi({ valeur: 3, cible: 12 })).toBe(0.25);
    expect(partDefi({ valeur: 20, cible: 12 })).toBe(1);
  });
  it('jours restants', () => {
    expect(joursRestants('2026-12-31', new Date(2026, 11, 31, 9))).toBe(1);
    expect(joursRestants('2026-12-31', new Date(2026, 11, 1))).toBe(31);
    expect(joursRestants('2026-11-30', new Date(2026, 11, 1))).toBe(0);
  });
  it('trie : mes défis en cours, en cours, à venir, terminés', () => {
    expect(trierDefis([d(1, 'termine', true, '2026-11-01'), d(2, 'a_venir', false, '2027-01-31'), d(3, 'en_cours', false, '2026-12-31'), d(4, 'en_cours', true, '2026-12-31')]).map(x => x.id))
      .toEqual([4, 3, 2, 1]);
  });
  it('vérifie un défi avant de l’envoyer', () => {
    expect(erreursDefi({ titre: 'Décembre', cible: 12, debut: '2026-12-01', fin: '2026-12-31', points: 50 })).toEqual([]);
    expect(erreursDefi({ titre: ' ', cible: 0, debut: '2026-12-01', fin: '2026-11-01', points: 5000 })).toEqual(['titre', 'cible', 'fin', 'points']);
  });
  it('les métriques de l’application sont celles du script 73', () => {
    const sql = readFileSync(fileURLToPath(new URL('../../../supabase/73_xsport_machines_defis.sql', import.meta.url)), 'utf8');
    const liste = (sql.match(/metrique IN \(([^)]+)\)/) || [])[1] || '';
    expect(liste.split(',').map(s => s.trim().replace(/'/g, '')).sort()).toEqual([...METRIQUES].sort());
  });
});
