import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { langueActuelle } from '../../i18n';
import { useSession } from '../../lib/session';
import { ageDepuis, formatDate, formatNombre, plusJours } from '../../lib/utils';
import { aujourdhuiIso, dernieresValeurs, imc, MESURES, num, resumePoids, trierParDate, type Mensuration, type Pesee } from '../../lib/progres';
import type { Seance } from '../../lib/entrainement';
import { estErreurReseau, type Programme } from '../../lib/donnees';
import type { Niveau, Objectif } from '../../lib/types';
import { coachObjectifs, coachSupprimerProgramme, envoyerMessage, oublier, useDonneesAdherent, useFicheAdherent, type FicheAdherent } from '../../coach/donnees';
import { textePropre, totauxParJour } from '../../coach/messages';
import { niveauDe, objectifsSemaine } from '../../motivation/niveaux';
import { ACTIVITE_PAR_ID } from '../../motivation/activites';
import type { ActiviteFaite } from '../../motivation/donnees';
import { objectifsEstimes, objectifsFinaux } from '../../nutrition/calculs';
import type { ReglagesNutrition } from '../../nutrition/types';
import { MODELES } from '../../exercices/modeles';
import { nomExercice, useTextes } from '../../exercices/catalogue';
import { Avatar } from '../../components/Avatar';
import { Courbe } from '../../components/Courbe';
import { useCible, useDuree } from '../../components/Exercices';
import { DetailSeance } from '../Historique';
import { EditionObjectifs } from '../Motivation';
import { Bouton, Carte, Ecran, Message, Pastille, Segment } from '../../components/ui';

type Onglet = 'resume' | 'seances' | 'programmes' | 'nutrition';
interface ProfilBrut { user_id: string; photo_path: string | null; date_naissance: string | null; sexe: 'F' | 'H' | null; taille_cm: number | null; poids_actuel: number | null; poids_initial: number | null; poids_cible: number | null; objectif: Objectif | null; niveau: Niveau | null }

/** Fiche d'un adhérent vue par son coach (jamais ses photos de progression) */
export default function CoachAdherent() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const onglet = (params.get('onglet') as Onglet) || 'resume';
  const { donnees: f, erreur, charger: rechargerFiche } = useFicheAdherent(id);
  const { donnees: profils } = useDonneesAdherent<ProfilBrut>('xs_profils', id, { ordre: 'user_id', max: 1, actif: !!f?.partage });
  const p = profils?.[0] ?? null;

  const titre = f ? `${f.prenom} ${f.nom}` : t('coach.fiche');
  const ecrire = (
    <Link to={`/coach/messages/${id}`} className="icone-btn" aria-label={t('coach.ecrire')} title={t('coach.ecrire')}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
    </Link>
  );

  if (erreur && !f) {
    return <Ecran retour titre={titre}><Message ton="erreur">{estErreurReseau(erreur) ? t('common.erreur_reseau') : t('coach.non_suivi')}</Message></Ecran>;
  }
  if (!f) return <Ecran retour titre={titre}><p className="texte-doux">{t('common.chargement')}</p></Ecran>;
  const l = langueActuelle();
  const age = ageDepuis(p?.date_naissance || f.date_naissance);

  return (
    <Ecran retour titre={titre} actions={ecrire}>
      <div className="identite">
        <Avatar chemin={p?.photo_path} prenom={f.prenom} nom={f.nom} taille={64} />
        <div className="identite-texte">
          <span className="texte-doux petit">
            {[f.numero ? t('accueil.adherent', { numero: f.numero }) : '', age !== null ? t('profil.age_val', { count: age }) : '', (f.sports || []).join(', ')].filter(Boolean).join(' · ')}
          </span>
          <div className="rangee">
            {p?.objectif ? <Pastille ton="ok">{t(`profil.obj_${p.objectif}`)}</Pastille> : null}
            {p?.niveau ? <Pastille ton="neutre">{t(`profil.niv_${p.niveau}`)}</Pastille> : null}
          </div>
        </div>
      </div>

      {!f.partage ? (
        <Message ton="info">{t('coach.partage_coupe', { prenom: f.prenom })}</Message>
      ) : (
        <>
          <Segment<Onglet> label={t('coach.fiche')} valeur={onglet} onChange={o => setParams({ onglet: o }, { replace: true })} options={[
            { valeur: 'resume', texte: t('coach.o_resume') },
            { valeur: 'seances', texte: t('coach.o_seances') },
            { valeur: 'programmes', texte: t('coach.o_programmes') },
            { valeur: 'nutrition', texte: t('coach.o_nutrition') }
          ]} />
          {onglet === 'resume' ? <Resume f={f} p={p} l={l} onChange={rechargerFiche} /> : null}
          {onglet === 'seances' ? <Seances id={id} /> : null}
          {onglet === 'programmes' ? <Programmes id={id} /> : null}
          {onglet === 'nutrition' ? <Nutrition id={id} p={p} age={age} /> : null}
        </>
      )}
    </Ecran>
  );
}

