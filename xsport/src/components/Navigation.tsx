import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const ONGLETS = [
  { to: '/', cle: 'nav.accueil', icone: <path d="M4 11l8-7 8 7v9h-5v-6h-6v6H4z" /> },
  { to: '/entrainement', cle: 'nav.entrainement', icone: <path d="M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12" /> },
  { to: '/progres', cle: 'nav.progres', icone: <path d="M4 19h16M6 15l4-5 3 3 5-7" /> },
  { to: '/abonnement', cle: 'nav.abonnement', icone: <><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10.5h18M7 15h4" /></> },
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
