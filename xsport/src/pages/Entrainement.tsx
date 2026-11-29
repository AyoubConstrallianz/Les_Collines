import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { useProgrammes, useSeances } from '../lib/donnees';
import { prochainJour, resumeSemaine } from '../lib/entrainement';
import { lancerSeance, lancerSeanceLibre } from '../lib/lancer';
import { useSeanceEnCours } from '../lib/seance';
import { recommander } from '../exercices/modeles';
import { formatDate, formatNombre } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { BoutonReglages } from '../components/BoutonReglages';
import { OngletsEntrainement, useDuree } from '../components/Exercices';
import { Bouton, Carte, Ecran } from '../components/ui';
import { CarteSeanceEnCours } from '../components/SeanceEnCours';

export default function Entrainement() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const navigate = useNavigate();
  const { moi, session } = useSession();
  const { donnees: programmes } = useProgrammes();
  const { donnees: seances } = useSeances();
  const enCours = useSeanceEnCours(session?.user.id);
  const [charge, setCharge] = useState<string | null>(null);
  const duree = useDuree();
  const actif = programmes?.find(p => p.actif);
  const suivant = actif ? prochainJour(actif.id, actif.contenu.jours.length, seances || []) : 0;
  const jour = actif?.contenu.jours[suivant];
  const semaine = resumeSemaine(seances || []);
  const conseil = recommander(moi?.profil?.objectif, moi?.profil?.niveau)[0];

  async function demarrerProgramme() {
    if (!session || !actif || !jour) return;
    if (enCours) return navigate('/entrainement/seance');
    setCharge('prog');
    await lancerSeance(session.user.id, jour.nom, jour.exos, actif.id, suivant);
    navigate('/entrainement/seance');
  }

  async function demarrerLibre() {
    if (!session) return;
    if (enCours) return navigate('/entrainement/seance');
    await lancerSeanceLibre(session.user.id, t('entrainement.seance_libre'));
    navigate('/entrainement/seance');
  }

  return (
    <Ecran titre={t('entrainement.titre')} actions={<BoutonReglages />}>
      <OngletsEntrainement />
      <CarteSeanceEnCours />

      {actif && jour ? (
        <Carte titre={t('entrainement.prochaine_seance')} className={enCours ? '' : 'carte-accent'}
          action={<Link className="lien-carte" to={`/entrainement/programmes/${actif.id}`}>{t('entrainement.voir_programme')}</Link>}>
          <div className="abo-formule">{jour.nom}</div>
          <p className="texte-doux petit">{actif.nom} · {t('entrainement.nb_exercices', { count: jour.exos.length })}</p>
          {!enCours ? <Bouton chargement={charge === 'prog'} onClick={demarrerProgramme}>{t('entrainement.demarrer')}</Bouton> : null}
        </Carte>
      ) : programmes ? (
        <Carte titre={t('entrainement.choisir_programme')} className="carte-accent">
          <p className="texte-doux">{t('entrainement.choisir_programme_texte')}</p>
          <Link className="carte-lien carte-lien-modele" to={`/entrainement/programmes/modele-${conseil.id}`}>
            <span className="carte-lien-texte">
              <b>{t(`modeles.${conseil.id}_nom`)}</b>
              <small>{t(`modeles.${conseil.id}_desc`)}</small>
            </span>
          </Link>
          <Link className="btn btn-principal" to="/entrainement/programmes"><span>{t('entrainement.voir_programmes')}</span></Link>
        </Carte>
      ) : null}

      {!enCours ? <Bouton variante="secondaire" onClick={demarrerLibre}>{t('entrainement.seance_libre_bouton')}</Bouton> : null}

      <Carte titre={t('entrainement.cette_semaine')}>
        <div className="chiffres">
          <div><span>{t('entrainement.seances')}</span><b>{semaine.nombre}</b></div>
          <div><span>{t('entrainement.duree')}</span><b>{duree(semaine.duree_s)}</b></div>
          <div><span>{t('entrainement.volume')}</span><b>{formatNombre(semaine.volume, l, 0)} kg</b></div>
        </div>
      </Carte>

      <Carte titre={t('entrainement.dernieres_seances')} action={seances?.length ? <Link className="lien-carte" to="/entrainement/historique">{t('accueil.voir_tout')}</Link> : undefined}>
        {seances?.length ? (
          <ul className="liste-mesures">
            {seances.slice(0, 3).map(x => (
              <li key={x.id}>
                <Link className="ligne-mesure ligne-mesure-detail" to={`/entrainement/historique?s=${x.id}`}>
                  <span className="ligne-date"><b>{x.nom}</b></span>
                  <span className="texte-doux petit">
                    {formatDate(x.debut, l, { weekday: 'short', day: 'numeric', month: 'short' })} · {duree(x.duree_s)} · {t('entrainement.nb_series', { count: x.nb_series })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="texte-doux">{seances ? t('entrainement.aucune_seance') : t('common.chargement')}</p>
        )}
      </Carte>
    </Ecran>
  );
}