// ── Résumé : poids, objectifs de la semaine, niveau, mensurations ──
function Resume({ f, p, l, onChange }: { f: FicheAdherent; p: ProfilBrut | null; l: ReturnType<typeof langueActuelle>; onChange: () => Promise<void> }) {
  const { t } = useTranslation();
  const { donnees: brutes } = useDonneesAdherent<Pesee>('xs_pesees', f.user_id, { ordre: 'date', asc: true, max: 400 });
  const { donnees: mens } = useDonneesAdherent<Mensuration>('xs_mensurations', f.user_id, { ordre: 'date', asc: true, max: 100 });
  const [edition, setEdition] = useState(false);
  const pesees = useMemo(() => trierParDate(brutes || []), [brutes]);
  const r = resumePoids(pesees, num(p?.poids_initial));
  const actuel = r.actuel ?? num(p?.poids_actuel);
  const cible = num(p?.poids_cible);
  const valeurImc = imc(actuel, num(p?.taille_cm));
  const kg = t('profil.unite_kg');
  const fmt = (n: number) => formatNombre(n, l);
  const prog = f.progression;
  const recents = pesees.filter(x => x.date >= plusJours(aujourdhuiIso(), -180)).map(x => ({ date: x.date, valeur: x.poids }));
  const derniers = dernieresValeurs(mens || []);

  return (
    <>
      <Carte titre={t('accueil.poids')}>
        {actuel !== null ? (
          <>
            <div className="poids-tete">
              <div className="grand-chiffre"><b>{fmt(actuel)}</b><span>{kg}</span></div>
              {cible !== null ? <Pastille ton="neutre">{t('progres.objectif_vers', { cible: fmt(cible) })}</Pastille> : null}
            </div>
            {r.derniere ? <p className="texte-doux petit">{t('accueil.derniere_pesee', { date: formatDate(r.derniere, l, { day: 'numeric', month: 'long' }) })}
              {r.depart !== null ? ` · ${t('coach.depart', { kg: fmt(r.depart) })}` : ''}{valeurImc !== null ? ` · ${t('accueil.imc')} ${fmt(valeurImc)}` : ''}</p> : null}
            {recents.length > 1 ? <Courbe points={recents} cible={cible ?? undefined} unite={kg} hauteur={120} compacte libelle={t('progres.courbe_poids')} /> : null}
          </>
        ) : <p className="texte-doux">{t('coach.pas_de_pesee')}</p>}
      </Carte>

      {prog ? (
        <Carte titre={t('motivation.semaine')} action={<button type="button" className="lien-carte" onClick={() => setEdition(!edition)}>{edition ? t('common.annuler') : t('common.modifier')}</button>}>
          {edition ? (
            <EditionObjectifs p={prog} sauver={o => coachObjectifs(f.user_id, o)} onFini={async () => { oublier(`coach-fiche:${f.user_id}`); await onChange(); setEdition(false); }} />
          ) : (
            <div className="objectifs-semaine">
              {objectifsSemaine(prog).map(([cle, fait, c]) => (
                <div key={cle} className={`objectif-semaine ${fait >= c ? 'atteint' : ''}`}>
                  <div className="nutriment-tete">
                    <span>{t(`motivation.o_${cle}`)}</span>
                    <b>{formatNombre(fait, l, 0)} <small>/ {formatNombre(c, l, 0)}{cle === 'cardio_min' ? ' min' : ''}</small>{fait >= c ? ' ✓' : ''}</b>
                  </div>
                  <div className="barre"><i style={{ width: `${Math.min(100, (fait / c) * 100)}%` }} /></div>
                </div>
              ))}
            </div>
          )}
          {!edition ? <p className="texte-doux petit">{prog.objectifs.coach ? t('coach.objectifs_par', { prenom: prog.objectifs.coach }) : t('coach.objectifs_aide')}</p> : null}
        </Carte>
      ) : null}

      {prog ? (
        <Carte titre={t('coach.progression')}>
          <div className="mini-stats">
            <span>★ {t(`motivation.n_${niveauDe(prog.points).actuel.id}`)} · {formatNombre(prog.points, l, 0)} {t('motivation.pts')}</span>
            <span>🔥 {Number(prog.stats.semaines_actuelle ?? 0)} {t('motivation.semaines_affilee', { count: Number(prog.stats.semaines_actuelle ?? 0) })}</span>
            <span>🏋️ {t('coach.seances_total', { count: Number(prog.stats.seances_total ?? 0) })}</span>
            <span>🏆 {t('coach.records', { count: Number(prog.stats.records_total ?? 0) })}</span>
            <span>🏅 {prog.badges.length}</span>
          </div>
        </Carte>
      ) : null}

      {Object.keys(derniers).length ? (
        <Carte titre={t('progres.onglet_mensurations')}>
          <dl className="valeurs">
            {MESURES.filter(m => derniers[m]).map(m => (
              <div key={m}><dt>{t(`progres.m_${m}`)}</dt><dd>{fmt(derniers[m]!.valeur)} {m === 'masse_grasse' ? '%' : t('profil.unite_cm')}</dd></div>
            ))}
          </dl>
        </Carte>
      ) : null}
      <p className="texte-doux petit">{t('coach.jamais_photos')}</p>
    </>
  );
}

