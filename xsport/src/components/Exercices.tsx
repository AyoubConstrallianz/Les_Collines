import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { EXERCICES, GROUPES, MATERIELS, PAR_ID, nomExercice, useTextes, type Exercice, type Groupe, type Materiel, type Muscle } from '../exercices/catalogue';
import { filtrerExercices, type SerieBase } from '../lib/entrainement';
import { langueActuelle } from '../i18n';

// ════════ Silhouette : muscles travaillés (face et dos) ════════
type Zone = [Muscle | null, ReactNode];

const FACE: Zone[] = [
  [null, <circle cx="50" cy="14" r="10" />], [null, <rect x="45" y="23" width="10" height="6" rx="2" />],
  ['trapezes', <path d="M38 30 L50 27 L62 30 L58 34 L42 34 Z" />],
  ['epaules', <ellipse cx="31" cy="39" rx="8" ry="7" />], ['epaules', <ellipse cx="69" cy="39" rx="8" ry="7" />],
  ['pectoraux', <path d="M42 34 Q35 35 34 44 Q36 54 49 53 L49 36 Z" />], ['pectoraux', <path d="M58 34 Q65 35 66 44 Q64 54 51 53 L51 36 Z" />],
  ['biceps', <ellipse cx="26" cy="56" rx="5" ry="10" />], ['biceps', <ellipse cx="74" cy="56" rx="5" ry="10" />],
  ['avant_bras', <ellipse cx="22" cy="79" rx="4.5" ry="11" />], ['avant_bras', <ellipse cx="78" cy="79" rx="4.5" ry="11" />],
  [null, <circle cx="20" cy="95" r="4" />], [null, <circle cx="80" cy="95" r="4" />],
  ['abdos', <rect x="43" y="55" width="14" height="33" rx="4" />],
  ['obliques', <path d="M35 55 L42 56 L42 88 L37 86 Q34 70 35 55 Z" />], ['obliques', <path d="M65 55 L58 56 L58 88 L63 86 Q66 70 65 55 Z" />],
  [null, <path d="M37 89 L63 89 L60 100 L40 100 Z" />],
  ['quadriceps', <ellipse cx="41" cy="122" rx="7" ry="21" />], ['quadriceps', <ellipse cx="59" cy="122" rx="7" ry="21" />],
  ['adducteurs', <ellipse cx="50" cy="112" rx="2.6" ry="10" />],
  [null, <circle cx="41" cy="146" r="4" />], [null, <circle cx="59" cy="146" r="4" />],
  ['mollets', <ellipse cx="41" cy="168" rx="5" ry="16" />], ['mollets', <ellipse cx="59" cy="168" rx="5" ry="16" />],
  [null, <ellipse cx="41" cy="190" rx="5" ry="3" />], [null, <ellipse cx="59" cy="190" rx="5" ry="3" />]
];

const DOS: Zone[] = [
  [null, <circle cx="50" cy="14" r="10" />], [null, <rect x="45" y="23" width="10" height="6" rx="2" />],
  ['trapezes', <path d="M40 29 L50 26 L60 29 L56 50 L50 55 L44 50 Z" />],
  ['epaules', <ellipse cx="31" cy="39" rx="8" ry="7" />], ['epaules', <ellipse cx="69" cy="39" rx="8" ry="7" />],
  ['dos', <path d="M37 43 L44 49 L48 70 L40 79 Q34 60 37 43 Z" />], ['dos', <path d="M63 43 L56 49 L52 70 L60 79 Q66 60 63 43 Z" />],
  ['triceps', <ellipse cx="26" cy="56" rx="5" ry="10" />], ['triceps', <ellipse cx="74" cy="56" rx="5" ry="10" />],
  ['avant_bras', <ellipse cx="22" cy="79" rx="4.5" ry="11" />], ['avant_bras', <ellipse cx="78" cy="79" rx="4.5" ry="11" />],
  [null, <circle cx="20" cy="95" r="4" />], [null, <circle cx="80" cy="95" r="4" />],
  ['lombaires', <rect x="44.5" y="72" width="11" height="16" rx="3" />],
  ['fessiers', <ellipse cx="43" cy="98" rx="8" ry="9" />], ['fessiers', <ellipse cx="57" cy="98" rx="8" ry="9" />],
  ['ischios', <ellipse cx="42" cy="126" rx="7" ry="18" />], ['ischios', <ellipse cx="58" cy="126" rx="7" ry="18" />],
  [null, <circle cx="42" cy="147" r="4" />], [null, <circle cx="58" cy="147" r="4" />],
  ['mollets', <ellipse cx="42" cy="164" rx="6" ry="14" />], ['mollets', <ellipse cx="58" cy="164" rx="6" ry="14" />],
  [null, <ellipse cx="42" cy="190" rx="5" ry="3" />], [null, <ellipse cx="58" cy="190" rx="5" ry="3" />]
];

