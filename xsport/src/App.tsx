import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FournisseurSession, useSession } from './lib/session';
import { Splash } from './components/Logo';
import { BarreOnglets } from './components/Navigation';
import { Bouton, Ecran, Message } from './components/ui';
import Connexion from './pages/Connexion';
import Activer from './pages/Activer';
import Oubli from './pages/Oubli';
import Accueil from './pages/Accueil';
import Abonnement from './pages/Abonnement';
import Profil from './pages/Profil';
import Reglages from './pages/Reglages';
import Confidentialite from './pages/Confidentialite';
import Statut from './pages/Statut';
import Poids from './pages/Poids';
import Mensurations from './pages/Mensurations';
import Photos from './pages/Photos';

// Le portail admin n'est chargé que par le super_admin
const Admin = lazy(() => import('./pages/Admin'));

function ErreurChargement() {
  const { t } = useTranslation();
  const { rafraichir, erreurMoi } = useSession();
  return (
    <Ecran>
      <Message ton="erreur">{/fetch|network/i.test(erreurMoi || '') ? t('common.erreur_reseau') : t('common.erreur')}</Message>
      <Bouton onClick={() => rafraichir()}>{t('common.reessayer')}</Bouton>
    </Ecran>
  );
}

/** Espace adhérent : connecté, compte XSPORT activé et non suspendu */
function GardeAdherent() {
  const { pret, session, moi, erreurMoi } = useSession();
  if (!pret) return <Splash />;
  if (!session) return <Navigate to="/connexion" replace />;
  if (erreurMoi && !moi) return <ErreurChargement />;
  if (!moi) return <Splash />;
  if (!moi.compte) return moi.admin ? <Navigate to="/admin" replace /> : <Statut type="aucun" />;
  if (moi.compte.statut === 'suspendu') return <Statut type="suspendu" />;
  if (moi.compte.statut === 'invite') return <Navigate to="/activer" replace />;
  return (
    <div className="coquille">
      <Outlet />
      <BarreOnglets />
    </div>
  );
}

/** Portail admin : super_admin uniquement (vérifié aussi par la base et par le serveur) */
function GardeAdmin() {
  const { pret, session, moi, erreurMoi } = useSession();
  if (!pret) return <Splash />;
  if (!session) return <Navigate to="/connexion" replace />;
  if (erreurMoi && !moi) return <ErreurChargement />;
  if (!moi) return <Splash />;
  if (!moi.admin) return <Statut type="refuse" />;
  return (
    <Suspense fallback={<Splash />}>
      <Admin />
    </Suspense>
  );
}

export default function App() {
  return (
    <FournisseurSession>
      <BrowserRouter basename="/xsport">
        <Routes>
          <Route path="/connexion" element={<Connexion />} />
          <Route path="/activer" element={<Activer />} />
          <Route path="/mot-de-passe-oublie" element={<Oubli />} />
          <Route path="/confidentialite" element={<Confidentialite />} />
          <Route path="/admin" element={<GardeAdmin />} />
          <Route element={<GardeAdherent />}>
            <Route path="/" element={<Accueil />} />
            <Route path="/progres" element={<Poids />} />
            <Route path="/progres/mensurations" element={<Mensurations />} />
            <Route path="/progres/photos" element={<Photos />} />
            <Route path="/abonnement" element={<Abonnement />} />
            <Route path="/profil" element={<Profil />} />
            <Route path="/reglages" element={<Reglages />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </FournisseurSession>
  );
}
