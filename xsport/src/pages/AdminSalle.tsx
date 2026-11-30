import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { useTranslation } from 'react-i18next';
import { formatDate, formatNombre, lireNombre, plusJours } from '../lib/utils';
import { aujourdhuiIso } from '../lib/progres';
import { langueActuelle } from '../i18n';
import { nomExercice, PAR_ID, useTextes } from '../exercices/catalogue';
import {
  envoyerPhotoSalle, rechargerMedias, sauverDefi, sauverMachine, sauverMedia, supprimerDefi, supprimerMachine, supprimerPhotoSalle,
  sauverFaq, supprimerFaq, useDefisAdmin, useMachines, useMedias, useStatsAdmin, type DefiAdmin, type Machine
} from '../salle/donnees';
import { erreursDefi, idYoutube, METRIQUES, urlMachine, urlMiniature, type Metrique } from '../salle/salle';
import { ChoixExercice, FiltresExercices, LigneExercice, useFiltreExercices } from '../components/Exercices';
import { PhotoSalle } from '../components/Medias';
import { useTexteDefi } from '../components/Defis';
import { Bouton, Carte, Champ, Choix, Coche, Message } from '../components/ui';
import { lireFaq, type QuestionFaq } from './Aide';

type Retour = { ton: 'succes' | 'erreur'; texte: string } | null;
const erreurTexte = (e: unknown, t: (k: string) => string) => {
  const m = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
  return /fetch|network/i.test(m) ? t('common.erreur_reseau') : m || t('common.erreur');
};

/** Zone de texte avec son libellé */
function Zone({ label, value, onChange, max, rows = 4 }: { label: string; value: string; onChange: (v: string) => void; max: number; rows?: number }) {
  const id = useRef(`zone-${Math.random().toString(36).slice(2)}`).current;
  return (
    <div className="champ">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} className="zone-texte" dir="auto" rows={rows} maxLength={max} value={value} onChange={e => onChange(e.target.value)} />
    </div>
  );
}

/** QR code dessiné sur l'appareil (SVG) */
function Qr({ texte, taille = 120 }: { texte: string; taille?: number }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let actif = true;
    QRCode.toString(texte, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })
      .then(s => actif && setSvg(s)).catch(() => undefined);
    return () => {
      actif = false;
    };
  }, [texte]);
  return <span className="qr" style={{ width: taille, height: taille }} role="img" aria-label="QR code" dangerouslySetInnerHTML={{ __html: svg }} />;
}

