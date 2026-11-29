import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const PAGES = [
  { to: '/progres', cle: 'progres.onglet_poids' },
  { to: '/progres/mensurations', cle: 'progres.onglet_mensurations' },
  { to: '/progres/photos', cle: 'progres.onglet_photos' }
];

/** Choix entre Poids / Mensurations / Photos en haut des écrans « Progrès » */
export function OngletsProgres() {
  const { t } = useTranslation();
  return (
    <nav className="segment segment-liens" aria-label={t('progres.titre')}>
      {PAGES.map(p => (
        <NavLink key={p.to} to={p.to} end replace className={({ isActive }) => (isActive ? 'actif' : '')}>
          {t(p.cle)}
        </NavLink>
      ))}
    </nav>
  );
}

/** Petit bouton « supprimer » avec confirmation sur place */
export function SupprimerLigne({ onConfirmer, libelle }: { onConfirmer: () => Promise<void> | void; libelle: string }) {
  const { t } = useTranslation();
  return (
    <details className="suppr">
      <summary aria-label={libelle} title={libelle}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3" /></svg>
      </summary>
      <div className="suppr-menu">
        <button type="button" className="btn btn-danger btn-petit" onClick={e => { (e.currentTarget.closest('details') as HTMLDetailsElement).open = false; onConfirmer(); }}>
          {t('progres.confirmer_suppr')}
        </button>
      </div>
    </details>
  );
}
