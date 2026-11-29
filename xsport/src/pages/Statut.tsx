import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { Bouton } from '../components/ui';
import { EnteteAuth } from '../components/EnteteAuth';

/** Écran affiché quand le compte n'a pas (ou plus) accès à XSPORT */
export default function Statut({ type }: { type: 'suspendu' | 'aucun' | 'refuse' }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { deconnecter } = useSession();
  const titre = type === 'suspendu' ? t('statut.suspendu_titre') : t('statut.aucun_titre');
  const texte = type === 'suspendu' ? t('statut.suspendu_texte') : type === 'refuse' ? t('admin.acces_refuse') : t('statut.aucun_texte');
  return (
    <main className="ecran ecran-auth">
      <EnteteAuth />
      <div className="auth-intro">
        <h1 className="titre-xl">{titre}</h1>
        <p className="texte-doux">{texte}</p>
      </div>
      <Bouton variante="secondaire" onClick={async () => { await deconnecter(); navigate('/connexion', { replace: true }); }}>
        {t('common.deconnexion')}
      </Bouton>
    </main>
  );
}
