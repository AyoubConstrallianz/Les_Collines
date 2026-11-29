import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { enregistrerSeance, estErreurReseau, useFavoris, type Record_ } from '../lib/donnees';
import { battRecord, chrono, valeurRecord, volume, type Historique } from '../lib/entrainement';
import { exoAjoute, historiques } from '../lib/lancer';
import { abandonner, modifier, serieVersBase, seriesFaites, useSeanceEnCours, versEnvoi, type SerieEnCours } from '../lib/seance';
import { nomExercice, PAR_ID, useTextes, type Mesure } from '../exercices/catalogue';
import { formatNombre } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { ChoixExercice, useFormatRecord, useFormatSerie } from '../components/Exercices';
import { SupprimerLigne } from '../components/OngletsProgres';
import { Bouton, Carte, Ecran, Message, Segment } from '../components/ui';

const mesureDe = (ex: string): Mesure => PAR_ID[ex]?.mesure ?? 'charge';

// ── Son et vibration de fin de repos (le son est « débloqué » au premier toucher) ──
let audio: AudioContext | null = null;
function debloquerSon() {
  try {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!audio && C) audio = new C();
    if (audio?.state === 'suspended') audio.resume();
  } catch {
    /* pas de son disponible */
  }
}
function signalFinRepos() {
  try {
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    /* pas de vibration */
  }
  if (!audio) return;
  try {
    for (const decalage of [0, 0.22]) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.frequency.value = 880;
      o.connect(g);
      g.connect(audio.destination);
      const t0 = audio.currentTime + decalage;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
      o.start(t0);
      o.stop(t0 + 0.2);
    }
  } catch {
    /* ignore */
  }
}

