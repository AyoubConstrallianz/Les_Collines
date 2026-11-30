import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { useProgrammes } from '../lib/donnees';
import { recommander } from '../exercices/modeles';
import { BoutonReglages } from '../components/BoutonReglages';
import { OngletsEntrainement } from '../components/Exercices';
import { Carte, Ecran, Pastille } from '../components/ui';

/** Mes programmes et programmes tout prêts */
export default function Programmes() {
  const { t } = useTranslation();
  const { moi } = useSession();
  const { donnees } = useProgrammes();
  const modeles = recommander(moi?.profil?.objectif, moi?.profil?.niveau);
  const objectif = moi?.profil?.objectif;

  return (
    <Ecran titre={t('entrainement.titre')} actions={<BoutonReglages />}>
      <OngletsEntrainement />

      <Carte titre={t('entrainement.mes_programmes')} action={<Link className="lien-carte" to="/entrainement/programmes/nouveau">{t('entrainement.creer')}</Link>}>
        {donnees?.length ? (
          <div className="liste-cartes">
            {donnees.map(p => (
              <Link key={p.id} className="carte-lien" to={`/entrainement/programmes/${p.id}`}>
                <span className="carte-lien-texte">
                  <b>{p.nom}</b>
                  <small>{t('entrainement.nb_jours', { count: p.contenu.jours.length })}{p.coach_id ? ` · ${t('messages.par_coach')}` : ''}</small>
                </span>
                {p.actif ? <Pastille ton="ok">{t('entrainement.suivi')}</Pastille> : null}
              </Link>
            ))}
          </div>
        ) : (
          <p className="texte-doux">{donnees ? t('entrainement.aucun_programme') : t('common.chargement')}</p>
        )}
      </Carte>

      <Carte titre={t('entrainement.programmes_prets')}>
        <p className="texte-doux petit">{objectif ? t('entrainement.tri_objectif', { objectif: t(`profil.obj_${objectif}`) }) : t('entrainement.tri_sans_objectif')}</p>
        <div className="liste-cartes">
          {modeles.map((m, i) => (
            <Link key={m.id} className="carte-lien carte-lien-modele" to={`/entrainement/programmes/modele-${m.id}`}>
              <span className="carte-lien-texte">
                <b>{t(`modeles.${m.id}_nom`)}</b>
                <small>{t(`modeles.${m.id}_desc`)}</small>
                <small className="carte-lien-infos">
                  {t(`profil.niv_${m.niveau}`)} · {t('entrainement.par_semaine', { count: m.parSemaine })}
                </small>
              </span>
              {i === 0 && objectif ? <Pastille ton="ok">{t('entrainement.conseille')}</Pastille> : null}
            </Link>
          ))}
        </div>
      </Carte>
    </Ecran>
  );
}
