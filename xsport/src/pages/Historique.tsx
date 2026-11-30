import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { chargerSeriesSeance, estErreurReseau, supprimerSeance, useSeances } from '../lib/donnees';
import { type LigneSerie, type Seance } from '../lib/entrainement';
import { nomExercice, useTextes } from '../exercices/catalogue';
import { formatDate, formatNombre } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { useDuree, useFormatSerie } from '../components/Exercices';
import { SupprimerLigne } from '../components/OngletsProgres';
import { Carte, Ecran, Message } from '../components/ui';
import { CommentairesSeance } from '../components/Messagerie';

/** Toutes les séances terminées, avec le détail des séries */
export default function Historique() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { donnees, charger } = useSeances();
  const [params, setParams] = useSearchParams();
  const ouverte = params.get('s');
  const duree = useDuree();
  const [erreur, setErreur] = useState<string | null>(null);

  async function supprimer(id: string) {
    setErreur(null);
    try {
      await supprimerSeance(id);
      await charger();
    } catch (e) {
      setErreur(estErreurReseau(e) ? t('common.erreur_reseau') : t('common.erreur'));
    }
  }

  // Regroupement par mois
  const mois = new Map<string, Seance[]>();
  for (const s of donnees || []) {
    const cle = s.debut.slice(0, 7);
    mois.set(cle, [...(mois.get(cle) || []), s]);
  }

  return (
    <Ecran retour titre={t('entrainement.historique')}>
      {erreur ? <Message ton="erreur">{erreur}</Message> : null}
      {!donnees ? <p className="texte-doux">{t('common.chargement')}</p> : null}
      {donnees && !donnees.length ? <Carte className="carte-discrete"><p className="texte-doux">{t('entrainement.aucune_seance')}</p></Carte> : null}
      {[...mois.entries()].map(([cle, liste]) => (
        <Carte key={cle} titre={formatDate(`${cle}-01`, l, { month: 'long', year: 'numeric' })}>
          <ul className="liste-mesures">
            {liste.map(s => (
              <li key={s.id} className="seance-ligne">
                <div className="seance-ligne-tete">
                  <button type="button" className="ligne-mesure ligne-mesure-detail" aria-expanded={ouverte === s.id}
                    onClick={() => setParams(ouverte === s.id ? {} : { s: s.id }, { replace: true })}>
                    <span className="ligne-date"><b>{s.nom}</b></span>
                    <span className="texte-doux petit">
                      {formatDate(s.debut, l, { weekday: 'long', day: 'numeric', month: 'short' })} · {duree(s.duree_s)} · {t('entrainement.nb_series', { count: s.nb_series })}
                      {s.volume ? ` · ${formatNombre(s.volume, l, 0)} kg` : ''}
                    </span>
                  </button>
                  <SupprimerLigne libelle={t('progres.supprimer')} onConfirmer={() => supprimer(s.id)} />
                </div>
                {ouverte === s.id ? <DetailSeance seance={s} /> : null}
              </li>
            ))}
          </ul>
        </Carte>
      ))}
    </Ecran>
  );
}

/** Détail d'une séance (séries, ressenti, note) et commentaires du coach ; aussi affiché au coach */
export function DetailSeance({ seance, nouveau }: { seance: Seance; nouveau?: number }) {
  const { t } = useTranslation();
  const l = langueActuelle();
  const textes = useTextes(l);
  const formatSerie = useFormatSerie();
  const [lignes, setLignes] = useState<LigneSerie[] | null>(null);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    let actif = true;
    chargerSeriesSeance(seance.id).then(x => actif && setLignes(x)).catch(() => actif && setErreur(true));
    return () => {
      actif = false;
    };
  }, [seance.id]);

  if (erreur) return <p className="texte-alerte petit">{t('common.erreur')}</p>;
  if (!lignes) return <p className="texte-doux petit">{t('common.chargement')}</p>;
  const exos: { ex: string; series: LigneSerie[] }[] = [];
  for (const x of lignes) {
    const dernier = exos[exos.length - 1];
    if (dernier && dernier.ex === x.exercice) dernier.series.push(x);
    else exos.push({ ex: x.exercice, series: [x] });
  }
  return (
    <div className="seance-detail">
      {exos.map((e, i) => (
        <div key={i}>
          <b>{nomExercice(textes, e.ex)}</b>
          <span className="texte-doux petit">
            {e.series.map((s, k) => <span key={k} className={s.record ? 'accent' : ''}>{k ? ' · ' : ''}{s.record ? '★ ' : ''}{formatSerie(e.ex, s)}</span>)}
          </span>
        </div>
      ))}
      {seance.ressenti ? <p className="texte-doux petit">{t('entrainement.ressenti')} : {seance.ressenti}/5 — {t(`entrainement.ressenti_${seance.ressenti}`)}</p> : null}
      {seance.note ? <p className="petit">« {seance.note} »</p> : null}
      <CommentairesSeance seanceId={seance.id} nouveau={nouveau} />
    </div>
  );
}
