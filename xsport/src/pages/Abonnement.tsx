import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { formatDate, listeSports } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { CarteAbonnement, libelleFormule } from '../components/CarteAbonnement';
import { Carte, Ecran } from '../components/ui';

export default function Abonnement() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { moi } = useSession();
  const abo = moi?.abonnement;
  const c = moi?.client;
  if (!abo || !c) return null;
  const sports = listeSports(c.sports);
  const court: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };

  return (
    <Ecran titre={t('abonnement.titre')}>
      <CarteAbonnement abo={abo} sports={sports} />

      <Carte>
        <dl className="valeurs">
          {abo.type ? <div><dt>{t('abonnement.formule')}</dt><dd>{libelleFormule(abo.type, t)}</dd></div> : null}
          {abo.debut ? <div><dt>{t('abonnement.debut')}</dt><dd>{formatDate(abo.debut, l)}</dd></div> : null}
          {abo.fin ? <div><dt>{t('abonnement.fin')}</dt><dd>{formatDate(abo.fin, l)}</dd></div> : null}
          {sports.length ? <div><dt>{t('abonnement.disciplines')}</dt><dd>{sports.join(', ')}</dd></div> : null}
        </dl>
        {c.date_inscription ? <p className="texte-doux petit">{t('abonnement.inscription', { date: formatDate(c.date_inscription, l) })}</p> : null}
      </Carte>

      <Carte titre={t('abonnement.historique')}>
        {abo.historique.length ? (
          <ol className="historique">
            {abo.historique.map((h, i) => (
              <li key={`${h.debut}-${i}`}>
                <span className="historique-type">{libelleFormule(h.type, t)}</span>
                <span className="historique-dates">{formatDate(h.debut, l, court)} → {h.fin ? formatDate(h.fin, l, court) : '—'}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="texte-doux">{t('abonnement.historique_vide')}</p>
        )}
      </Carte>

      <p className="note-bas">{t('abonnement.info')}</p>
    </Ecran>
  );
}