export function Silhouette({ principaux, secondaires, compacte }: { principaux: Muscle[]; secondaires: Muscle[]; compacte?: boolean }) {
  const { t } = useTranslation();
  const classe = (m: Muscle | null) => (m && principaux.includes(m) ? 'm-p' : m && secondaires.includes(m) ? 'm-s' : 'm-n');
  const dessin = (zones: Zone[]) => zones.map(([m, forme], i) => <g key={i} className={classe(m)}>{forme}</g>);
  return (
    <figure className={`silhouette ${compacte ? 'silhouette-compacte' : ''}`}>
      <svg viewBox="0 0 220 200" role="img" direction="ltr"
        aria-label={[...principaux, ...secondaires].map(m => t(`exo.m_${m}`)).join(', ')}>
        <g>{dessin(FACE)}</g>
        <g transform="translate(120 0)">{dessin(DOS)}</g>
      </svg>
      {!compacte ? (
        <figcaption>
          <span><i className="pastille-m m-p" />{t('exo.principaux')}</span>
          <span><i className="pastille-m m-s" />{t('exo.secondaires')}</span>
        </figcaption>
      ) : null}
    </figure>
  );
}

// ════════ Liste et filtres ════════
export function LigneExercice({ e, nom, favori, lien, onClic, fin }: {
  e: Exercice; nom: string; favori?: boolean; lien?: string; onClic?: () => void; fin?: ReactNode;
}) {
  const { t } = useTranslation();
  const contenu = (
    <>
      <span className={`exo-pastille g-${e.groupe}`} aria-hidden="true" />
      <span className="exo-texte">
        <b>{nom}{favori ? <span className="etoile" aria-label={t('entrainement.favori')}> ★</span> : null}</b>
        <small>{e.principaux.map(m => t(`exo.m_${m}`)).join(' · ')} · {t(`exo.mat_${e.materiel}`)}</small>
      </span>
      {fin}
    </>
  );
  if (lien) return <Link className="exo-ligne" to={lien}>{contenu}</Link>;
  return <button type="button" className="exo-ligne" onClick={onClic}>{contenu}</button>;
}

export function useFiltreExercices(favoris?: Set<string> | null) {
  const l = langueActuelle();
  const textes = useTextes(l);
  const [recherche, setRecherche] = useState('');
  const [groupe, setGroupe] = useState<Groupe | ''>('');
  const [materiel, setMateriel] = useState<Materiel | ''>('');
  const [seulFavoris, setSeulFavoris] = useState(false);
  const liste = useMemo(() => {
    const r = filtrerExercices(EXERCICES, textes, { recherche, groupe, materiel, favoris: seulFavoris ? favoris ?? new Set() : null });
    return textes ? [...r].sort((a, b) => (a.groupe === b.groupe ? nomExercice(textes, a.id).localeCompare(nomExercice(textes, b.id), l) : 0)) : r;
  }, [textes, recherche, groupe, materiel, seulFavoris, favoris, l]);
  return { textes, liste, recherche, setRecherche, groupe, setGroupe, materiel, setMateriel, seulFavoris, setSeulFavoris };
}

export function FiltresExercices({ f, avecFavoris }: { f: ReturnType<typeof useFiltreExercices>; avecFavoris?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="filtres-exo">
      <input className="recherche" type="search" value={f.recherche} onChange={e => f.setRecherche(e.target.value)}
        placeholder={t('entrainement.chercher')} aria-label={t('entrainement.chercher')} />
      <div className="puces" role="group" aria-label={t('entrainement.groupe')}>
        <button type="button" aria-pressed={!f.groupe && !f.seulFavoris} onClick={() => { f.setGroupe(''); f.setSeulFavoris(false); }}>{t('entrainement.tous')}</button>
        {avecFavoris ? (
          <button type="button" aria-pressed={f.seulFavoris} onClick={() => f.setSeulFavoris(!f.seulFavoris)}>★ {t('entrainement.favoris')}</button>
        ) : null}
        {GROUPES.map(g => (
          <button key={g} type="button" aria-pressed={f.groupe === g} onClick={() => f.setGroupe(f.groupe === g ? '' : g)}>{t(`exo.g_${g}`)}</button>
        ))}
      </div>
      <select className="recherche filtre-materiel" value={f.materiel} onChange={e => f.setMateriel(e.target.value as Materiel | '')} aria-label={t('entrainement.materiel')}>
        <option value="">{t('entrainement.tout_materiel')}</option>
        {MATERIELS.map(m => <option key={m} value={m}>{t(`exo.mat_${m}`)}</option>)}
      </select>
    </div>
  );
}