// ════════════════════════════════════════════════════════════════
// Tableau de bord
// ════════════════════════════════════════════════════════════════
export function AdminTableau() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { donnees: s, erreur } = useStatsAdmin();
  if (erreur) return <Message ton="erreur">{erreur}</Message>;
  if (!s) return <p className="texte-doux">{t('common.chargement')}</p>;
  const max = Math.max(1, ...s.par_jour.map(j => j.seances));
  const n = (x: number) => formatNombre(x, l, 0);
  return (
    <div className="pile">
      <div className="stats">
        <div><span>{t('admin.t_comptes')}</span><b>{n(s.adherents_actifs)}</b><small className="texte-doux">{t('admin.t_invites', { n: n(s.adherents_invites) })}</small></div>
        <div><span>{t('admin.t_actifs_7j')}</span><b>{n(s.actifs_7j)}</b><small className="texte-doux">{s.adherents_actifs ? `${Math.round((s.actifs_7j / s.adherents_actifs) * 100)} %` : '—'}</small></div>
        <div><span>{t('admin.t_seances_7j')}</span><b>{n(s.seances_7j)}</b><small className="texte-doux">{t('admin.t_sur_30j', { n: n(s.seances_30j) })}</small></div>
        <div><span>{t('admin.t_coachs')}</span><b>{n(s.coachs_actifs)}</b><small className="texte-doux">{t('admin.t_messages', { n: n(s.messages_7j) })}</small></div>
      </div>
      <Carte titre={t('admin.t_seances_14j')}>
        <div className="histogramme" role="img" aria-label={t('admin.t_seances_14j')}>
          {s.par_jour.map(j => (
            <div key={j.date} className="histo-col" title={`${formatDate(j.date, l, { weekday: 'short', day: 'numeric' })} : ${j.seances}`}>
              <span className="histo-val">{j.seances || ''}</span>
              <i style={{ height: `${(j.seances / max) * 100}%` }} />
              <small>{formatDate(j.date, l, { day: 'numeric' })}</small>
            </div>
          ))}
        </div>
        <p className="texte-doux petit">{t('admin.t_autres', { activites: n(s.activites_7j), repas: n(s.repas_7j) })}</p>
      </Carte>
      <Carte titre={t('admin.t_machines', { n: n(s.scans_30j) })}>
        {s.machines.length ? (
          <ul className="liste-barres">
            {s.machines.map(m => (
              <li key={m.nom}><span>{m.nom}</span><b>{n(m.scans)}</b><div className="barre barre-fine"><i style={{ width: `${(m.scans / Math.max(1, s.machines[0].scans)) * 100}%` }} /></div></li>
            ))}
          </ul>
        ) : <p className="texte-doux">{t('admin.t_aucune_machine')}</p>}
      </Carte>
      <Carte titre={t('admin.t_defis')}>
        {s.defis.length ? (
          <ul className="liste-barres">
            {s.defis.map(d => (
              <li key={d.titre + d.fin}><span>{d.titre}</span><b>{t('admin.t_defi_chiffres', { p: n(d.participants), r: n(d.reussis) })}</b></li>
            ))}
          </ul>
        ) : <p className="texte-doux">{t('admin.t_aucun_defi')}</p>}
      </Carte>
      <p className="texte-doux petit">{t('admin.t_note')}</p>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// Machines et QR codes
// ════════════════════════════════════════════════════════════════
export function AdminMachines() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const textes = useTextes(l);
  const { donnees, erreur, charger } = useMachines();
  const [edition, setEdition] = useState<Partial<Machine> | null>(null);
  const [confirmer, setConfirmer] = useState<string | null>(null);
  const [impression, setImpression] = useState(false);
  const [retour, setRetour] = useState<Retour>(null);

  useEffect(() => {
    if (!impression) return;
    const fin = () => setImpression(false);
    window.addEventListener('afterprint', fin);
    const minuteur = window.setTimeout(() => window.print(), 600);
    return () => {
      window.clearTimeout(minuteur);
      window.removeEventListener('afterprint', fin);
    };
  }, [impression]);

  async function supprimer(m: Machine) {
    try {
      await supprimerMachine(m.id);
      await supprimerPhotoSalle(m.photo_path);
      setConfirmer(null);
      setRetour({ ton: 'succes', texte: t('admin.machine_supprimee') });
      await charger();
    } catch (e) {
      setRetour({ ton: 'erreur', texte: erreurTexte(e, t) });
    }
  }

  if (edition) {
    return <EditeurMachine initiale={edition} onFini={async r => { setEdition(null); if (r) setRetour(r); await charger(); }} />;
  }
  const actives = (donnees || []).filter(m => m.actif);

  return (
    <div className="pile">
      <p className="texte-doux">{t('admin.machines_aide')}</p>
      <div className="rangee-boutons">
        <Bouton onClick={() => setEdition({ nom: '', zone: '', description: '', exercices: [], actif: true, photo_path: null })}>+ {t('admin.nouvelle_machine')}</Bouton>
        <Bouton variante="secondaire" disabled={!actives.length} onClick={() => setImpression(true)}>🖨️ {t('admin.imprimer_qr')}</Bouton>
      </div>
      {retour ? <Message ton={retour.ton}>{retour.texte}</Message> : null}
      {erreur ? <Message ton="erreur">{erreur}</Message> : null}
      {!donnees && !erreur ? <p className="texte-doux">{t('common.chargement')}</p> : null}
      {donnees && !donnees.length ? <p className="texte-doux">{t('admin.aucune_machine')}</p> : null}
      <div className="grille-coachs">
        {(donnees || []).map(m => (
          <Carte key={m.id} titre={m.nom} action={m.actif ? undefined : <span className="texte-doux petit">{t('admin.machine_inactive')}</span>}>
            <div className="machine-admin">
              <Qr texte={urlMachine(m.code)} taille={96} />
              <div className="pile-serree">
                {m.zone ? <small className="texte-doux">📍 {m.zone}</small> : null}
                <small className="texte-doux">{m.exercices.length ? m.exercices.map(x => nomExercice(textes, x)).join(', ') : t('admin.aucun_exercice_lie')}</small>
                <small className="texte-doux" dir="ltr">{urlMachine(m.code).replace('https://', '')}</small>
              </div>
            </div>
            <PhotoSalle chemin={m.photo_path} alt={m.nom} className="photo-machine-mini" />
            {confirmer === m.id ? (
              <div className="confirmer">
                <span>{t('admin.confirmer_machine')}</span>
                <div className="rangee">
                  <Bouton variante="secondaire" className="btn-petit" onClick={() => setConfirmer(null)}>{t('common.annuler')}</Bouton>
                  <Bouton variante="danger" className="btn-petit" onClick={() => supprimer(m)}>{t('admin.confirmer_suppr')}</Bouton>
                </div>
              </div>
            ) : (
              <div className="rangee">
                <Bouton variante="secondaire" className="btn-petit" onClick={() => setEdition(m)}>{t('common.modifier')}</Bouton>
                <Bouton variante="lien" className="btn-petit texte-alerte" onClick={() => setConfirmer(m.id)}>{t('admin.supprimer_machine')}</Bouton>
              </div>
            )}
          </Carte>
        ))}
      </div>

      {impression ? (
        <div className="planche-qr" aria-hidden="true">
          {actives.map(m => (
            <div key={m.id} className="etiquette-qr">
              <div className="etiquette-marque"><b>X</b>SPORT</div>
              <Qr texte={urlMachine(m.code)} taille={170} />
              <b className="etiquette-nom">{m.nom}</b>
              <small>Scannez avec l'appareil photo du téléphone</small>
              <small dir="rtl" lang="ar">امسح الرمز بكاميرا الهاتف</small>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function EditeurMachine({ initiale, onFini }: { initiale: Partial<Machine>; onFini: (r: Retour) => Promise<void> }) {
  const { t } = useTranslation();
  const l = langueActuelle();
  const textes = useTextes(l);
  const [m, setM] = useState<Partial<Machine>>(initiale);
  const [fichier, setFichier] = useState<File | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [choix, setChoix] = useState(false);
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => () => { if (apercu) URL.revokeObjectURL(apercu); }, [apercu]);

  async function enregistrer() {
    if (!m.nom?.trim()) return setErreur(t('admin.machine_nom_requis'));
    setCharge(true);
    setErreur(null);
    let nouvelle: string | null = null;
    try {
      if (fichier) nouvelle = await envoyerPhotoSalle('machines', m.nom, fichier);
      await sauverMachine({ id: m.id, nom: m.nom.trim(), zone: m.zone || null, description: m.description || null,
        photo_path: nouvelle ?? m.photo_path ?? null, exercices: m.exercices || [], actif: m.actif !== false });
      if (nouvelle && initiale.photo_path) await supprimerPhotoSalle(initiale.photo_path);
      if (!fichier && initiale.photo_path && !m.photo_path) await supprimerPhotoSalle(initiale.photo_path);
      await onFini({ ton: 'succes', texte: t('admin.machine_enregistree') });
    } catch (e) {
      if (nouvelle) await supprimerPhotoSalle(nouvelle);
      setErreur(erreurTexte(e, t));
      setCharge(false);
    }
  }

  return (
    <div className="pile">
      <h2 className="titre-l">{m.id ? t('admin.modifier_machine') : t('admin.nouvelle_machine')}</h2>
      <Champ label={t('admin.machine_nom')} value={m.nom || ''} maxLength={80} onChange={e => setM({ ...m, nom: e.target.value })} placeholder={t('admin.machine_nom_ex')} />
      <Champ label={t('admin.machine_zone')} value={m.zone || ''} maxLength={60} onChange={e => setM({ ...m, zone: e.target.value })} placeholder={t('admin.machine_zone_ex')} />
      <Zone label={t('admin.machine_description')} value={m.description || ''} max={1500} onChange={v => setM({ ...m, description: v })} />
      <Carte titre={t('admin.photo')}>
        {apercu ? <img className="photo-salle photo-machine-mini" src={apercu} alt="" /> : <PhotoSalle chemin={m.photo_path} alt="" className="photo-machine-mini" />}
        <div className="rangee">
          <label className="btn btn-secondaire btn-petit">
            <span>{m.photo_path || fichier ? t('profil.photo_changer') : t('profil.photo_ajouter')}</span>
            <input type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0] || null; setFichier(f); setApercu(f ? URL.createObjectURL(f) : null); }} />
          </label>
          {m.photo_path || fichier ? <Bouton variante="lien" className="btn-petit texte-alerte" onClick={() => { setFichier(null); setApercu(null); setM({ ...m, photo_path: null }); }}>{t('progres.supprimer')}</Bouton> : null}
        </div>
      </Carte>
      <Carte titre={t('admin.machine_exercices')}>
        {(m.exercices || []).length ? (
          <ul className="liste-mesures">
            {(m.exercices || []).map(x => (
              <li key={x} className="ligne-mesure">
                <span className="ligne-date">{nomExercice(textes, x)}</span>
                <span />
                <button type="button" className="mini-btn mini-btn-danger" aria-label={t('progres.supprimer')}
                  onClick={() => setM({ ...m, exercices: (m.exercices || []).filter(y => y !== x) })}>✕</button>
              </li>
            ))}
          </ul>
        ) : <p className="texte-doux">{t('admin.aucun_exercice_lie')}</p>}
        {(m.exercices || []).length < 20 ? <Bouton variante="secondaire" className="btn-petit" onClick={() => setChoix(true)}>+ {t('entrainement.ajouter_exercice')}</Bouton> : null}
      </Carte>
      <Coche coche={m.actif !== false} onChange={v => setM({ ...m, actif: v })}>{t('admin.machine_active')}</Coche>
      {erreur ? <Message ton="erreur">{erreur}</Message> : null}
      <div className="rangee-boutons">
        <Bouton variante="secondaire" onClick={() => onFini(null)}>{t('common.annuler')}</Bouton>
        <Bouton chargement={charge} onClick={enregistrer}>{t('common.enregistrer')}</Bouton>
      </div>
      {choix ? <ChoixExercice onFermer={() => setChoix(false)} onChoisir={id => { setChoix(false); if (!(m.exercices || []).includes(id)) setM({ ...m, exercices: [...(m.exercices || []), id] }); }} /> : null}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// Photos et vidéos des exercices
// ════════════════════════════════════════════════════════════════
export function AdminExercices() {
  const { t } = useTranslation();
  const medias = useMedias();
  const f = useFiltreExercices();
  const [ouvert, setOuvert] = useState<string | null>(null);
  const avec = Object.keys(medias).length;
  return (
    <div className="pile">
      <p className="texte-doux">{t('admin.exercices_aide')}</p>
      <p className="petit">{t('admin.exercices_compte', { n: avec, total: Object.keys(PAR_ID).length })}</p>
      {ouvert ? <EditeurMedia id={ouvert} onFermer={() => setOuvert(null)} /> : (
        <>
          <FiltresExercices f={f} />
          <div className="liste-exo">
            {f.liste.map(e => (
              <LigneExercice key={e.id} e={e} nom={nomExercice(f.textes, e.id)} onClic={() => setOuvert(e.id)}
                fin={<span className="medias-etat">{medias[e.id]?.photo_path ? '📷' : ''}{medias[e.id]?.youtube ? '▶️' : ''}</span>} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function EditeurMedia({ id, onFermer }: { id: string; onFermer: () => void }) {
  const { t } = useTranslation();
  const l = langueActuelle();
  const textes = useTextes(l);
  const actuel = useMedias()[id];
  const [photo, setPhoto] = useState<string | null>(actuel?.photo_path ?? null);
  const [fichier, setFichier] = useState<File | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [lien, setLien] = useState(actuel?.youtube ? `https://youtu.be/${actuel.youtube}` : '');
  const [charge, setCharge] = useState(false);
  const [retour, setRetour] = useState<Retour>(null);
  const video = idYoutube(lien);
  const lienInvalide = !!lien.trim() && !video;
  useEffect(() => () => { if (apercu) URL.revokeObjectURL(apercu); }, [apercu]);

  async function enregistrer() {
    if (lienInvalide) return;
    setCharge(true);
    setRetour(null);
    let nouvelle: string | null = null;
    try {
      if (fichier) nouvelle = await envoyerPhotoSalle('exercices', id, fichier);
      const chemin = nouvelle ?? photo;
      await sauverMedia(id, chemin, video);
      if (actuel?.photo_path && actuel.photo_path !== chemin) await supprimerPhotoSalle(actuel.photo_path);
      await rechargerMedias();
      setFichier(null);
      setApercu(null);
      setPhoto(chemin);
      setRetour({ ton: 'succes', texte: t('admin.media_enregistre') });
    } catch (e) {
      if (nouvelle) await supprimerPhotoSalle(nouvelle);
      setRetour({ ton: 'erreur', texte: erreurTexte(e, t) });
    } finally {
      setCharge(false);
    }
  }

  return (
    <Carte titre={nomExercice(textes, id)} action={<button type="button" className="lien-carte" onClick={onFermer}>{t('progres.fermer')}</button>}>
      <h3 className="petit">{t('admin.photo')}</h3>
      {apercu ? <img className="photo-salle photo-exercice" src={apercu} alt="" /> : <PhotoSalle chemin={photo} alt="" className="photo-exercice" />}
      <div className="rangee">
        <label className="btn btn-secondaire btn-petit">
          <span>{photo || fichier ? t('profil.photo_changer') : t('profil.photo_ajouter')}</span>
          <input type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0] || null; setFichier(f); setApercu(f ? URL.createObjectURL(f) : null); }} />
        </label>
        {photo || fichier ? <Bouton variante="lien" className="btn-petit texte-alerte" onClick={() => { setFichier(null); setApercu(null); setPhoto(null); }}>{t('progres.supprimer')}</Bouton> : null}
      </div>
      <Champ label={t('admin.lien_youtube')} dir="ltr" inputMode="url" value={lien} onChange={e => setLien(e.target.value)} placeholder="https://youtu.be/…"
        erreur={lienInvalide ? t('admin.lien_youtube_invalide') : null} aide={t('admin.lien_youtube_aide')} />
      {video ? <img className="photo-salle photo-exercice" src={urlMiniature(video)} alt="" /> : null}
      {retour ? <Message ton={retour.ton}>{retour.texte}</Message> : null}
      <Bouton chargement={charge} disabled={lienInvalide} onClick={enregistrer}>{t('common.enregistrer')}</Bouton>
    </Carte>
  );
}

// ════════════════════════════════════════════════════════════════
// Défis
// ════════════════════════════════════════════════════════════════
export function AdminDefis() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const texte = useTexteDefi();
  const { donnees, erreur, charger } = useDefisAdmin();
  const [edition, setEdition] = useState<Partial<DefiAdmin> | null>(null);
  const [confirmer, setConfirmer] = useState<number | null>(null);
  const [retour, setRetour] = useState<Retour>(null);
  const auj = aujourdhuiIso();

  async function supprimer(id: number) {
    try {
      await supprimerDefi(id);
      setConfirmer(null);
      await charger();
    } catch (e) {
      setRetour({ ton: 'erreur', texte: erreurTexte(e, t) });
    }
  }

  if (edition) return <EditeurDefi initial={edition} onFini={async r => { setEdition(null); if (r) setRetour(r); await charger(); }} />;
  return (
    <div className="pile">
      <p className="texte-doux">{t('admin.defis_aide')}</p>
      <Bouton onClick={() => setEdition({ titre: '', description: '', metrique: 'seances', cible: 12, debut: auj, fin: plusJours(auj, 30), points: 50 })}>+ {t('admin.nouveau_defi')}</Bouton>
      {retour ? <Message ton={retour.ton}>{retour.texte}</Message> : null}
      {erreur ? <Message ton="erreur">{erreur}</Message> : null}
      {donnees && !donnees.length ? <p className="texte-doux">{t('admin.t_aucun_defi')}</p> : null}
      {(donnees || []).map(d => (
        <Carte key={d.id} titre={d.titre} action={<small className="texte-doux">{d.fin < auj ? t('salle.termine') : d.debut > auj ? t('salle.a_venir') : t('salle.en_cours')}</small>}>
          <p className="petit">{texte({ ...d, valeur: 0 }, false)} · +{d.points} {t('motivation.pts')}</p>
          <p className="texte-doux petit">{formatDate(d.debut, l, { day: 'numeric', month: 'short' })} → {formatDate(d.fin, l, { day: 'numeric', month: 'short', year: 'numeric' })}
            {' · '}{t('admin.t_defi_chiffres', { p: d.participants, r: d.reussis })}</p>
          {confirmer === d.id ? (
            <div className="confirmer">
              <span>{t('admin.confirmer_defi')}</span>
              <div className="rangee">
                <Bouton variante="secondaire" className="btn-petit" onClick={() => setConfirmer(null)}>{t('common.annuler')}</Bouton>
                <Bouton variante="danger" className="btn-petit" onClick={() => supprimer(d.id)}>{t('admin.confirmer_suppr')}</Bouton>
              </div>
            </div>
          ) : (
            <div className="rangee">
              <Bouton variante="secondaire" className="btn-petit" onClick={() => setEdition(d)}>{t('common.modifier')}</Bouton>
              <Bouton variante="lien" className="btn-petit texte-alerte" onClick={() => setConfirmer(d.id)}>{t('admin.supprimer_defi')}</Bouton>
            </div>
          )}
        </Carte>
      ))}
    </div>
  );
}

function EditeurDefi({ initial, onFini }: { initial: Partial<DefiAdmin>; onFini: (r: Retour) => Promise<void> }) {
  const { t } = useTranslation();
  const [v, setV] = useState({
    titre: initial.titre || '', description: initial.description || '', metrique: (initial.metrique || 'seances') as Metrique,
    cible: String(initial.cible ?? ''), debut: initial.debut || '', fin: initial.fin || '', points: String(initial.points ?? 50)
  });
  const [erreurs, setErreurs] = useState<string[]>([]);
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function enregistrer() {
    const d = { titre: v.titre, cible: lireNombre(v.cible), debut: v.debut, fin: v.fin, points: lireNombre(v.points) };
    const e = erreursDefi(d);
    setErreurs(e);
    if (e.length) return;
    setCharge(true);
    setErreur(null);
    try {
      await sauverDefi({ id: initial.id ?? null, titre: v.titre.trim(), description: v.description.trim() || null, metrique: v.metrique,
        cible: d.cible, debut: v.debut, fin: v.fin, points: Math.round(d.points ?? 0) });
      await onFini({ ton: 'succes', texte: t('admin.defi_enregistre') });
    } catch (err) {
      setErreur(erreurTexte(err, t));
      setCharge(false);
    }
  }
  const err = (k: string) => (erreurs.includes(k) ? t(`admin.defi_err_${k}`) : null);

  return (
    <div className="pile">
      <h2 className="titre-l">{initial.id ? t('admin.modifier_defi') : t('admin.nouveau_defi')}</h2>
      <Champ label={t('admin.defi_titre')} value={v.titre} maxLength={80} onChange={e => setV({ ...v, titre: e.target.value })} placeholder={t('admin.defi_titre_ex')} erreur={err('titre')} />
      <Zone label={t('admin.defi_description')} value={v.description} max={600} rows={3} onChange={x => setV({ ...v, description: x })} />
      <div className="grille-champs grille-2">
        <Choix label={t('admin.defi_metrique')} value={v.metrique} onChange={e => setV({ ...v, metrique: e.target.value as Metrique })}
          options={METRIQUES.map(m => ({ valeur: m, texte: t(`admin.dm_${m}`) }))} />
        <Champ label={t('admin.defi_cible')} inputMode="decimal" value={v.cible} onChange={e => setV({ ...v, cible: e.target.value })} erreur={err('cible')} />
        <Champ label={t('admin.defi_debut')} type="date" value={v.debut} onChange={e => setV({ ...v, debut: e.target.value })} erreur={err('debut')} />
        <Champ label={t('admin.defi_fin')} type="date" value={v.fin} onChange={e => setV({ ...v, fin: e.target.value })} erreur={err('fin')} />
        <Champ label={t('admin.defi_points')} inputMode="numeric" value={v.points} onChange={e => setV({ ...v, points: e.target.value })} erreur={err('points')} />
      </div>
      <p className="texte-doux petit">{t('admin.defi_aide_calcul')}</p>
      {erreur ? <Message ton="erreur">{erreur}</Message> : null}
      <div className="rangee-boutons">
        <Bouton variante="secondaire" onClick={() => onFini(null)}>{t('common.annuler')}</Bouton>
        <Bouton chargement={charge} onClick={enregistrer}>{t('common.enregistrer')}</Bouton>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// Aide : questions fréquentes
// ════════════════════════════════════════════════════════════════
export function AdminAide() {
  const { t } = useTranslation();
  const [liste, setListe] = useState<QuestionFaq[] | null>(null);
  const [edition, setEdition] = useState<Partial<QuestionFaq> | null>(null);
  const [confirmer, setConfirmer] = useState<number | null>(null);
  const [retour, setRetour] = useState<Retour>(null);
  const charger = async () => {
    try {
      setListe(await lireFaq());
    } catch (e) {
      setRetour({ ton: 'erreur', texte: erreurTexte(e, t) });
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { charger(); }, []);

  async function supprimer(id: number) {
    try {
      await supprimerFaq(id);
      setConfirmer(null);
      await charger();
    } catch (e) {
      setRetour({ ton: 'erreur', texte: erreurTexte(e, t) });
    }
  }

  if (edition) return <EditeurFaq initiale={edition} onFini={async r => { setEdition(null); if (r) setRetour(r); await charger(); }} />;
  return (
    <div className="pile">
      <p className="texte-doux">{t('admin.aide_texte')}</p>
      <Bouton onClick={() => setEdition({ ordre: (liste || []).reduce((m, q) => Math.max(m, q.ordre), 0) + 10, actif: true })}>+ {t('admin.nouvelle_question')}</Bouton>
      {retour ? <Message ton={retour.ton}>{retour.texte}</Message> : null}
      {!liste ? <p className="texte-doux">{t('common.chargement')}</p> : null}
      {(liste || []).map(q => (
        <Carte key={q.id} titre={q.question_fr} action={q.actif ? undefined : <span className="texte-doux petit">{t('admin.machine_inactive')}</span>}>
          <p className="texte-pre petit">{q.reponse_fr}</p>
          <small className="texte-doux">{[q.question_ar ? 'AR ✓' : 'AR —', q.question_en ? 'EN ✓' : 'EN —', `${t('admin.ordre')} ${q.ordre}`].join(' · ')}</small>
          {confirmer === q.id ? (
            <div className="rangee">
              <Bouton variante="secondaire" className="btn-petit" onClick={() => setConfirmer(null)}>{t('common.annuler')}</Bouton>
              <Bouton variante="danger" className="btn-petit" onClick={() => supprimer(q.id)}>{t('admin.confirmer_suppr')}</Bouton>
            </div>
          ) : (
            <div className="rangee">
              <Bouton variante="secondaire" className="btn-petit" onClick={() => setEdition(q)}>{t('common.modifier')}</Bouton>
              <Bouton variante="lien" className="btn-petit texte-alerte" onClick={() => setConfirmer(q.id)}>{t('admin.supprimer_machine')}</Bouton>
            </div>
          )}
        </Carte>
      ))}
    </div>
  );
}

function EditeurFaq({ initiale, onFini }: { initiale: Partial<QuestionFaq>; onFini: (r: Retour) => Promise<void> }) {
  const { t } = useTranslation();
  const [q, setQ] = useState<Partial<QuestionFaq>>(initiale);
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const champ = (k: keyof QuestionFaq) => (v: string) => setQ({ ...q, [k]: v });
  async function enregistrer() {
    if (!q.question_fr?.trim() || !q.reponse_fr?.trim()) return setErreur(t('admin.question_requise'));
    setCharge(true);
    setErreur(null);
    try {
      await sauverFaq(q as Record<string, unknown>);
      await onFini({ ton: 'succes', texte: t('admin.question_enregistree') });
    } catch (e) {
      setErreur(erreurTexte(e, t));
      setCharge(false);
    }
  }
  return (
    <div className="pile">
      <h2 className="titre-l">{q.id ? t('admin.modifier_question') : t('admin.nouvelle_question')}</h2>
      <Champ label={t('admin.question_fr')} value={q.question_fr || ''} maxLength={200} onChange={e => champ('question_fr')(e.target.value)} />
      <Zone label={t('admin.reponse_fr')} value={q.reponse_fr || ''} max={2000} onChange={champ('reponse_fr')} />
      <Champ label={t('admin.question_ar')} dir="rtl" lang="ar" value={q.question_ar || ''} maxLength={200} onChange={e => champ('question_ar')(e.target.value)} />
      <Zone label={t('admin.reponse_ar')} value={q.reponse_ar || ''} max={2000} onChange={champ('reponse_ar')} />
      <Champ label={t('admin.question_en')} dir="ltr" lang="en" value={q.question_en || ''} maxLength={200} onChange={e => champ('question_en')(e.target.value)} />
      <Zone label={t('admin.reponse_en')} value={q.reponse_en || ''} max={2000} onChange={champ('reponse_en')} />
      <div className="grille-champs grille-2">
        <Champ label={t('admin.ordre')} inputMode="numeric" value={String(q.ordre ?? 100)} onChange={e => setQ({ ...q, ordre: Number(e.target.value.replace(/\D/g, '')) || 0 })} />
      </div>
      <p className="texte-doux petit">{t('admin.question_aide')}</p>
      <Coche coche={q.actif !== false} onChange={v => setQ({ ...q, actif: v })}>{t('admin.machine_active')}</Coche>
      {erreur ? <Message ton="erreur">{erreur}</Message> : null}
      <div className="rangee-boutons">
        <Bouton variante="secondaire" onClick={() => onFini(null)}>{t('common.annuler')}</Bouton>
        <Bouton chargement={charge} onClick={enregistrer}>{t('common.enregistrer')}</Bouton>
      </div>
    </div>
  );
}