/** Garde l'écran allumé pendant la séance (si le téléphone le permet) */
function useEcranAllume(actif: boolean) {
  useEffect(() => {
    if (!actif || !('wakeLock' in navigator)) return;
    let verrou: { release: () => Promise<void> } | null = null;
    const demander = () => {
      (navigator as unknown as { wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock
        .request('screen').then(v => (verrou = v)).catch(() => undefined);
    };
    demander();
    const visibilite = () => document.visibilityState === 'visible' && demander();
    document.addEventListener('visibilitychange', visibilite);
    return () => {
      document.removeEventListener('visibilitychange', visibilite);
      verrou?.release().catch(() => undefined);
    };
  }, [actif]);
}

export default function Seance() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const navigate = useNavigate();
  const { session } = useSession();
  const s = useSeanceEnCours(session?.user.id);
  const textes = useTextes(l);
  const { donnees: favorisListe } = useFavoris();
  const favoris = useMemo(() => new Set(favorisListe || []), [favorisListe]);
  const formatSerie = useFormatSerie();
  const formatRecord = useFormatRecord();
  const [histo, setHisto] = useState<Record<string, Historique>>({});
  const [maintenant, setMaintenant] = useState(Date.now());
  const [choix, setChoix] = useState(false);
  const [bilan, setBilan] = useState(false);
  const [ressenti, setRessenti] = useState<string>('3');
  const [note, setNote] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [annonce, setAnnonce] = useState<string | null>(null);
  const [resultat, setResultat] = useState<{ records: Record_[]; duree: number; series: number; volume: number } | null>(null);
  const finReposSignalee = useRef<number | null>(null);

  useEcranAllume(!!s && !bilan);

  // Historique (« la dernière fois », records) des exercices de la séance
  const ids = s ? s.exos.map(e => e.ex).join(',') : '';
  useEffect(() => {
    if (!ids) return;
    let actif = true;
    historiques(ids.split(',')).then(h => actif && setHisto(h));
    return () => {
      actif = false;
    };
  }, [ids]);

  // Horloge : chronomètre de séance et minuteur de repos
  useEffect(() => {
    const id = window.setInterval(() => setMaintenant(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    if (!s?.reposFin) return;
    if (maintenant >= s.reposFin && finReposSignalee.current !== s.reposFin) {
      finReposSignalee.current = s.reposFin;
      signalFinRepos();
      modifier(x => ({ ...x, reposFin: null }));
    }
  }, [maintenant, s?.reposFin]);

  useEffect(() => {
    if (!annonce) return;
    const id = window.setTimeout(() => setAnnonce(null), 3500);
    return () => window.clearTimeout(id);
  }, [annonce]);

  const majSerie = useCallback((i: number, k: number, v: Partial<SerieEnCours>) =>
    modifier(x => ({ ...x, exos: x.exos.map((e, n) => (n === i ? { ...e, series: e.series.map((r, m) => (m === k ? { ...r, ...v } : r)) } : e)) })), []);

  // ── Écran de fin (séance enregistrée) ──
  if (resultat) {
    return (
      <Ecran titre={t('entrainement.bravo')}>
        <Carte className="carte-accent">
          <div className="chiffres">
            <div><span>{t('entrainement.duree')}</span><b>{chrono(resultat.duree)}</b></div>
            <div><span>{t('entrainement.series')}</span><b>{resultat.series}</b></div>
            <div><span>{t('entrainement.volume')}</span><b>{formatNombre(resultat.volume, l, 0)} kg</b></div>
          </div>
        </Carte>
        {resultat.records.length ? (
          <Carte titre={t('entrainement.nouveaux_records')}>
            <ul className="records">
              {resultat.records.map(r => (
                <li key={r.ex}>
                  <span className="etoile" aria-hidden="true">★</span>
                  <span>{nomExercice(textes, r.ex)}</span>
                  <b>{formatRecord(r.ex, r.valeur)}</b>
                </li>
              ))}
            </ul>
          </Carte>
        ) : null}
        <Link className="btn btn-principal" to="/entrainement/historique"><span>{t('entrainement.voir_historique')}</span></Link>
        <Link className="btn btn-secondaire" to="/"><span>{t('entrainement.retour_accueil')}</span></Link>
      </Ecran>
    );
  }

  if (!s) {
    return (
      <Ecran retour titre={t('entrainement.seance')}>
        <p className="texte-doux">{t('entrainement.pas_de_seance')}</p>
        <Link className="btn btn-principal" to="/entrainement"><span>{t('entrainement.choisir_seance')}</span></Link>
      </Ecran>
    );
  }

  const ecoule = Math.floor((maintenant - new Date(s.debut).getTime()) / 1000);
  const faites = seriesFaites(s);
  const resteRepos = s.reposFin ? Math.max(0, Math.ceil((s.reposFin - maintenant) / 1000)) : 0;

  function cocher(i: number, k: number) {
    debloquerSon();
    const e = s!.exos[i];
    const serie = e.series[k];
    if (serie.fait) return majSerie(i, k, { fait: false, record: false });
    const base = serieVersBase(e.ex, serie);
    const m = mesureDe(e.ex);
    if (valeurRecord(base, m) <= 0 && !(m === 'charge' && base.reps)) {
      setErreur(t('entrainement.erreur_serie'));
      return;
    }
    setErreur(null);
    const dejaCetteSeance = Math.max(0, ...e.series.filter((r, n) => n !== k && r.fait).map(r => valeurRecord(serieVersBase(e.ex, r), m)));
    const record = battRecord(base, m, histo[e.ex], dejaCetteSeance);
    try {
      navigator.vibrate?.(30);
    } catch {
      /* ignore */
    }
    modifier(x => ({
      ...x,
      exos: x.exos.map((ee, n) => (n === i ? { ...ee, series: ee.series.map((r, mm) => (mm === k ? { ...r, fait: true, record } : r)) } : ee)),
      reposFin: e.repos > 0 ? Date.now() + e.repos * 1000 : x.reposFin,
      reposDuree: e.repos > 0 ? e.repos : x.reposDuree
    }));
    if (record) setAnnonce(t('entrainement.record_annonce', { exercice: nomExercice(textes, e.ex), valeur: formatRecord(e.ex, valeurRecord(base, m)) }));
  }

  async function ajouter(ex: string) {
    setChoix(false);
    const exo = await exoAjoute(ex);
    modifier(x => ({ ...x, exos: [...x.exos, exo].slice(0, 40) }));
  }

  async function enregistrer() {
    if (!s) return;
    setErreur(null);
    setEnvoi(true);
    const fin = new Date();
    const p = versEnvoi(s, fin, Number(ressenti) || null, note.trim());
    const toutes = p.exos.flatMap(e => e.series);
    try {
      const r = await enregistrerSeance(p);
      abandonner();
      setResultat({ records: r.records, duree: Math.round((fin.getTime() - new Date(s.debut).getTime()) / 1000), series: toutes.length, volume: volume(toutes) });
    } catch (e) {
      setErreur(estErreurReseau(e) ? t('entrainement.erreur_envoi_reseau') : t('common.erreur'));
    } finally {
      setEnvoi(false);
    }
  }

  // ── Bilan avant enregistrement ──
  if (bilan) {
    const p = versEnvoi(s, new Date(), null, '');
    const toutes = p.exos.flatMap(e => e.series);
    return (
      <Ecran titre={t('entrainement.bilan')}>
        <Carte>
          <div className="chiffres">
            <div><span>{t('entrainement.duree')}</span><b>{chrono(ecoule)}</b></div>
            <div><span>{t('entrainement.series')}</span><b>{toutes.length}</b></div>
            <div><span>{t('entrainement.volume')}</span><b>{formatNombre(volume(toutes), l, 0)} kg</b></div>
          </div>
        </Carte>
        {toutes.length ? (
          <>
            <Carte titre={t('entrainement.ressenti')}>
              <Segment label={t('entrainement.ressenti')} valeur={ressenti} onChange={setRessenti}
                options={['1', '2', '3', '4', '5'].map(v => ({ valeur: v, texte: v }))} />
              <p className="texte-doux petit">{t(`entrainement.ressenti_${ressenti}`)}</p>
              <div className="champ">
                <label htmlFor="note-seance">{t('entrainement.note')}</label>
                <textarea id="note-seance" className="zone-texte" value={note} maxLength={500} rows={3} onChange={e => setNote(e.target.value)} placeholder={t('entrainement.note_exemple')} />
              </div>
            </Carte>
            {erreur ? <Message ton="erreur">{erreur}</Message> : null}
            <Bouton chargement={envoi} onClick={enregistrer}>{t('entrainement.enregistrer_seance')}</Bouton>
          </>
        ) : (
          <Message ton="info">{t('entrainement.aucune_serie')}</Message>
        )}
        <Bouton variante="secondaire" onClick={() => setBilan(false)}>{t('entrainement.reprendre')}</Bouton>
        <SupprimerSeance onConfirmer={() => { abandonner(); navigate('/entrainement', { replace: true }); }} />
      </Ecran>
    );
  }

  return (
    <Ecran titre={s.nom}>
      <div className="seance-tete">
        <div><span>{t('entrainement.duree')}</span><b className="chiffre-tab">{chrono(ecoule)}</b></div>
        <div><span>{t('entrainement.series')}</span><b className="chiffre-tab">{faites}</b></div>
        <Bouton className="btn-petit" onClick={() => setBilan(true)}>{t('entrainement.terminer')}</Bouton>
      </div>
      {erreur ? <Message ton="erreur">{erreur}</Message> : null}
      {annonce ? <div className="annonce-record" role="status">★ {annonce}</div> : null}

      {s.exos.map((e, i) => {
        const m = mesureDe(e.ex);
        const h = histo[e.ex];
        return (
          <Carte key={`${e.ex}-${i}`} titre={
            <Link className="titre-exo-seance" to={`/entrainement/exercices/${e.ex}`}>{nomExercice(textes, e.ex)}</Link>
          } action={<SupprimerLigne libelle={t('entrainement.retirer_exercice')} onConfirmer={() => modifier(x => ({ ...x, exos: x.exos.filter((_, n) => n !== i) }))} />}>
            {h?.derniere.length ? (
              <p className="texte-doux petit">{t('entrainement.la_derniere_fois')} {h.derniere.map(r => formatSerie(e.ex, r)).join(' · ')}</p>
            ) : null}
            <div className={`series series-${m}`}>
              <div className="serie serie-entete" aria-hidden="true">
                <span>#</span>
                {m === 'charge' ? <><span>{t('profil.unite_kg')}</span><span>{t('entrainement.rep_court')}</span></> : null}
                {m === 'reps' ? <span>{t('entrainement.rep_court')}</span> : null}
                {m === 'duree' ? <span>{t('entrainement.sec_court')}</span> : null}
                {m === 'cardio' ? <><span>{t('entrainement.min_court')}</span><span>{t('entrainement.km_court')}</span></> : null}
                <span />
              </div>
              {e.series.map((r, k) => (
                <div key={k} className={`serie ${r.fait ? 'serie-faite' : ''}`}>
                  <span className="serie-num">{r.record ? '★' : k + 1}</span>
                  {m === 'charge' ? (
                    <>
                      <input inputMode="decimal" value={r.kg} aria-label={`kg ${k + 1}`} onChange={ev => majSerie(i, k, { kg: ev.target.value })} />
                      <input inputMode="numeric" value={r.reps} aria-label={`${t('entrainement.repetitions')} ${k + 1}`} onChange={ev => majSerie(i, k, { reps: ev.target.value })} />
                    </>
                  ) : null}
                  {m === 'reps' ? <input inputMode="numeric" value={r.reps} aria-label={`${t('entrainement.repetitions')} ${k + 1}`} onChange={ev => majSerie(i, k, { reps: ev.target.value })} /> : null}
                  {m === 'duree' ? <input inputMode="numeric" value={r.duree} aria-label={`${t('entrainement.secondes')} ${k + 1}`} onChange={ev => majSerie(i, k, { duree: ev.target.value })} /> : null}
                  {m === 'cardio' ? (
                    <>
                      <input inputMode="decimal" value={r.duree} aria-label={`${t('entrainement.minutes')} ${k + 1}`} onChange={ev => majSerie(i, k, { duree: ev.target.value })} />
                      <input inputMode="decimal" value={r.distance} aria-label={`km ${k + 1}`} onChange={ev => majSerie(i, k, { distance: ev.target.value })} />
                    </>
                  ) : null}
                  <button type="button" className="coche-serie" aria-pressed={r.fait} aria-label={t('entrainement.valider_serie', { n: k + 1 })} onClick={() => cocher(i, k)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
                  </button>
                </div>
              ))}
            </div>
            <div className="rangee">
              <button type="button" className="lien-carte" onClick={() => modifier(x => ({
                ...x, exos: x.exos.map((ee, n) => (n === i ? { ...ee, series: [...ee.series, { ...ee.series[ee.series.length - 1], fait: false, record: false }].slice(0, 30) } : ee))
              }))}>+ {t('entrainement.ajouter_serie')}</button>
              {e.series.length > 1 && !e.series[e.series.length - 1].fait ? (
                <button type="button" className="lien-carte texte-doux" onClick={() => modifier(x => ({
                  ...x, exos: x.exos.map((ee, n) => (n === i ? { ...ee, series: ee.series.slice(0, -1) } : ee))
                }))}>− {t('entrainement.retirer_serie')}</button>
              ) : null}
              {e.repos ? <span className="texte-doux petit repos-info">{t('entrainement.repos_de', { temps: chrono(e.repos) })}</span> : null}
            </div>
          </Carte>
        );
      })}

      <Bouton variante="secondaire" onClick={() => setChoix(true)}>+ {t('entrainement.ajouter_exercice')}</Bouton>
      <Bouton onClick={() => setBilan(true)}>{t('entrainement.terminer')}</Bouton>

      {s.reposFin && resteRepos > 0 ? (
        <div className="minuteur" role="timer" aria-live="off">
          <div className="minuteur-barre"><i style={{ width: `${Math.min(100, (resteRepos / Math.max(1, s.reposDuree)) * 100)}%` }} /></div>
          <div className="minuteur-contenu">
            <span className="minuteur-titre">{t('entrainement.repos')}</span>
            <b className="chiffre-tab">{chrono(resteRepos)}</b>
            <div className="rangee">
              <button type="button" className="mini-btn" onClick={() => modifier(x => ({ ...x, reposFin: Math.max(Date.now(), (x.reposFin || Date.now()) - 15000) }))}>−15</button>
              <button type="button" className="mini-btn" onClick={() => modifier(x => ({ ...x, reposFin: (x.reposFin || Date.now()) + 15000, reposDuree: x.reposDuree + 15 }))}>+15</button>
              <button type="button" className="mini-btn mini-btn-texte" onClick={() => modifier(x => ({ ...x, reposFin: null }))}>{t('entrainement.passer')}</button>
            </div>
          </div>
        </div>
      ) : null}

      {choix ? <ChoixExercice favoris={favoris} onChoisir={ajouter} onFermer={() => setChoix(false)} /> : null}
    </Ecran>
  );
}

function SupprimerSeance({ onConfirmer }: { onConfirmer: () => void }) {
  const { t } = useTranslation();
  const [confirmer, setConfirmer] = useState(false);
  return confirmer ? (
    <div className="confirmer">
      <span>{t('entrainement.confirmer_abandon')}</span>
      <div className="rangee-boutons">
        <Bouton variante="secondaire" onClick={() => setConfirmer(false)}>{t('common.annuler')}</Bouton>
        <Bouton variante="danger" onClick={onConfirmer}>{t('entrainement.abandonner')}</Bouton>
      </div>
    </div>
  ) : (
    <Bouton variante="lien" onClick={() => setConfirmer(true)}>{t('entrainement.abandonner_seance')}</Bouton>
  );
}
