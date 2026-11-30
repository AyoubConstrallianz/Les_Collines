import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PAR_ID, useTextes } from '../exercices/catalogue';
import { basculerFavori, chargerHistorique, estErreurReseau, useFavoris } from '../lib/donnees';
import { historiqueParExercice, type Historique } from '../lib/entrainement';
import { formatDate } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { Silhouette, useFormatRecord, useFormatSerie } from '../components/Exercices';
import { Carte, Ecran, Message, Pastille } from '../components/ui';
import { useMedias } from '../salle/donnees';
import { PhotoSalle, VideoExercice } from '../components/Medias';

/** Fiche d'un exercice : muscles, exécution, points clés et historique personnel */
export default function Exercice() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { id = '' } = useParams();
  const e = PAR_ID[id];
  const textes = useTextes(l);
  const { donnees: favoris, charger } = useFavoris();
  const [histo, setHisto] = useState<Historique | null | undefined>(undefined);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const formatSerie = useFormatSerie();
  const formatRecord = useFormatRecord();
  const media = useMedias()[id];

  useEffect(() => {
    if (!e) return;
    let actif = true;
    chargerHistorique([e.id])
      .then(lignes => actif && setHisto(historiqueParExercice(lignes, () => e.mesure)[e.id] ?? null))
      .catch(() => actif && setHisto(null));
    return () => {
      actif = false;
    };
  }, [e]);

  if (!e) return <Navigate to="/entrainement/exercices" replace />;
  const texte = textes?.[e.id];
  const favori = !!favoris?.includes(e.id);

  async function basculer() {
    setErreur(null);
    setEnvoi(true);
    try {
      await basculerFavori(e.id);
      await charger();
    } catch (err) {
      setErreur(estErreurReseau(err) ? t('common.erreur_reseau') : t('common.erreur'));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <Ecran retour titre={texte?.[0] ?? ''} actions={
      <button type="button" className={`icone-btn ${favori ? 'icone-btn-actif' : ''}`} onClick={basculer} disabled={envoi}
        aria-pressed={favori} aria-label={favori ? t('entrainement.retirer_favori') : t('entrainement.ajouter_favori')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" /></svg>
      </button>
    }>
      <div className="rangee">
        <Pastille ton="neutre">{t(`exo.g_${e.groupe}`)}</Pastille>
        <Pastille ton="neutre">{t(`exo.mat_${e.materiel}`)}</Pastille>
        <Pastille ton={e.niveau === 'debutant' ? 'ok' : e.niveau === 'intermediaire' ? 'attention' : 'alerte'}>{t(`profil.niv_${e.niveau}`)}</Pastille>
      </div>
      {erreur ? <Message ton="erreur">{erreur}</Message> : null}
      {media?.photo_path ? <PhotoSalle chemin={media.photo_path} alt={texte?.[0] ?? ''} className="photo-exercice" /> : null}
      {media?.youtube ? <VideoExercice id={media.youtube} titre={texte?.[0] ?? ''} /> : null}

      <Carte titre={t('entrainement.muscles')}>
        <Silhouette principaux={e.principaux} secondaires={e.secondaires} />
        <dl className="valeurs">
          <div><dt>{t('exo.principaux')}</dt><dd>{e.principaux.map(m => t(`exo.m_${m}`)).join(', ')}</dd></div>
          {e.secondaires.length ? <div><dt>{t('exo.secondaires')}</dt><dd>{e.secondaires.map(m => t(`exo.m_${m}`)).join(', ')}</dd></div> : null}
        </dl>
      </Carte>

      {texte ? (
        <>
          <Carte titre={t('entrainement.execution')}>
            <ol className="etapes">{texte[1].map((s, i) => <li key={i}>{s}</li>)}</ol>
          </Carte>
          <Carte titre={t('entrainement.points_cles')}>
            <ul className="points">{texte[2].map((s, i) => <li key={i}>{s}</li>)}</ul>
          </Carte>
        </>
      ) : null}

      <Carte titre={t('entrainement.mon_historique')}>
        {histo === undefined ? (
          <p className="texte-doux">{t('common.chargement')}</p>
        ) : histo ? (
          <dl className="valeurs">
            {histo.meilleur > 0 ? <div><dt>{t('entrainement.meilleur')}</dt><dd className="accent">{formatRecord(e.id, histo.meilleur)}</dd></div> : null}
            {histo.date ? <div><dt>{t('entrainement.derniere_fois')}</dt><dd>{formatDate(histo.date, l)}</dd></div> : null}
            <div className="valeur-large"><dt>{t('entrainement.series_faites')}</dt><dd>{histo.derniere.map(s => formatSerie(e.id, s)).join(' · ')}</dd></div>
          </dl>
        ) : (
          <p className="texte-doux">{t('entrainement.jamais_fait')}</p>
        )}
      </Carte>

      <p className="texte-doux petit">{t('entrainement.avertissement')}</p>
    </Ecran>
  );
}
