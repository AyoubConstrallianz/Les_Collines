import { useMemo, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { activerProgramme, estErreurReseau, sauverProgramme, supprimerProgramme, useFavoris, useProgrammes, useSeances, type Programme as TProgramme } from '../lib/donnees';
import { prochainJour } from '../lib/entrainement';
import { lancerSeance } from '../lib/lancer';
import { useSeanceEnCours } from '../lib/seance';
import { nomExercice, PAR_ID, useTextes } from '../exercices/catalogue';
import { contenuDepuisModele, MODELE_PAR_ID, type ContenuProgramme, type ExoProgramme } from '../exercices/modeles';
import { langueActuelle } from '../i18n';
import { ChoixExercice, useCible } from '../components/Exercices';
import { Bouton, Carte, Champ, Ecran, Message, Pastille } from '../components/ui';

type Msg = { ton: 'succes' | 'erreur'; texte: string } | null;

export default function Programme() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { donnees, charger } = useProgrammes();
  const modele = id.startsWith('modele-') ? MODELE_PAR_ID[id.slice(7)] : null;
  const nomJour = (cle: string) => t(`modeles.${cle}`);

  if (id === 'nouveau') {
    return <Editeur initial={{ jours: [{ nom: t('entrainement.jour_n', { n: 1 }), exos: [] }] }} nomInitial="" onFini={() => charger()} />;
  }
  if (id.startsWith('modele-')) {
    if (!modele) return <Navigate to="/entrainement/programmes" replace />;
    return <Vue nom={t(`modeles.${modele.id}_nom`)} description={t(`modeles.${modele.id}_desc`)} contenu={contenuDepuisModele(modele, nomJour)} modeleId={modele.id} onChange={charger} />;
  }
  const p = donnees?.find(x => x.id === id);
  if (!donnees) return <Ecran retour><p className="texte-doux">{t('common.chargement')}</p></Ecran>;
  if (!p) return <Navigate to="/entrainement/programmes" replace />;
  return <Vue programme={p} nom={p.nom} contenu={p.contenu} onChange={charger} />;
}

