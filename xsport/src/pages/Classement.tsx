import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { estErreurReseau } from '../lib/donnees';
import { formatNombre } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { participerClassement, useClassement, useProgression } from '../motivation/donnees';
import { Bouton, Carte, Ecran, Message, Segment } from '../components/ui';

/** Classement des adhérents volontaires : prénom + initiale, points et séances seulement */
export default function Classement() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { donnees: p, charger: chargerProgression } = useProgression();
  const actif = !!p?.classement;
  const [periode, setPeriode] = useState<'mois' | 'total'>('mois');
  const { donnees: liste, erreur, charger } = useClassement(periode, actif);
  const [charge, setCharge] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function basculer(oui: boolean) {
    setMessage(null);
    setCharge(true);
    try {
      await participerClassement(oui);
      await chargerProgression();
      if (oui) await charger();
    } catch (e) {
      setMessage(estErreurReseau(e) ? t('common.erreur_reseau') : t('common.erreur'));
    } finally {
      setCharge(false);
    }
  }

  if (!p) return <Ecran retour titre={t('motivation.classement')}><p className="texte-doux">{t('common.chargement')}</p></Ecran>;

  if (!actif) {
    return (
      <Ecran retour titre={t('motivation.classement')}>
        <Carte className="carte-accent">
          <div className="abo-formule">🏆 {t('motivation.rejoindre_titre')}</div>
          <p className="texte-doux">{t('motivation.rejoindre_texte')}</p>
          <ul className="points">
            <li>{t('motivation.visible_nom')}</li>
            <li>{t('motivation.visible_points')}</li>
            <li>{t('motivation.jamais_visible')}</li>
          </ul>
          {message ? <Message ton="erreur">{message}</Message> : null}
          <Bouton chargement={charge} onClick={() => basculer(true)}>{t('motivation.participer')}</Bouton>
          <p className="texte-doux petit">{t('motivation.quitter_quand')}</p>
        </Carte>
      </Ecran>
    );
  }

  return (
    <Ecran retour titre={t('motivation.classement')}>
      <Segment<'mois' | 'total'> label={t('motivation.periode')} valeur={periode} onChange={setPeriode}
        options={[{ valeur: 'mois', texte: t('motivation.ce_mois') }, { valeur: 'total', texte: t('motivation.depuis_debut') }]} />
      {erreur ? <Message ton="erreur">{estErreurReseau(erreur) ? t('common.erreur_reseau') : t('common.erreur')}</Message> : null}
      <Carte>
        {liste?.length ? (
          <ol className="classement">
            {liste.map(x => (
              <li key={`${x.rang}-${x.nom}`} className={x.moi ? 'moi' : ''}>
                <span className={`rang rang-${x.rang <= 3 ? x.rang : 'n'}`}>{x.rang <= 3 ? ['🥇', '🥈', '🥉'][x.rang - 1] : x.rang}</span>
                <span className="classement-nom"><b><bdi>{x.nom}</bdi></b>{x.moi ? <small className="accent"> · {t('motivation.vous')}</small> : null}
                  <small className="texte-doux">{t('motivation.nb_seances', { count: x.seances })}</small>
                </span>
                <b className="classement-points">{formatNombre(x.points, l, 0)}</b>
              </li>
            ))}
          </ol>
        ) : <p className="texte-doux">{liste ? t('motivation.classement_vide') : t('common.chargement')}</p>}
      </Carte>
      <p className="texte-doux petit">{t('motivation.classement_regle')}</p>
      {message ? <Message ton="erreur">{message}</Message> : null}
      <Bouton variante="lien" chargement={charge} onClick={() => basculer(false)}>{t('motivation.ne_plus_participer')}</Bouton>
    </Ecran>
  );
}
