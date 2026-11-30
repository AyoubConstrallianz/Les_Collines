import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FournisseurSession, useSession } from './lib/session';
import { Splash } from './components/Logo';
import { BarreOnglets, BarreOngletsCoach } from './components/Navigation';
import { useSuiviMessages } from './coach/donnees';
import { CelebrationBadges } from './components/Motivation';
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
// Entraînement : chargé à la première visite de l'onglet
const Entrainement = lazy(() => import('./pages/Entrainement'));
const Programmes = lazy(() => import('./pages/Programmes'));
const Programme = lazy(() => import('./pages/Programme'));
const Exercices = lazy(() => import('./pages/Exercices'));
const Exercice = lazy(() => import('./pages/Exercice'));
const Seance = lazy(() => import('./pages/Seance'));
const Historique = lazy(() => import('./pages/Historique'));
// Nutrition
const Nutrition = lazy(() => import('./pages/Nutrition'));
const AjouterAliment = lazy(() => import('./pages/AjouterAliment'));
const AlimentPerso = lazy(() => import('./pages/AlimentPerso'));
const ObjectifsNutrition = lazy(() => import('./pages/ObjectifsNutrition'));
// Cardio et motivation
const Cardio = lazy(() => import('./pages/Cardio'));
const Motivation = lazy(() => import('./pages/Motivation'));
const Classement = lazy(() => import('./pages/Classement'));
// Machines (QR codes) et défis de la salle
const Machine = lazy(() => import('./pages/Machine'));
const Defi = lazy(() => import('./pages/Defi'));
// Aide (questions fréquentes)
const Aide = lazy(() => import('./pages/Aide'));
// Messages et annonces (adhérent et coach)
const Messages = lazy(() => import('./pages/Messages'));
const PageDiscussion = lazy(() => import('./pages/Messages').then(m => ({ default: m.PageDiscussion })));
const PageAnnonces = lazy(() => import('./pages/Messages').then(m => ({ default: m.PageAnnonces })));
// Espace coach
const CoachAccueil = lazy(() => import('./pages/coach/CoachAccueil'));
const CoachAdherent = lazy(() => import('./pages/coach/CoachAdherent'));
const CoachProgramme = lazy(() => import('./pages/coach/CoachProgramme'));
const CoachProfil = lazy(() => import('./pages/coach/CoachProfil'));

/** Compteurs de messages et réception en direct (monté une fois par espace) */
function SuiviMessages() {
  useSuiviMessages(true);
  return null;
}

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
  const lieu = useLocation();
  if (!pret) return <Splash />;
  if (!session) return <Navigate to={lieu.pathname.startsWith('/m/') ? `/connexion?suite=${encodeURIComponent(lieu.pathname)}` : '/connexion'} replace />;
  if (erreurMoi && !moi) return <ErreurChargement />;
  if (!moi) return <Splash />;
  if (!moi.compte) return moi.admin ? <Navigate to="/admin" replace /> : <Statut type="aucun" />;
  if (moi.compte.statut === 'suspendu') return <Statut type="suspendu" />;
  if (moi.compte.statut === 'invite') return <Navigate to="/activer" replace />;
  if (moi.compte.role === 'coach') return <Navigate to="/coach" replace />;
  return (
    <div className="coquille">
      <Suspense fallback={<main className="ecran"><p className="texte-doux">…</p></main>}>
        <Outlet />
      </Suspense>
      <BarreOnglets />
      <CelebrationBadges />
      <SuiviMessages />
    </div>
  );
}

/** Espace coach : compte coach activé et non suspendu */
function GardeCoach() {
  const { pret, session, moi, erreurMoi } = useSession();
  if (!pret) return <Splash />;
  if (!session) return <Navigate to="/connexion" replace />;
  if (erreurMoi && !moi) return <ErreurChargement />;
  if (!moi) return <Splash />;
  if (!moi.compte) return moi.admin ? <Navigate to="/admin" replace /> : <Statut type="aucun" />;
  if (moi.compte.statut === 'suspendu') return <Statut type="suspendu" />;
  if (moi.compte.statut === 'invite') return <Navigate to="/activer" replace />;
  if (moi.compte.role !== 'coach') return <Navigate to="/" replace />;
  return (
    <div className="coquille">
      <Suspense fallback={<main className="ecran"><p className="texte-doux">…</p></main>}>
        <Outlet />
      </Suspense>
      <BarreOngletsCoach />
      <SuiviMessages />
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
            <Route path="/entrainement" element={<Entrainement />} />
            <Route path="/entrainement/programmes" element={<Programmes />} />
            <Route path="/entrainement/programmes/:id" element={<Programme />} />
            <Route path="/entrainement/exercices" element={<Exercices />} />
            <Route path="/entrainement/exercices/:id" element={<Exercice />} />
            <Route path="/entrainement/seance" element={<Seance />} />
            <Route path="/entrainement/historique" element={<Historique />} />
            <Route path="/entrainement/cardio" element={<Cardio />} />
            <Route path="/motivation" element={<Motivation />} />
            <Route path="/motivation/classement" element={<Classement />} />
            <Route path="/motivation/defis/:id" element={<Defi />} />
            <Route path="/m/:code" element={<Machine />} />
            <Route path="/aide" element={<Aide />} />
            <Route path="/nutrition" element={<Nutrition />} />
            <Route path="/nutrition/ajouter" element={<AjouterAliment />} />
            <Route path="/nutrition/aliment" element={<AlimentPerso />} />
            <Route path="/nutrition/objectifs" element={<ObjectifsNutrition />} />
            <Route path="/progres" element={<Poids />} />
            <Route path="/progres/mensurations" element={<Mensurations />} />
            <Route path="/progres/photos" element={<Photos />} />
            <Route path="/abonnement" element={<Abonnement />} />
            <Route path="/profil" element={<Profil />} />
            <Route path="/reglages" element={<Reglages />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/messages/annonces" element={<PageAnnonces />} />
            <Route path="/messages/:avec" element={<PageDiscussion />} />
          </Route>
          <Route element={<GardeCoach />}>
            <Route path="/coach" element={<CoachAccueil />} />
            <Route path="/coach/adherent/:id" element={<CoachAdherent />} />
            <Route path="/coach/adherent/:id/programme/:pid" element={<CoachProgramme />} />
            <Route path="/coach/messages" element={<Messages />} />
            <Route path="/coach/messages/annonces" element={<PageAnnonces />} />
            <Route path="/coach/messages/:avec" element={<PageDiscussion />} />
            <Route path="/coach/profil" element={<CoachProfil />} />
            <Route path="/coach/reglages" element={<Reglages />} />
            <Route path="/coach/aide" element={<Aide />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </FournisseurSession>
  );
}
