import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Abonnement } from '../lib/types';
import { formatDate, partEcoulee, plusJours } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { Carte, Pastille, type Ton } from './ui';

const TONS: Record<Abonnement['statut'], Ton> = { actif: 'ok', grace: 'attention', expire: 'alerte', aucun: 'neutre', suspendu: 'alerte' };

export function libelleFormule(type: string | null, t: (k: string) => string): string {
  if (!type) return '';
  const cle = `abonnement.type_${type}`;
  const v = t(cle);
  return v === cle ? type : v;
}

export function CarteAbonnement({ abo, sports, lienDetail }: { abo: Abonnement; sports: string[]; lienDetail?: boolean }) {
  const { t } = useTranslation();
  const l = langueActuelle();
  const part = abo.statut === 'actif' ? partEcoulee(abo.debut, abo.fin) : abo.statut === 'grace' || abo.statut === 'expire' ? 1 : 0;
  const titre = [sports.join(' · '), libelleFormule(abo.type, t)].filter(Boolean).join(' · ');

  let pied: ReactNode = null;
  if (abo.statut === 'actif' && abo.fin) {
    pied = (
      <div className="abo-pied">
        <span>{t('abonnement.valable_jusqu', { date: formatDate(abo.fin, l) })}</span>
        <b>{t('abonnement.reste', { count: Math.max(0, abo.jours_restants ?? 0) })}</b>
      </div>
    );
  } else if (abo.statut === 'grace' && abo.fin) {
    pied = <p className="abo-texte">{t('abonnement.grace_texte', { date: formatDate(plusJours(abo.fin, abo.grace_jours ?? 5), l) })}</p>;
  } else if (abo.statut === 'expire') {
    pied = <p className="abo-texte">{abo.fin ? t('abonnement.fini_le', { date: formatDate(abo.fin, l) }) + '. ' : ''}{t('abonnement.expire_texte')}</p>;
  } else if (abo.statut === 'aucun') {
    pied = <p className="abo-texte">{t('abonnement.aucun_texte')}</p>;
  } else if (abo.statut === 'suspendu') {
    pied = <p className="abo-texte">{t('abonnement.suspendu_texte')}</p>;
  }

  return (
    <Carte
      className="carte-abo"
      titre={t('abonnement.titre')}
      action={<Pastille ton={TONS[abo.statut]}>{t(`abonnement.statut_${abo.statut}`)}</Pastille>}
    >
      {titre ? <div className="abo-formule">{titre}</div> : null}
      {abo.statut !== 'aucun' && abo.statut !== 'suspendu' ? (
        <div className={`barre barre-${abo.statut}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(part * 100)}>
          <i style={{ width: `${Math.round(part * 100)}%` }} />
        </div>
      ) : null}
      {pied}
      {lienDetail ? <Link className="lien-carte" to="/abonnement">{t('abonnement.voir')}</Link> : null}
    </Carte>
  );
}
