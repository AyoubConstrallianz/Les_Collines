import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { formatNombre } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { badgesVus, lireProgression, useProgression } from '../motivation/donnees';
import { defiDuMois, iconeBadge, niveauDe } from '../motivation/niveaux';
import { Bouton } from './ui';

/** Accueil : niveau, points, série et objectif de séances de la semaine */
export function CarteMotivation() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { donnees: p } = useProgression();
  if (!p) return null;
  const niv = niveauDe(p.points);
  const s = p.stats;
  const defi = defiDuMois(p);
  return (
    <Link to="/motivation" className="carte carte-motivation">
      <div className="niveau-tete">
        <span className="niveau-medaille" style={{ background: niv.actuel.couleur }} aria-hidden="true">★</span>
        <div>
          <span className="texte-doux petit">{t('motivation.ma_progression')}</span>
          <div className="abo-formule">{t(`motivation.n_${niv.actuel.id}`)} · {formatNombre(p.points, l, 0)} {t('motivation.pts')}</div>
        </div>
        <span className="lien-carte">›</span>
      </div>
      <div className="mini-stats">
        <span>🔥 {Number(s.semaines_actuelle ?? 0)} {t('motivation.semaines_affilee', { count: Number(s.semaines_actuelle ?? 0) })}</span>
        <span>🏋️ {s.semaine_seances ?? 0}/{p.objectifs.seances} {t('motivation.cette_semaine_court')}</span>
        <span>🎯 {defi.fait}/{defi.cible} {t('motivation.ce_mois_court')}</span>
        <span>🏅 {p.badges.length}</span>
      </div>
    </Link>
  );
}

/** Célébration des badges gagnés (vérifie à l'ouverture et après chaque progrès) */
export function CelebrationBadges() {
  const { t } = useTranslation();
  const { session } = useSession();
  const [nouveaux, setNouveaux] = useState<string[]>([]);
  const minuteur = useRef<number | null>(null);

  const verifier = useCallback(async () => {
    try {
      const p = await lireProgression();
      const nv = p.badges.filter(b => !b.vu).map(b => b.id);
      if (nv.length) setNouveaux(nv);
    } catch {
      /* hors ligne : on réessaiera au prochain progrès */
    }
  }, []);

  useEffect(() => {
    if (!session) return;
    verifier();
    const surProgres = () => {
      if (minuteur.current) window.clearTimeout(minuteur.current);
      minuteur.current = window.setTimeout(verifier, 1200);
    };
    window.addEventListener('xs-progres', surProgres);
    return () => window.removeEventListener('xs-progres', surProgres);
  }, [session, verifier]);

  if (!nouveaux.length) return null;
  const fermer = () => {
    setNouveaux([]);
    badgesVus().catch(() => undefined);
  };
  return (
    <div className="celebration" role="dialog" aria-modal="true" aria-label={t('motivation.nouveau_badge', { count: nouveaux.length })} onClick={fermer}>
      <div className="celebration-boite" onClick={e => e.stopPropagation()}>
        <div className="confettis" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}</div>
        <div className="celebration-icones" aria-hidden="true">{nouveaux.slice(0, 3).map(id => <span key={id}>{iconeBadge(id)}</span>)}</div>
        <h2 className="titre-l">{t('motivation.nouveau_badge', { count: nouveaux.length })}</h2>
        <ul className="celebration-liste">{nouveaux.map(id => <li key={id}>{t(`motivation.b_${id}`)}</li>)}</ul>
        <Bouton onClick={fermer} autoFocus>{t('motivation.super')}</Bouton>
        <Link className="lien-centre" to="/motivation" onClick={fermer}>{t('motivation.voir_badges')}</Link>
      </div>
    </div>
  );
}

