import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { chrono } from '../lib/entrainement';
import { seriesFaites, useSeanceEnCours } from '../lib/seance';

/** Rappel « séance en cours » (accueil, onglet entraînement) */
export function CarteSeanceEnCours() {
  const { t } = useTranslation();
  const { session } = useSession();
  const s = useSeanceEnCours(session?.user.id);
  const [maintenant, setMaintenant] = useState(Date.now());
  useEffect(() => {
    if (!s) return;
    const id = window.setInterval(() => setMaintenant(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [s]);
  if (!s) return null;
  return (
    <Link className="seance-active" to="/entrainement/seance">
      <span className="seance-active-point" aria-hidden="true" />
      <span className="seance-active-texte">
        <b>{t('entrainement.en_cours', { nom: s.nom })}</b>
        <small>{chrono((maintenant - new Date(s.debut).getTime()) / 1000)} · {t('entrainement.nb_series', { count: seriesFaites(s) })}</small>
      </span>
      <span className="seance-active-action">{t('entrainement.reprendre')}</span>
    </Link>
  );
}