// ── Séances : détail, commentaire du coach ; activités cardio ──
function Seances({ id }: { id: string }) {
  const { t } = useTranslation();
  const l = langueActuelle();
  const duree = useDuree();
  const [params, setParams] = useSearchParams();
  const ouverte = params.get('s');
  const { donnees, erreur } = useDonneesAdherent<Seance>('xs_seances', id, { ordre: 'debut', max: 40 });
  const { donnees: activites } = useDonneesAdherent<ActiviteFaite>('xs_activites', id, { ordre: 'date', max: 15, depuis: { col: 'date', valeur: plusJours(aujourdhuiIso(), -30) } });

  return (
    <>
      {erreur && !donnees ? <Message ton="erreur">{t('common.erreur')}</Message> : null}
      {!donnees && !erreur ? <p className="texte-doux">{t('common.chargement')}</p> : null}
      {donnees && !donnees.length ? <Carte className="carte-discrete"><p className="texte-doux">{t('entrainement.aucune_seance')}</p></Carte> : null}
      {donnees && donnees.length ? (
        <Carte titre={t('coach.dernieres_seances')}>
          <ul className="liste-mesures">
            {donnees.map(s => (
              <li key={s.id} className="seance-ligne">
                <button type="button" className="ligne-mesure ligne-mesure-detail" aria-expanded={ouverte === s.id}
                  onClick={() => setParams(ouverte === s.id ? { onglet: 'seances' } : { onglet: 'seances', s: s.id }, { replace: true })}>
                  <span className="ligne-date"><b>{s.nom}</b></span>
                  <span className="texte-doux petit">
                    {formatDate(s.debut, l, { weekday: 'long', day: 'numeric', month: 'short' })} · {duree(s.duree_s)} · {t('entrainement.nb_series', { count: s.nb_series })}
                    {s.volume ? ` · ${formatNombre(s.volume, l, 0)} kg` : ''}
                  </span>
                </button>
                {ouverte === s.id ? <DetailCoach seance={s} adherent={id} /> : null}
              </li>
            ))}
          </ul>
        </Carte>
      ) : null}
      {activites && activites.length ? (
        <Carte titre={t('coach.activites_30j')}>
          <ul className="liste-mesures">
            {activites.map(a => (
              <li key={a.id} className="ligne-mesure ligne-mesure-detail">
                <span className="ligne-date"><b>{ACTIVITE_PAR_ID[a.type]?.icone} {t(`motivation.a_${a.type}`, { defaultValue: a.type })}</b></span>
                <span className="texte-doux petit">
                  {formatDate(a.date, l, { weekday: 'short', day: 'numeric', month: 'short' })} · {a.duree_min} min
                  {a.distance_km ? ` · ${formatNombre(a.distance_km, l)} km` : ''} · {t(`motivation.i_${a.intensite}`)}
                </span>
              </li>
            ))}
          </ul>
        </Carte>
      ) : null}
    </>
  );
}