/** Lecture d'un programme (le mien ou un modèle) */
function Vue({ programme, nom, description, contenu, modeleId, onChange }: {
  programme?: TProgramme; nom: string; description?: string; contenu: ContenuProgramme; modeleId?: string; onChange: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const l = langueActuelle();
  const textes = useTextes(l);
  const navigate = useNavigate();
  const { session } = useSession();
  const enCours = useSeanceEnCours(session?.user.id);
  const { donnees: seances } = useSeances();
  const cible = useCible();
  const [edition, setEdition] = useState(false);
  const [message, setMessage] = useState<Msg>(null);
  const [charge, setCharge] = useState<string | null>(null);
  const [confirmer, setConfirmer] = useState(false);
  const suivant = programme ? prochainJour(programme.id, contenu.jours.length, seances || []) : -1;
  const erreur = (e: unknown) => setMessage({ ton: 'erreur', texte: estErreurReseau(e) ? t('common.erreur_reseau') : t('common.erreur') });

  if (edition && programme) {
    return <Editeur initial={programme.contenu} nomInitial={programme.nom} programme={programme} onFini={async () => { await onChange(); setEdition(false); }} />;
  }

  async function utiliser() {
    setCharge('utiliser');
    try {
      const nouveau = await sauverProgramme(null, nom, modeleId ?? null, contenu, true);
      await onChange();
      navigate(`/entrainement/programmes/${nouveau}`, { replace: true });
    } catch (e) {
      erreur(e);
    } finally {
      setCharge(null);
    }
  }

  async function suivre(actif: boolean) {
    if (!programme) return;
    setCharge('suivre');
    try {
      await activerProgramme(actif ? programme.id : null);
      await onChange();
      setMessage({ ton: 'succes', texte: actif ? t('entrainement.programme_suivi') : t('entrainement.programme_non_suivi') });
    } catch (e) {
      erreur(e);
    } finally {
      setCharge(null);
    }
  }

  async function supprimer() {
    if (!programme) return;
    setCharge('supprimer');
    try {
      await supprimerProgramme(programme.id);
      await onChange();
      navigate('/entrainement/programmes', { replace: true });
    } catch (e) {
      erreur(e);
      setCharge(null);
    }
  }

  async function demarrer(i: number) {
    if (!session) return;
    if (enCours) return navigate('/entrainement/seance');
    setCharge(`jour-${i}`);
    await lancerSeance(session.user.id, contenu.jours[i].nom, contenu.jours[i].exos, programme?.id ?? null, programme ? i : null);
    navigate('/entrainement/seance');
  }

  return (
    <Ecran retour titre={nom}>
      {description ? <p className="texte-doux">{description}</p> : null}
      {programme?.actif || programme?.coach_id ? (
        <div className="rangee">
          {programme.actif ? <Pastille ton="ok">{t('entrainement.suivi')}</Pastille> : null}
          {programme.coach_id ? <Pastille ton="neutre">{t('messages.par_coach')}</Pastille> : null}
        </div>
      ) : null}
      {message ? <Message ton={message.ton}>{message.texte}</Message> : null}
      {enCours ? <Message ton="info">{t('entrainement.deja_en_cours')}</Message> : null}

      {contenu.jours.map((j, i) => (
        <Carte key={i} titre={j.nom} className={i === suivant ? 'carte-accent' : ''}
          action={i === suivant ? <Pastille ton="ok">{t('entrainement.prochaine')}</Pastille> : undefined}>
          <ol className="liste-prog">
            {j.exos.map((x, k) => (
              <li key={k}>
                <span>{nomExercice(textes, x.ex)}</span>
                <small>{cible(x.ex, x.series, x.reps)}</small>
              </li>
            ))}
          </ol>
          {programme ? (
            <Bouton variante={i === suivant ? 'principal' : 'secondaire'} chargement={charge === `jour-${i}`} onClick={() => demarrer(i)}>
              {t('entrainement.demarrer')}
            </Bouton>
          ) : null}
        </Carte>
      ))}

      {modeleId ? (
        <Bouton chargement={charge === 'utiliser'} onClick={utiliser}>{t('entrainement.utiliser')}</Bouton>
      ) : programme ? (
        <div className="pile">
          <div className="rangee-boutons">
            <Bouton variante="secondaire" onClick={() => setEdition(true)}>{t('common.modifier')}</Bouton>
            <Bouton variante="secondaire" chargement={charge === 'suivre'} onClick={() => suivre(!programme.actif)}>
              {programme.actif ? t('entrainement.ne_plus_suivre') : t('entrainement.suivre')}
            </Bouton>
          </div>
          {confirmer ? (
            <div className="confirmer">
              <span>{t('entrainement.confirmer_suppr_prog')}</span>
              <div className="rangee-boutons">
                <Bouton variante="secondaire" onClick={() => setConfirmer(false)}>{t('common.annuler')}</Bouton>
                <Bouton variante="danger" chargement={charge === 'supprimer'} onClick={supprimer}>{t('progres.confirmer_suppr')}</Bouton>
              </div>
            </div>
          ) : (
            <Bouton variante="lien" onClick={() => setConfirmer(true)}>{t('entrainement.supprimer_prog')}</Bouton>
          )}
        </div>
      ) : null}
    </Ecran>
  );
}

/** Création ou modification d'un programme (aussi utilisé par le coach : « sauver » et « apres » remplacent l'enregistrement de l'adhérent) */
export function Editeur({ initial, nomInitial, programme, onFini, sauver, apres, extra }: {
  initial: ContenuProgramme; nomInitial: string; programme?: TProgramme; onFini: () => Promise<void> | void;
  sauver?: (id: string | null, nom: string, contenu: ContenuProgramme) => Promise<string>;
  apres?: (id: string) => string;
  extra?: ReactNode;
}) {
  const { t } = useTranslation();
  const l = langueActuelle();
  const textes = useTextes(l);
  const navigate = useNavigate();
  const { donnees: programmes } = useProgrammes();
  const { donnees: favorisListe } = useFavoris();
  const favoris = useMemo(() => new Set(favorisListe || []), [favorisListe]);
  const [nom, setNom] = useState(nomInitial);
  const [c, setC] = useState<ContenuProgramme>(() => JSON.parse(JSON.stringify(initial)));
  const [choix, setChoix] = useState<number | null>(null);
  const [message, setMessage] = useState<Msg>(null);
  const [charge, setCharge] = useState(false);

  const majJour = (i: number, f: (j: ContenuProgramme['jours'][number]) => ContenuProgramme['jours'][number]) =>
    setC({ jours: c.jours.map((j, k) => (k === i ? f(j) : j)) });
  const majExo = (i: number, k: number, v: Partial<ExoProgramme>) =>
    majJour(i, j => ({ ...j, exos: j.exos.map((x, n) => (n === k ? { ...x, ...v } : x)) }));
  const deplacer = (i: number, k: number, d: number) =>
    majJour(i, j => {
      const exos = [...j.exos];
      const cible = k + d;
      if (cible < 0 || cible >= exos.length) return j;
      [exos[k], exos[cible]] = [exos[cible], exos[k]];
      return { ...j, exos };
    });

  function ajouterExo(id: string) {
    if (choix === null) return;
    const m = PAR_ID[id]?.mesure;
    const x: ExoProgramme = m === 'cardio' ? { ex: id, series: 1, reps: '15', repos: 0 } : m === 'duree' ? { ex: id, series: 3, reps: '30', repos: 45 } : { ex: id, series: 3, reps: '10-12', repos: 90 };
    majJour(choix, j => ({ ...j, exos: [...j.exos, x].slice(0, 20) }));
    setChoix(null);
  }

  async function enregistrer() {
    setMessage(null);
    if (!nom.trim()) return setMessage({ ton: 'erreur', texte: t('entrainement.erreur_nom') });
    if (c.jours.some(j => !j.exos.length)) return setMessage({ ton: 'erreur', texte: t('entrainement.erreur_jour_vide') });
    const propre: ContenuProgramme = {
      jours: c.jours.map((j, i) => ({
        nom: j.nom.trim().slice(0, 40) || t('entrainement.jour_n', { n: i + 1 }),
        exos: j.exos.map(x => ({ ex: x.ex, series: Math.min(20, Math.max(1, Math.round(Number(x.series) || 1))), reps: String(x.reps).trim().slice(0, 12) || '10', repos: Math.min(600, Math.max(0, Math.round(Number(x.repos) || 0))) }))
      }))
    };
    setCharge(true);
    try {
      if (sauver) {
        const id = await sauver(programme?.id ?? null, nom.trim().slice(0, 60), propre);
        await onFini();
        if (apres) navigate(apres(id), { replace: true });
        return;
      }
      const premier = !programme && !programmes?.some(p => p.actif);
      const id = await sauverProgramme(programme?.id ?? null, nom.trim().slice(0, 60), programme?.modele ?? null, propre, premier);
      await onFini();
      if (!programme) navigate(`/entrainement/programmes/${id}`, { replace: true });
    } catch (e) {
      setMessage({ ton: 'erreur', texte: estErreurReseau(e) ? t('common.erreur_reseau') : t('common.erreur') });
    } finally {
      setCharge(false);
    }
  }

  return (
    <Ecran retour titre={programme ? t('entrainement.modifier_prog') : t('entrainement.nouveau_prog')}>
      <Champ label={t('entrainement.nom_prog')} value={nom} maxLength={60} onChange={e => setNom(e.target.value)} placeholder={t('entrainement.nom_prog_exemple')} />

      {c.jours.map((j, i) => (
        <Carte key={i} titre={
          <input className="titre-jour" value={j.nom} maxLength={40} aria-label={t('entrainement.nom_jour')}
            onChange={e => majJour(i, x => ({ ...x, nom: e.target.value }))} />
        } action={c.jours.length > 1 ? (
          <button type="button" className="lien-carte texte-alerte" onClick={() => setC({ jours: c.jours.filter((_, k) => k !== i) })}>{t('progres.supprimer')}</button>
        ) : undefined}>
          {j.exos.map((x, k) => {
            const m = PAR_ID[x.ex]?.mesure;
            return (
              <div key={k} className="edit-exo">
                <div className="edit-exo-tete">
                  <b>{nomExercice(textes, x.ex)}</b>
                  <div className="rangee">
                    <button type="button" className="mini-btn" onClick={() => deplacer(i, k, -1)} disabled={k === 0} aria-label={t('entrainement.monter')}>↑</button>
                    <button type="button" className="mini-btn" onClick={() => deplacer(i, k, 1)} disabled={k === j.exos.length - 1} aria-label={t('entrainement.descendre')}>↓</button>
                    <button type="button" className="mini-btn mini-btn-danger" onClick={() => majJour(i, jj => ({ ...jj, exos: jj.exos.filter((_, n) => n !== k) }))} aria-label={t('progres.supprimer')}>✕</button>
                  </div>
                </div>
                <div className="edit-exo-champs">
                  {m !== 'cardio' ? (
                    <label><span>{t('entrainement.series')}</span><input inputMode="numeric" value={x.series} onChange={e => majExo(i, k, { series: Number(e.target.value.replace(/\D/g, '')) || 0 })} /></label>
                  ) : null}
                  <label>
                    <span>{m === 'cardio' ? t('entrainement.minutes') : m === 'duree' ? t('entrainement.secondes') : t('entrainement.repetitions')}</span>
                    <input value={x.reps} maxLength={12} onChange={e => majExo(i, k, { reps: e.target.value })} />
                  </label>
                  {m !== 'cardio' ? (
                    <label><span>{t('entrainement.repos_s')}</span><input inputMode="numeric" value={x.repos} onChange={e => majExo(i, k, { repos: Number(e.target.value.replace(/\D/g, '')) || 0 })} /></label>
                  ) : null}
                </div>
              </div>
            );
          })}
          {j.exos.length < 20 ? (
            <Bouton variante="secondaire" className="btn-petit" onClick={() => setChoix(i)}>+ {t('entrainement.ajouter_exercice')}</Bouton>
          ) : null}
        </Carte>
      ))}

      {c.jours.length < 7 ? (
        <Bouton variante="secondaire" onClick={() => setC({ jours: [...c.jours, { nom: t('entrainement.jour_n', { n: c.jours.length + 1 }), exos: [] }] })}>
          + {t('entrainement.ajouter_jour')}
        </Bouton>
      ) : null}
      {extra}
      {message ? <Message ton={message.ton}>{message.texte}</Message> : null}
      <div className="rangee-boutons">
        <Bouton variante="secondaire" onClick={() => (programme && !sauver ? onFini() : navigate(-1))}>{t('common.annuler')}</Bouton>
        <Bouton chargement={charge} onClick={enregistrer}>{t('common.enregistrer')}</Bouton>
      </div>

      {choix !== null ? <ChoixExercice favoris={favoris} onChoisir={ajouterExo} onFermer={() => setChoix(null)} /> : null}
    </Ecran>
  );
}
