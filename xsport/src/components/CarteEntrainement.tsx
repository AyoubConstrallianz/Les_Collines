import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { useProgrammes, useSeances } from '../lib/donnees';
import { prochainJour, resumeSemaine } from '../lib/entrainement';
import { lancerSeance } from '../lib/lancer';
import { useSeanceEnCours } from '../lib/seance';
import { Bouton, Carte } from './ui';

/** Tableau de bord : prochaine séance du programme suivi et séances de la semaine */
export function CarteEntrainement() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { session } = useSession();
  const enCours = useSeanceEnCours(session?.user.id);
  const { donnees: programmes } = useProgrammes();
  const { donnees: seances } = useSeances();
  const [charge, setCharge] = useState(false);
  if (enCours || !programmes) return null;

  const actif = programmes.find(p => p.actif);
  const suivant = actif ? prochainJour(actif.id, actif.contenu.jours.length, seances || []) : 0;
  const jour = actif?.contenu.jours[suivant];
  const semaine = resumeSemaine(seances || []);

  async function demarrer() {
    if (!session || !actif || !jour) return;
    setCharge(true);
    await lancerSeance(session.user.id, jour.nom, jour.exos, actif.id, suivant);
    navigate('/entrainement/seance');
  }

  return (
    <Carte titre={t('nav.entrainement')} className="carte-accent"
      action={<span className="texte-doux petit">{t('entrainement.semaine_resume', { count: semaine.nombre })}</span>}>
      {actif && jour ? (
        <>
          <div>
            <div className="abo-formule">{jour.nom}</div>
            <p className="texte-doux petit">{actif.nom} · {t('entrainement.nb_exercices', { count: jour.exos.length })}</p>
          </div>
          <Bouton chargement={charge} onClick={demarrer}>{t('entrainement.demarrer')}</Bouton>
        </>
      ) : (
        <>
          <p className="texte-doux">{t('entrainement.choisir_programme_texte')}</p>
          <Link className="btn btn-principal" to="/entrainement/programmes"><span>{t('entrainement.voir_programmes')}</span></Link>
        </>
      )}
    </Carte>
  );
}
