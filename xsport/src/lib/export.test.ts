import { describe, expect, it } from 'vitest';
import { cellule, tableau, versCsv } from './export';
import { cleVersOctets, nomAppareil } from './notifications';

describe('export : tableaux pour Excel', () => {
  it('cellules : virgule décimale, guillemets, oui/non, vide', () => {
    expect(cellule(82.5)).toBe('82,5');
    expect(cellule('Tajine; poulet')).toBe('"Tajine; poulet"');
    expect(cellule('dit "bravo"')).toBe('"dit ""bravo"""');
    expect(cellule(true)).toBe('oui');
    expect(cellule(null)).toBe('');
  });
  it('protège contre les formules Excel', () => {
    expect(cellule('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(cellule(-3)).toBe('-3');
  });
  it('fichier avec BOM, en-têtes et lignes séparées par ;', () => {
    const csv = versCsv([{ date: '2026-12-01', poids: 80.4 }], [['date', 'Date'], ['poids', 'Poids (kg)']]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1)).toBe('Date;Poids (kg)\r\n2026-12-01;80,4\r\n');
  });
  it('tableau trié par date à partir de l’export', () => {
    const csv = tableau({ pesees: [{ date: '2026-12-02', poids: 80 }, { date: '2026-11-01', poids: 82 }] }, 'pesees');
    expect(csv.slice(1).split('\r\n').slice(1, 3)).toEqual(['2026-11-01;82', '2026-12-02;80']);
  });
});

describe('notifications', () => {
  it('clé publique base64url → octets', () => {
    expect(Array.from(cleVersOctets('AQID_w'))).toEqual([1, 2, 3, 255]);
  });
  it('nom court de l’appareil', () => {
    expect(nomAppareil('Mozilla/5.0 (Linux; Android 14; SM-A146B) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36')).toBe('Android · Chrome');
    expect(nomAppareil('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1')).toBe('iPhone · Safari');
  });
});