/** Fenêtre de choix d'un exercice (programme, séance) */
export function ChoixExercice({ onChoisir, onFermer, favoris }: { onChoisir: (id: string) => void; onFermer: () => void; favoris?: Set<string> | null }) {
  const { t } = useTranslation();
  const f = useFiltreExercices(favoris);
  useEffect(() => {
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') onFermer(); };
    window.addEventListener('keydown', touche);
    document.body.classList.add('sans-defilement');
    return () => {
      window.removeEventListener('keydown', touche);
      document.body.classList.remove('sans-defilement');
    };
  }, [onFermer]);
  return (
    <div className="choix-exo" role="dialog" aria-modal="true" aria-label={t('entrainement.choisir_exercice')}>
      <div className="choix-exo-tete">
        <h2 className="titre-ecran">{t('entrainement.choisir_exercice')}</h2>
        <button type="button" className="icone-btn" onClick={onFermer} aria-label={t('progres.fermer')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <FiltresExercices f={f} avecFavoris={!!favoris?.size} />
      <div className="liste-exo">
        {f.liste.map(e => (
          <LigneExercice key={e.id} e={e} nom={nomExercice(f.textes, e.id)} favori={favoris?.has(e.id)} onClic={() => onChoisir(e.id)} />
        ))}
        {!f.liste.length ? <p className="texte-doux">{t('entrainement.aucun_exercice')}</p> : null}
      </div>
    </div>
  );
}

const PAGES = [
  { to: '/entrainement', cle: 'entrainement.onglet_seance' },
  { to: '/entrainement/programmes', cle: 'entrainement.onglet_programmes' },
  { to: '/entrainement/exercices', cle: 'entrainement.onglet_exercices' },
  { to: '/entrainement/cardio', cle: 'entrainement.onglet_cardio' }
];

export function OngletsEntrainement() {
  const { t } = useTranslation();
  return (
    <nav className="segment segment-liens" aria-label={t('nav.entrainement')}>
      {PAGES.map(p => (
        <NavLink key={p.to} to={p.to} end={p.to === '/entrainement'} replace className={({ isActive }) => (isActive ? 'actif' : '')}>
          {t(p.cle)}
        </NavLink>
      ))}
    </nav>
  );
}

/** Une série réalisée en texte : « 10 × 50 kg », « 15 rép. », « 45 s », « 20 min · 7,5 km » */
export function useFormatSerie() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const n = (x: number) => new Intl.NumberFormat(l === 'ar' ? 'ar-MA' : l === 'en' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: 2, numberingSystem: 'latn' }).format(x);
  return (ex: string, s: SerieBase) => {
    const m = PAR_ID[ex]?.mesure ?? 'charge';
    if (m === 'cardio') {
      const min = s.duree_s ? Math.round(s.duree_s / 60) : 0;
      return [min ? t('entrainement.val_min', { n: n(min) }) : '', s.distance_km ? t('entrainement.val_km', { n: n(s.distance_km) }) : ''].filter(Boolean).join(' · ') || '—';
    }
    if (m === 'duree') return t('entrainement.val_sec', { n: n(s.duree_s || 0) });
    if (m === 'reps' || !s.kg) return t('entrainement.val_reps', { n: n(s.reps || 0) });
    return t('entrainement.val_charge', { reps: n(s.reps || 0), kg: n(s.kg) });
  };
}

/** Meilleure valeur en texte selon la mesure */
export function useFormatRecord() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const n = (x: number) => new Intl.NumberFormat(l === 'ar' ? 'ar-MA' : l === 'en' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: 2, numberingSystem: 'latn' }).format(x);
  return (ex: string, v: number) => {
    const m = PAR_ID[ex]?.mesure ?? 'charge';
    if (m === 'charge') return t('entrainement.val_kg', { n: n(v) });
    if (m === 'duree') return t('entrainement.val_sec', { n: n(v) });
    if (m === 'cardio') return t('entrainement.val_km', { n: n(v) });
    return t('entrainement.val_reps', { n: n(v) });
  };
}

/** Durée d'une séance : « 57 min », « 1 h 05 » */
export function useDuree() {
  const { t } = useTranslation();
  return (secondes: number) => {
    const total = Math.max(0, Math.round(secondes / 60));
    const h = Math.floor(total / 60);
    const m = total % 60;
    return h ? t('entrainement.duree_hm', { h, m: String(m).padStart(2, '0') }) : t('entrainement.duree_m', { m });
  };
}

/** « 3 × 8-12 », « 3 × 30 s », « 20 min » selon ce que mesure l'exercice */
export function useCible() {
  const { t } = useTranslation();
  return (ex: string, series: number, reps: string) => {
    const m = PAR_ID[ex]?.mesure ?? 'charge';
    if (m === 'cardio') return t('entrainement.cible_min', { min: reps });
    if (m === 'duree') return t('entrainement.cible_duree', { series, sec: reps });
    return t('entrainement.cible_reps', { series, reps });
  };
}