function DetailCoach({ seance, adherent }: { seance: Seance; adherent: string }) {
  const { t } = useTranslation();
  const [texte, setTexte] = useState('');
  const [charge, setCharge] = useState(false);
  const [nouveau, setNouveau] = useState(0);
  const [message, setMessage] = useState<{ ton: 'succes' | 'erreur'; texte: string } | null>(null);
  async function commenter() {
    const propre = textePropre(texte);
    if (!propre) return;
    setCharge(true);
    setMessage(null);
    try {
      await envoyerMessage(adherent, propre, seance.id);
      setTexte('');
      setNouveau(n => n + 1);
      setMessage({ ton: 'succes', texte: t('coach.commentaire_envoye') });
    } catch (e) {
      setMessage({ ton: 'erreur', texte: estErreurReseau(e) ? t('common.erreur_reseau') : t('common.erreur') });
    } finally {
      setCharge(false);
    }
  }
  return (
    <div className="pile-serree">
      <DetailSeance seance={seance} nouveau={nouveau} />
      <div className="saisie-commentaire">
        <textarea dir="auto" rows={2} maxLength={2000} value={texte} placeholder={t('coach.commenter_place')} aria-label={t('coach.commenter')}
          onChange={e => setTexte(e.target.value)} />
        <Bouton variante="secondaire" className="btn-petit" chargement={charge} disabled={!textePropre(texte)} onClick={commenter}>{t('coach.commenter')}</Bouton>
      </div>
      {message ? <Message ton={message.ton}>{message.texte}</Message> : null}
    </div>
  );
}

