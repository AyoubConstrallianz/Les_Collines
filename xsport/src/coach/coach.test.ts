/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { correspondNom, dansDiscussion, fusionner, grouperParJour, joursDepuis, textePropre, totauxParJour, trierAdherents, type MessageXs } from './messages';

const m = (id: number, created_at: string, auteur = 'a'): MessageXs =>
  ({ id, adherent: 'a', coach: 'c', auteur, texte: `m${id}`, seance_id: null, created_at, lu_le: null });

describe('messagerie', () => {
  it('fusionne sans doublon et trie du plus ancien au plus récent', () => {
    const l = fusionner([m(2, '2026-11-30T10:00:00Z'), m(1, '2026-11-30T09:00:00Z')], [m(2, '2026-11-30T10:00:00Z'), m(3, '2026-11-30T11:00:00Z')]);
    expect(l.map(x => x.id)).toEqual([1, 2, 3]);
  });

  it('regroupe les messages par jour', () => {
    const g = grouperParJour([m(1, '2026-11-29T10:00:00'), m(2, '2026-11-29T18:00:00'), m(3, '2026-11-30T08:00:00')]);
    expect(g.map(x => [x.jour, x.messages.length])).toEqual([['2026-11-29', 2], ['2026-11-30', 1]]);
  });

  it('compte les jours écoulés', () => {
    const auj = new Date('2026-11-30T15:00:00');
    expect(joursDepuis('2026-11-30T01:00:00', auj)).toBe(0);
    expect(joursDepuis('2026-11-29T23:00:00', auj)).toBe(1);
    expect(joursDepuis('2026-11-20T12:00:00', auj)).toBe(10);
  });

  it('reconnaît la discussion d’un message', () => {
    expect(dansDiscussion(m(1, '2026-11-30T10:00:00Z'), 'c')).toBe(true);
    expect(dansDiscussion(m(1, '2026-11-30T10:00:00Z'), 'x')).toBe(false);
  });

  it('refuse un message vide ou trop long', () => {
    expect(textePropre('  bonjour \n')).toBe('bonjour');
    expect(textePropre('   ')).toBeNull();
    expect(textePropre('x'.repeat(2001))).toBeNull();
  });
});

describe('espace coach', () => {
  it('additionne la nutrition par jour', () => {
    expect(totauxParJour([{ date: 'j1', kcal: 500.4, proteines: 20 }, { date: 'j1', kcal: 300, proteines: 10.6 }, { date: 'j2', kcal: 100, proteines: 1 }]))
      .toEqual({ j1: { kcal: 800, proteines: 31 }, j2: { kcal: 100, proteines: 1 } });
  });

  it('met en tête les messages non lus puis les séances récentes', () => {
    const a = (prenom: string, non_lus: number, derniere_seance: string | null) => ({ prenom, nom: 'X', non_lus, derniere_seance });
    expect(trierAdherents([a('Ali', 0, '2026-11-01'), a('Sara', 2, null), a('Omar', 0, '2026-11-29'), a('Badr', 0, null)]).map(x => x.prenom))
      .toEqual(['Sara', 'Omar', 'Ali', 'Badr']);
  });

  it('cherche sans accents, par nom ou numéro', () => {
    const x = { prenom: 'Hélène', nom: 'Benali', numero: 107 };
    expect(correspondNom(x, 'helene')).toBe(true);
    expect(correspondNom(x, 'benali hel')).toBe(true);
    expect(correspondNom(x, '107')).toBe(true);
    expect(correspondNom(x, 'karim')).toBe(false);
  });
});

describe('script 72 : vie privée', () => {
  const sql = readFileSync(fileURLToPath(new URL('../../../supabase/72_xsport_coach.sql', import.meta.url)), 'utf8');
  const tablesCoach = (sql.match(/FOREACH t IN ARRAY ARRAY\[([^\]]+)\]/) || [])[1] || '';

  it('le coach lit les données de suivi…', () => {
    for (const t of ['xs_pesees', 'xs_mensurations', 'xs_seances', 'xs_series', 'xs_programmes', 'xs_repas', 'xs_eau']) expect(tablesCoach).toContain(`'${t}'`);
  });

  it('…mais jamais les photos de progression ni les données personnelles annexes', () => {
    for (const t of ['xs_photos', 'xs_favoris', 'xs_aliments', 'xs_classement']) expect(tablesCoach).not.toContain(t);
    expect(sql).not.toMatch(/xs_photos_select/);
  });

  it('les fichiers des autres ne sont lisibles que pour les photos de profil (avatar-…)', () => {
    const regle = sql.slice(sql.indexOf('CREATE POLICY "xsport_lire"'), sql.indexOf('RAISE NOTICE', sql.indexOf('CREATE POLICY "xsport_lire"')));
    const avatar = regle.indexOf("storage.filename(name) LIKE 'avatar-%' AND (");
    expect(avatar).toBeGreaterThan(0);
    // L'administrateur et les contacts n'apparaissent qu'à l'intérieur de la condition « avatar »
    expect(regle.indexOf('super_admin')).toBeGreaterThan(avatar);
    expect(regle.indexOf('xs_contacts')).toBeGreaterThan(avatar);
    expect(regle.match(/\bOR\b/g)?.length).toBe(2);
  });

  it('le partage peut être arrêté par l’adhérent', () => {
    expect(sql).toMatch(/a\.partage_coach/);
    expect(sql).toMatch(/FUNCTION public\.xs_partage_coach/);
  });
});
