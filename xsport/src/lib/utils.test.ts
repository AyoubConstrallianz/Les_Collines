import { describe, expect, it } from 'vitest';
import { ageDepuis, formatNombre, lireNombre, listeSports, normSexe, partEcoulee, plusJours, profilComplet, reglesMdp } from './utils';
import type { Profil } from './types';

describe('ageDepuis', () => {
  const auj = new Date(2026, 10, 28); // 28 novembre 2026
  it('compte les années révolues', () => {
    expect(ageDepuis('1997-03-14', auj)).toBe(29);
  });
  it("n'ajoute pas l'année avant l'anniversaire", () => {
    expect(ageDepuis('1997-11-29', auj)).toBe(28);
    expect(ageDepuis('1997-11-28', auj)).toBe(29);
  });
  it('gère le 29 février', () => {
    expect(ageDepuis('2004-02-29', new Date(2026, 1, 28))).toBe(21);
    expect(ageDepuis('2004-02-29', new Date(2026, 2, 1))).toBe(22);
  });
  it('renvoie null pour une date absente ou invalide', () => {
    expect(ageDepuis(null, auj)).toBeNull();
    expect(ageDepuis('pas une date', auj)).toBeNull();
    expect(ageDepuis('2030-01-01', auj)).toBeNull();
  });
});

describe('lireNombre', () => {
  it('accepte la virgule française', () => {
    expect(lireNombre('72,5')).toBe(72.5);
    expect(lireNombre(' 168 ')).toBe(168);
  });
  it('vide → null, texte → NaN', () => {
    expect(lireNombre('')).toBeNull();
    expect(Number.isNaN(lireNombre('abc'))).toBe(true);
    expect(Number.isNaN(lireNombre('-5'))).toBe(true);
  });
});

describe('normSexe', () => {
  it('reconnaît les valeurs de la gestion', () => {
    expect(normSexe('Femme')).toBe('F');
    expect(normSexe('Homme')).toBe('H');
    expect(normSexe('M')).toBe('H');
    expect(normSexe('')).toBeNull();
  });
});

describe('reglesMdp', () => {
  it('exige 8 caractères et un chiffre', () => {
    expect(reglesMdp('court1')).toEqual({ longueur: false, chiffre: true });
    expect(reglesMdp('sanschiffre')).toEqual({ longueur: true, chiffre: false });
    expect(reglesMdp('motdepasse8')).toEqual({ longueur: true, chiffre: true });
  });
});

describe('dates', () => {
  it('plusJours traverse les fins de mois', () => {
    expect(plusJours('2026-12-29', 5)).toBe('2027-01-03');
    expect(plusJours('2028-02-27', 2)).toBe('2028-02-29');
  });
  it("partEcoulee mesure l'avancement de l'abonnement", () => {
    // Abonnement du 1er au 30 novembre (30 jours) ; le 15 → 15/30
    expect(partEcoulee('2026-11-01', '2026-11-30', new Date(2026, 10, 15))).toBeCloseTo(0.5, 5);
    expect(partEcoulee('2026-11-01', '2026-11-30', new Date(2026, 11, 5))).toBe(1);
    expect(partEcoulee(null, '2026-11-30')).toBe(0);
  });
});

describe('divers', () => {
  it('listeSports lit le JSON ou l’ancienne colonne', () => {
    expect(listeSports(['Musculation', 'Cardio'])).toEqual(['Musculation', 'Cardio']);
    expect(listeSports('Karaté')).toEqual(['Karaté']);
    expect(listeSports(null)).toEqual([]);
  });
  it('profilComplet demande taille, poids actuel et objectif', () => {
    const base = { taille_cm: 168, poids_actuel: 69.4, objectif: 'perte_poids' } as Profil;
    expect(profilComplet(base)).toBe(true);
    expect(profilComplet({ ...base, objectif: null })).toBe(false);
    expect(profilComplet(null)).toBe(false);
  });
  it('formatNombre garde les chiffres latins, même en arabe', () => {
    expect(formatNombre(72.5, 'fr')).toBe('72,5');
    expect(formatNombre(72.5, 'en')).toBe('72.5');
    expect(formatNombre(72.5, 'ar')).toMatch(/^72[.,٫]5$/);
  });
});
