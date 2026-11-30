import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useNotifications } from '../coach/donnees';

const ONGLETS = [
  { to: '/', cle: 'nav.accueil', icone: <path d="M4 11l8-7 8 7v9h-5v-6h-6v6H4z" /> },
  { to: '/entrainement', cle: 'nav.entrainement', icone: <path d="M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12" /> },
  { to: '/nutrition', cle: 'nav.nutrition', icone: <><path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3" /><path d="M17 21V3c-2.5 1.5-3.5 4.5-3.5 9H17" /></> },
  { to: '/progres', cle: 'nav.progres', icone: <path d="M4 19h16M6 15l4-5 3 3 5-7" /> },
  { to: '/profil', cle: 'nav.profil', icone: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></> }
];

export function BarreOnglets() {
  const { t } = useTranslation();
  return (
    <nav className="onglets" aria-label="Navigation">
      {ONGLETS.map(o => (
        <NavLink key={o.to} to={o.to} end={o.to === '/'} className={({ isActive }) => `onglet ${isActive ? 'actif' : ''}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{o.icone}</svg>
          <span>{t(o.cle)}</span>
        </NavLink>
      ))}
    </nav>
  );
}

const ONGLETS_COACH = [
  { to: '/coach', cle: 'coach.onglet_adherents', icone: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.6 3.3-5.5 6.5-5.5s5.7 1.9 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.7c1.8.7 3 2.5 3.5 5.3" /></> },
  { to: '/coach/messages', cle: 'messages.titre', icone: <path d="M4 5h16v11H9l-5 4z" />, messages: true },
  { to: '/coach/profil', cle: 'nav.profil', icone: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></> }
];

/** Onglets de l'espace coach */
export function BarreOngletsCoach() {
  const { t } = useTranslation();
  const n = useNotifications();
  const total = n.messages + n.annonces;
  return (
    <nav className="onglets onglets-3" aria-label="Navigation">
      {ONGLETS_COACH.map(o => (
        <NavLink key={o.to} to={o.to} end={o.to === '/coach'} className={({ isActive }) => `onglet ${isActive ? 'actif' : ''}`}>
          <span className="onglet-icone">
            <svg viewBox="0 0 24 24" aria-hidden="true">{o.icone}</svg>
            {o.messages && total ? <span className="compteur" aria-label={t('messages.titre_non_lus', { count: total })}>{total > 99 ? '99+' : total}</span> : null}
          </span>
          <span>{t(o.cle)}</span>
        </NavLink>
      ))}
    </nav>
  );
}