// ── Programmes : ceux de l'adhérent ; le coach crée et modifie les siens ──
function Programmes({ id }: { id: string }) {
  const { t } = useTranslation();
  const l = langueActuelle();
  const textes = useTextes(l);
  const cibleTexte = useCible();
  const { donnees, charger } = useDonneesAdherent<Programme>('xs_programmes', id, { ordre: 'updated_at', max: 30 });
  const { session } = useSession();
  const moi = session?.user.id;
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [confirmer, setConfirmer] = useState<string | null>(null);
  const [modele, setModele] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  async function supprimer(pid: string) {
    try {
      await coachSupprimerProgramme(pid);
      setConfirmer(null);
      await charger();
    } catch (e) {
      setMessage(estErreurReseau(e) ? t('common.erreur_reseau') : t('common.erreur'));
    }
  }

  return (
    <>
      <Carte titre={t('coach.nouveau_programme')}>
        <p className="texte-doux petit">{t('coach.nouveau_programme_aide')}</p>
        <Link className="btn btn-principal" to={`/coach/adherent/${id}/programme/nouveau`}><span>{t('coach.creer_vide')}</span></Link>
        <div className="rangee">
          <select className="select-simple" value={modele} onChange={e => setModele(e.target.value)} aria-label={t('coach.partir_modele')}>
            <option value="">{t('coach.partir_modele')}</option>
            {MODELES.map(m => <option key={m.id} value={m.id}>{t(`modeles.${m.id}_nom`)}</option>)}
          </select>
          {modele ? <Link className="btn btn-secondaire btn-petit" to={`/coach/adherent/${id}/programme/modele-${modele}`}><span>{t('coach.adapter')}</span></Link> : null}
        </div>
      </Carte>
      {message ? <Message ton="erreur">{message}</Message> : null}
      <Carte titre={t('coach.ses_programmes')}>
        {!donnees ? <p className="texte-doux">{t('common.chargement')}</p> : null}
        {donnees && !donnees.length ? <p className="texte-doux">{t('entrainement.aucun_programme')}</p> : null}
        <div className="liste-cartes">
          {(donnees || []).map(p => (
            <div key={p.id} className="carte-lien carte-lien-col">
              <button type="button" className="ligne-bouton" onClick={() => setOuvert(ouvert === p.id ? null : p.id)} aria-expanded={ouvert === p.id}>
                <span className="carte-lien-texte">
                  <b>{p.nom}</b>
                  <small>{t('entrainement.nb_jours', { count: p.contenu.jours.length })} · {formatDate(p.updated_at, l, { day: 'numeric', month: 'short' })}</small>
                </span>
                <span className="rangee">
                  {p.actif ? <Pastille ton="ok">{t('entrainement.suivi')}</Pastille> : null}
                  {p.coach_id ? <Pastille ton="neutre">{p.coach_id === moi ? t('coach.par_vous') : t('coach.par_coach')}</Pastille> : null}
                </span>
              </button>
              {ouvert === p.id ? (
                <div className="pile-serree">
                  {p.contenu.jours.map((j, i) => (
                    <div key={i}>
                      <b className="petit">{j.nom}</b>
                      <ol className="liste-prog">
                        {j.exos.map((x, k) => <li key={k}><span>{nomExercice(textes, x.ex)}</span><small>{cibleTexte(x.ex, x.series, x.reps)}</small></li>)}
                      </ol>
                    </div>
                  ))}
                  {p.coach_id === moi ? (
                    confirmer === p.id ? (
                      <div className="confirmer">
                        <span>{t('entrainement.confirmer_suppr_prog')}</span>
                        <div className="rangee-boutons">
                          <Bouton variante="secondaire" onClick={() => setConfirmer(null)}>{t('common.annuler')}</Bouton>
                          <Bouton variante="danger" onClick={() => supprimer(p.id)}>{t('progres.confirmer_suppr')}</Bouton>
                        </div>
                      </div>
                    ) : (
                      <div className="rangee-boutons">
                        <Link className="btn btn-secondaire" to={`/coach/adherent/${id}/programme/${p.id}`}><span>{t('common.modifier')}</span></Link>
                        <Bouton variante="lien" onClick={() => setConfirmer(p.id)}>{t('entrainement.supprimer_prog')}</Bouton>
                      </div>
                    )
                  ) : <p className="texte-doux petit">{t('coach.programme_adherent')}</p>}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </Carte>
    </>
  );
}

// ── Nutrition : 7 derniers jours ──
function Nutrition({ id, p, age }: { id: string; p: ProfilBrut | null; age: number | null }) {
  const { t } = useTranslation();
  const l = langueActuelle();
  const auj = aujourdhuiIso();
  const debut = plusJours(auj, -6);
  const { donnees: lignes } = useDonneesAdherent<{ date: string; kcal: number; proteines: number }>('xs_repas', id, { ordre: 'date', asc: true, max: 2000, depuis: { col: 'date', valeur: debut } });
  const { donnees: eau } = useDonneesAdherent<{ date: string; verres: number }>('xs_eau', id, { ordre: 'date', asc: true, max: 20, depuis: { col: 'date', valeur: debut } });
  const { donnees: reglages } = useDonneesAdherent<ReglagesNutrition>('xs_nutrition_reglages', id, { ordre: 'user_id', max: 1 });
  const obj = objectifsFinaux(
    objectifsEstimes({ sexe: p?.sexe ?? null, poids: num(p?.poids_actuel), taille: num(p?.taille_cm), age, objectif: p?.objectif ?? null, niveau: p?.niveau ?? null }),
    reglages?.[0] ?? null);
  const parJour = totauxParJour(lignes || []);
  const eauParJour = Object.fromEntries((eau || []).map(e => [e.date, Number(e.verres)]));
  const jours = Array.from({ length: 7 }, (_, i) => plusJours(auj, -i));
  const notes = jours.filter(j => parJour[j]).length;

  if (!lignes) return <p className="texte-doux">{t('common.chargement')}</p>;
  return (
    <Carte titre={t('coach.nutrition_7j')}>
      <p className="texte-doux petit">
        {t('coach.jours_notes', { n: notes })}
        {obj ? ` · ${t('coach.objectif_kcal', { kcal: formatNombre(obj.kcal, l, 0), p: formatNombre(obj.proteines, l, 0) })}` : ''}
      </p>
      <ul className="liste-mesures">
        {jours.map(j => {
          const d = parJour[j];
          const part = d && obj ? Math.min(1.2, d.kcal / obj.kcal) : 0;
          return (
            <li key={j} className="ligne-mesure ligne-mesure-detail">
              <span className="ligne-date">{formatDate(j, l, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
              {d ? (
                <span className="petit">
                  <b>{formatNombre(d.kcal, l, 0)} {t('nutrition.kcal')}</b> · {formatNombre(d.proteines, l, 0)} {t('nutrition.g')} {t('nutrition.proteines').toLowerCase()}
                  {eauParJour[j] ? ` · 💧 ${eauParJour[j]}` : ''}
                </span>
              ) : <span className="texte-doux petit">{t('coach.rien_note')}{eauParJour[j] ? ` · 💧 ${eauParJour[j]}` : ''}</span>}
              {d && obj ? <div className="barre barre-fine"><i style={{ width: `${Math.min(100, part * 100)}%` }} /></div> : null}
            </li>
          );
        })}
      </ul>
    </Carte>
  );
}
