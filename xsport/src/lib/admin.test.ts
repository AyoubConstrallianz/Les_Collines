import { describe, expect, it } from 'vitest';
import { correspond, etatAbonnement, filtrer, normaliser, statistiques } from './admin';
import type { LigneAdmin } from './types';

const ligne = (x: Partial<LigneAdmin>): LigneAdmin => ({
  client_id: crypto.randomUUID(), numero: null, prenom: '', nom: '', telephone: null, email_fiche: null,
  statut_client: 'Actif', abo_fin: null, xs_statut: null, xs_email: null, xs_langue: null, invite_le: null, active_le: null, ...x
});

const L = [
  ligne({ numero: 1042, prenom: 'Salma', nom: 'Bennani', telephone: '06 61 00 11 22', xs_statut: 'actif', xs_email: 'salma@exemple.ma' }),
  ligne({ numero: 1043, prenom: 'Youssef', nom: 'Alaoui', telephone: '0662334455' }),
  ligne({ numero: 987, prenom: 'Karim', nom: 'El Idrissi', email_fiche: 'karim@exemple.ma', xs_statut: 'invite', xs_email: 'karim@exemple.ma' }),
  ligne({ numero: 611, prenom: 'Nadia', nom: 'Tazi', xs_statut: 'suspendu', xs_email: 'nadia@exemple.ma' })
];

describe('recherche', () => {
  it('ignore accents et majuscules', () => {
    expect(normaliser('  Éléonore  ÇA ')).toBe('eleonore ca');
  });
  it('trouve par prénom, nom (dans les deux ordres), numéro exact, téléphone, e-mail', () => {
    expect(correspond(L[0], 'salma')).toBe(true);
    expect(correspond(L[0], 'bennani salma')).toBe(true);
    expect(correspond(L[0], '1042')).toBe(true);
    expect(correspond(L[0], '104')).toBe(false);
    expect(correspond(L[0], '0661')).toBe(true);
    expect(correspond(L[2], 'karim@')).toBe(true);
    expect(correspond(L[1], 'salma')).toBe(false);
  });
});

describe('filtres', () => {
  it('sépare non invités, invités, actifs, suspendus', () => {
    expect(filtrer(L, '', 'tous')).toHaveLength(4);
    expect(filtrer(L, '', 'non').map(l => l.numero)).toEqual([1043]);
    expect(filtrer(L, '', 'invites').map(l => l.numero)).toEqual([987]);
    expect(filtrer(L, '', 'actifs').map(l => l.numero)).toEqual([1042]);
    expect(filtrer(L, '', 'suspendus').map(l => l.numero)).toEqual([611]);
    expect(filtrer(L, 'karim', 'actifs')).toHaveLength(0);
  });
  it('compte les statistiques', () => {
    expect(statistiques(L)).toEqual({ actifs: 1, attente: 1, sansEmail: 1, suspendus: 1 });
  });
});

describe('etatAbonnement', () => {
  const auj = new Date(2026, 10, 28);
  it('classe selon la date de fin', () => {
    expect(etatAbonnement(null, auj)).toBe('aucun');
    expect(etatAbonnement('2026-11-27', auj)).toBe('expire');
    expect(etatAbonnement('2026-11-28', auj)).toBe('bientot');
    expect(etatAbonnement('2026-12-05', auj)).toBe('bientot');
    expect(etatAbonnement('2026-12-06', auj)).toBe('ok');
  });
});
