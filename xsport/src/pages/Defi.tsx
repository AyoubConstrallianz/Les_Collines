import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { estErreurReseau } from '../lib/donnees';
import { formatDate, formatNombre } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { classementDefi, participerDefi, useDefis, type LigneClassementDefi } from '../salle/donnees';
import { partDefi } from '../salle/salle';
import { EtatDefi, useTexteDefi } from '../components/Defis';
import { Bouton, Carte, Ecran, Message } from '../components/ui';

/** Un défi de la salle : progression, inscription, classement des participants */
export default function Defi() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { id = '' } = useParams();
  const { donnees, charger } = useDefis();
  const texte = useTexteDefi();
  const [classement, setClassement] = useState<LigneClassementDefi[] | null>(null);
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [confirmer, setConfirmer] = useState(false);
  const d = donnees?.find(x => String(x.id) === id);

  useEffect(() => {
    if (!d?.participe) {
      setClassement(null);
      return;
    }
    let actif = true;
    classementDefi(d.id).then(c => actif && setClassement(c)).catch(() => actif && setClassement([]));
    return () => {
      actif = false;
    };
  }, [d?.id, d?.participe, d?.valeur]);

  if (!donnees) return <Ecran retour titre={t('salle.defis')}><p className="texte-doux">{t('common.chargement')}</p></Ecran>;
  if (!d) return <Navigate to="/motivation" replace />;
  const defi = d;

  async function participer(oui: boolean) {
    setCharge(true);
    setErreur(null);
    try {
      await participerDefi(defi.id, oui);
      await charger();
      setConfirmer(false);
      window.dispatchEvent(new Event('xs-progres'));
    } catch (e) {
      setErreur(estErreurReseau(e) ? t('common.erreur_reseau') : t('common.erreur'));
    } finally {
      setCharge(false);
    }
  }

  return (
    <Ecran retour titre={defi.titre}>
      <Carte className={defi.reussi_le ? 'carte-accent' : ''} titre={t('salle.objectif')} action={<EtatDefi d={defi} />}>
        <div className="abo-formule">{texte(defi, false)}</div>
        <p className="texte-doux petit">
          {t('salle.periode', { debut: formatDate(defi.debut, l, { day: 'numeric', month: 'long' }), fin: formatDate(defi.fin, l, { day: 'numeric', month: 'long' }) })}
          {' · '}{t('salle.recompense', { n: defi.points })}{' · '}{t('salle.participants', { count: defi.participants })}
        </p>
        {defi.description ? <p className="texte-pre" dir="auto">{defi.description}</p> : null}
        {defi.etat !== 'a_venir' ? (
          <>
            <div className="nutriment-tete"><span>{t('salle.ma_progression')}</span><b>{texte(defi)}</b></div>
            <div className="barre"><i style={{ width: `${partDefi(defi) * 100}%` }} /></div>
          </>
        ) : null}
        {defi.reussi_le ? <p className="accent">🏆 {t('salle.bravo', { n: defi.points })}</p> : null}
        {erreur ? <Message ton="erreur">{erreur}</Message> : null}
        {!defi.participe ? (
          defi.etat !== 'termine' ? <Bouton chargement={charge} onClick={() => participer(true)}>{t('salle.participer')}</Bouton> : null
        ) : confirmer ? (
          <div className="confirmer">
            <span>{t('salle.quitter_confirmer')}</span>
            <div className="rangee-boutons">
              <Bouton variante="secondaire" onClick={() => setConfirmer(false)}>{t('common.annuler')}</Bouton>
              <Bouton variante="danger" chargement={charge} onClick={() => participer(false)}>{t('salle.quitter')}</Bouton>
            </div>
          </div>
        ) : (
          <Bouton variante="lien" onClick={() => setConfirmer(true)}>{t('salle.quitter')}</Bouton>
        )}
        <p className="texte-doux petit">{t('salle.calcul_base')}</p>
      </Carte>

      {defi.participe ? (
        <Carte titre={t('salle.classement_defi')}>
          {!classement ? <p className="texte-doux">{t('common.chargement')}</p> : (
            <ol className="classement">
              {classement.map((c, i) => (
                <li key={i} className={c.moi ? 'moi' : ''}>
                  <span className={`rang rang-${c.rang}`}>{c.rang <= 3 ? ['🥇', '🥈', '🥉'][c.rang - 1] : c.rang}</span>
                  <span className="classement-nom"><b><bdi>{c.nom}</bdi></b>{c.reussi ? <small className="accent">✓ {t('salle.reussi')}</small> : null}</span>
                  <span className="classement-points">{formatNombre(c.valeur, l, 0)}</span>
                </li>
              ))}
            </ol>
          )}
          <p className="texte-doux petit">{t('salle.classement_aide')}</p>
        </Carte>
      ) : (
        <p className="texte-doux petit">{t('salle.classement_reserve')}</p>
      )}
    </Ecran>
  );
}
