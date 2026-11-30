import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ajouterRepas, majEau, supprimerRepas, useEau, useJournal } from '../nutrition/donnees';
import { joursSemaine, nomAliment, ordreRepas, totaux } from '../nutrition/calculs';
import { ALIMENTS } from '../nutrition/aliments';
import { useNomRepas, useObjectifs, useQuantite } from '../nutrition/hooks';
import type { LigneRepas, Repas } from '../nutrition/types';
import { ResumeJour } from '../components/Nutrition';
import { aujourdhuiIso } from '../lib/progres';
import { lundi } from '../lib/entrainement';
import { estErreurReseau, useSeances } from '../lib/donnees';
import { useActivites } from '../motivation/donnees';
import { caloriesSeance } from '../motivation/activites';
import { useSession } from '../lib/session';
import { jourDe } from '../lib/entrainement';
import { num } from '../lib/progres';
import { formatDate, formatNombre, plusJours } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { SupprimerLigne } from '../components/OngletsProgres';
import { Carte, Ecran, Message } from '../components/ui';

const PAR_ID = new Map(ALIMENTS.map(a => [a.id, a]));

export default function Nutrition() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const [params, setParams] = useSearchParams();
  const auj = aujourdhuiIso();
  const date = params.get('d') && params.get('d')! <= auj ? params.get('d')! : auj;
  const debutSemaine = joursSemaine(lundi(new Date(`${date}T12:00:00`)))[0];
  const depuis = [plusJours(date, -1), debutSemaine].sort()[0];
  const { donnees: journal, erreur, charger } = useJournal(depuis);
  const { donnees: eau, charger: chargerEau } = useEau(debutSemaine < date ? debutSemaine : date);
  const { objectifs, ramadan } = useObjectifs();
  const nomRepas = useNomRepas(ramadan);
  const quantite = useQuantite();
  const [message, setMessage] = useState<string | null>(null);
  const { moi } = useSession();
  const { donnees: activites } = useActivites(date);
  const { donnees: seances } = useSeances();
  const poids = num(moi?.profil?.poids_actuel);
  const depense = Math.round((activites || []).filter(a => a.date === date).reduce((t, a) => t + a.kcal, 0)
    + (seances || []).filter(x => jourDe(x.debut) === date).reduce((t, x) => t + caloriesSeance(x.duree_s, poids), 0));
  const [envoi, setEnvoi] = useState<string | null>(null);

  const duJour = useMemo(() => (journal || []).filter(x => x.date === date), [journal, date]);
  const hier = useMemo(() => (journal || []).filter(x => x.date === plusJours(date, -1)), [journal, date]);
  const tot = totaux(duJour);
  const verres = eau?.[date] ?? 0;
  const erreurTexte = (e: unknown) => setMessage(estErreurReseau(e) ? t('common.erreur_reseau') : t('common.erreur'));

  const aller = (d: string) => setParams(d === auj ? {} : { d }, { replace: true });

  async function eauPlus(delta: number) {
    const n = Math.max(0, Math.min(40, verres + delta));
    setEnvoi('eau');
    try {
      await majEau(date, n);
      await chargerEau();
    } catch (e) {
      erreurTexte(e);
    } finally {
      setEnvoi(null);
    }
  }

  async function copierHier(r: Repas) {
    const lignes = hier.filter(x => x.repas === r);
    if (!lignes.length) return;
    setEnvoi(`copie-${r}`);
    try {
      await ajouterRepas(lignes.map(x => ({
        date, repas: r, aliment: x.aliment, perso_id: x.perso_id, nom: x.nom, quantite_g: x.quantite_g, portion: x.portion, nb: x.nb,
        kcal: x.kcal, proteines: x.proteines, glucides: x.glucides, lipides: x.lipides, fibres: x.fibres
      })));
      await charger();
    } catch (e) {
      erreurTexte(e);
    } finally {
      setEnvoi(null);
    }
  }

  async function supprimer(x: LigneRepas) {
    try {
      await supprimerRepas(x.id);
      await charger();
    } catch (e) {
      erreurTexte(e);
    }
  }

  // Semaine : calories par jour
  const semaine = joursSemaine(lundi(new Date(`${date}T12:00:00`)));
  const parJour = semaine.map(j => ({ j, kcal: totaux((journal || []).filter(x => x.date === j)).kcal }));
  const remplis = parJour.filter(x => x.kcal > 0);
  const moyenne = remplis.length ? Math.round(remplis.reduce((s, x) => s + x.kcal, 0) / remplis.length) : 0;
  const max = Math.max(objectifs?.kcal ?? 0, ...parJour.map(x => x.kcal), 1);

  return (
    <Ecran titre={t('nutrition.titre')} actions={
      <Link className="icone-btn" to="/nutrition/objectifs" aria-label={t('nutrition.objectifs')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r=".8" /></svg>
      </Link>
    }>
      <div className="choix-date">
        <button type="button" className="icone-btn" onClick={() => aller(plusJours(date, -1))} aria-label={t('nutrition.jour_precedent')}>
          <svg viewBox="0 0 24 24" className="fleche-retour" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <b>{date === auj ? t('nutrition.aujourdhui') : date === plusJours(auj, -1) ? t('nutrition.hier') : formatDate(date, l, { weekday: 'long', day: 'numeric', month: 'long' })}</b>
        <button type="button" className="icone-btn" onClick={() => aller(plusJours(date, 1))} disabled={date >= auj} aria-label={t('nutrition.jour_suivant')}>
          <svg viewBox="0 0 24 24" className="fleche-avant" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>

      {message ? <Message ton="erreur">{message}</Message> : null}
      {erreur && !journal ? <Message ton="erreur">{estErreurReseau(erreur) ? t('common.erreur_reseau') : t('common.erreur')}</Message> : null}

      {objectifs ? (
        <Carte>
          <ResumeJour t={tot} o={objectifs} />
          <Link className="depense" to="/entrainement/cardio">
            <span>🔥 {depense ? t('motivation.depense_jour', { n: formatNombre(depense, l, 0) }) : t('motivation.depense_aucune')}</span>
            <span className="lien-carte">+ {t('motivation.activite')}</span>
          </Link>
        </Carte>
      ) : (
        <Carte className="carte-accent">
          <p className="texte-doux">{t('nutrition.profil_incomplet')}</p>
          <Link className="btn btn-principal" to="/profil?modifier=1"><span>{t('accueil.completer_bouton')}</span></Link>
        </Carte>
      )}

      <Carte titre={t('nutrition.eau')} action={<span className="texte-doux petit">{t('nutrition.verres', { count: verres })}{objectifs ? ` / ${objectifs.eau_verres}` : ''}</span>}>
        <div className="eau">
          <div className="verres" aria-hidden="true">
            {Array.from({ length: Math.max(objectifs?.eau_verres ?? 8, verres) }, (_, i) => <i key={i} className={i < verres ? 'plein' : ''} />)}
          </div>
          <div className="rangee">
            <button type="button" className="mini-btn" disabled={!verres || envoi === 'eau'} onClick={() => eauPlus(-1)} aria-label={t('nutrition.moins_verre')}>−</button>
            <button type="button" className="mini-btn mini-btn-plein" disabled={envoi === 'eau'} onClick={() => eauPlus(1)}>+ {t('nutrition.un_verre')}</button>
          </div>
        </div>
      </Carte>

      {ordreRepas(ramadan).map(r => {
        const lignes = duJour.filter(x => x.repas === r);
        const sous = totaux(lignes);
        const hierRepas = hier.filter(x => x.repas === r);
        return (
          <Carte key={r} titre={nomRepas(r)} action={lignes.length ? <span className="texte-doux petit chiffre-tab">{formatNombre(sous.kcal, l, 0)} {t('nutrition.kcal')}</span> : undefined}>
            {lignes.length ? (
              <ul className="liste-mesures">
                {lignes.map(x => (
                  <li key={x.id}>
                    <div className="ligne-mesure ligne-mesure-detail">
                      <span className="ligne-date"><b>{x.aliment && PAR_ID.has(x.aliment) ? nomAliment(PAR_ID.get(x.aliment)!, l) : x.nom}</b></span>
                      <span className="texte-doux petit">{quantite(x)} · {formatNombre(x.kcal, l, 0)} {t('nutrition.kcal')} · {t('nutrition.p_court')} {formatNombre(x.proteines, l, 0)} {t('nutrition.g')}</span>
                    </div>
                    <SupprimerLigne libelle={t('progres.supprimer')} onConfirmer={() => supprimer(x)} />
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="rangee">
              <Link className="btn btn-secondaire btn-petit" to={`/nutrition/ajouter?repas=${r}&d=${date}`}><span>+ {t('nutrition.ajouter')}</span></Link>
              {!lignes.length && hierRepas.length ? (
                <button type="button" className="lien-carte" disabled={envoi === `copie-${r}`} onClick={() => copierHier(r)}>
                  {t('nutrition.copier_hier', { count: hierRepas.length })}
                </button>
              ) : null}
            </div>
          </Carte>
        );
      })}

      <Carte titre={t('nutrition.semaine')} action={moyenne ? <span className="texte-doux petit">{t('nutrition.moyenne', { n: formatNombre(moyenne, l, 0) })}</span> : undefined}>
        <div className="barres-semaine" role="img" aria-label={t('nutrition.semaine')}>
          {objectifs ? <span className="barres-objectif" style={{ bottom: `${22 + (objectifs.kcal / max) * 112}px` }} /> : null}
          {parJour.map(x => (
            <button key={x.j} type="button" className={`barre-jour ${x.j === date ? 'actif' : ''}`} onClick={() => x.j <= auj && aller(x.j)} disabled={x.j > auj}>
              <span className="barre-jour-col"><i style={{ height: `${(x.kcal / max) * 100}%` }} className={objectifs && x.kcal > objectifs.kcal * 1.1 ? 'depasse' : ''} /></span>
              <small>{formatDate(x.j, l, { weekday: 'narrow' })}</small>
            </button>
          ))}
        </div>
      </Carte>

      <p className="texte-doux petit">{t('nutrition.source')}</p>
    </Ecran>
  );
}
