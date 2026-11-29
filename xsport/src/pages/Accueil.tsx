import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { formatDate, formatNombre, listeSports, profilComplet } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { Avatar } from '../components/Avatar';
import { CarteAbonnement } from '../components/CarteAbonnement';
import { Carte, Ecran } from '../components/ui';
import { BoutonReglages } from '../components/BoutonReglages';

export default function Accueil() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { moi } = useSession();
  const c = moi?.client;
  const p = moi?.profil;
  if (!moi || !c || !moi.abonnement) return null;

  const ligne = [
    c.numero_adherent ? t('accueil.adherent', { numero: c.numero_adherent }) : '',
    c.date_inscription ? t('accueil.depuis', { date: formatDate(c.date_inscription, l, { month: 'long', year: 'numeric' }) }) : ''
  ].filter(Boolean).join(' · ');

  return (
    <Ecran actions={<BoutonReglages />}>
      <div className="bonjour">
        <Avatar chemin={p?.photo_path} prenom={c.prenom} nom={c.nom} taille={56} />
        <div className="bonjour-texte">
          <h1 className="titre-l">{t('accueil.bonjour', { prenom: c.prenom })}</h1>
          {ligne ? <p className="texte-doux petit">{ligne}</p> : null}
        </div>
      </div>

      <CarteAbonnement abo={moi.abonnement} sports={listeSports(c.sports)} lienDetail />

      {profilComplet(p) && p ? (
        <Carte titre={t('profil.corps')} action={<Link className="lien-carte" to="/profil">{t('common.modifier')}</Link>}>
          <dl className="valeurs">
            <div><dt>{t('accueil.objectif')}</dt><dd className="accent">{t(`profil.obj_${p.objectif}`)}</dd></div>
            <div>
              <dt>{t('accueil.poids')}</dt>
              <dd>
                {p.poids_cible
                  ? t('accueil.poids_vers', { actuel: formatNombre(p.poids_actuel, l), cible: formatNombre(p.poids_cible, l) })
                  : `${formatNombre(p.poids_actuel, l)} ${t('profil.unite_kg')}`}
              </dd>
            </div>
          </dl>
        </Carte>
      ) : (
        <Carte titre={t('accueil.completer_titre')}>
          <p className="texte-doux">{t('accueil.completer_texte')}</p>
          <Link className="btn btn-principal" to="/profil?modifier=1"><span>{t('accueil.completer_bouton')}</span></Link>
        </Carte>
      )}

      <Carte titre={t('accueil.bientot_titre')} className="carte-discrete">
        <p className="texte-doux">{t('accueil.bientot_texte')}</p>
      </Carte>
    </Ecran>
  );
}
