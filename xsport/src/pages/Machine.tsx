import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { estErreurReseau } from '../lib/donnees';
import { formatDate } from '../lib/utils';
import type { Historique } from '../lib/entrainement';
import { exoAjoute, historiques, lancerSeance } from '../lib/lancer';
import { modifier, useSeanceEnCours } from '../lib/seance';
import { nomExercice, PAR_ID, useTextes } from '../exercices/catalogue';
import { langueActuelle } from '../i18n';
import { scannerMachine, useMedias, type Machine as TMachine } from '../salle/donnees';
import { exoParDefaut } from '../salle/salle';
import { PhotoSalle, VideoExercice } from '../components/Medias';
import { Silhouette, useFormatSerie } from '../components/Exercices';
import { Bouton, Carte, Ecran, Message } from '../components/ui';

/** Fiche d'une machine, ouverte en scannant son QR code (/m/<code>) */
export default function Machine() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const { session } = useSession();
  const uid = session?.user.id;
  const enCours = useSeanceEnCours(uid);
  const textes = useTextes(l);
  const medias = useMedias();
  const formatSerie = useFormatSerie();
  const [m, setM] = useState<TMachine | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [histo, setHisto] = useState<Record<string, Historique>>({});
  const [charge, setCharge] = useState<string | null>(null);
  const [ajoutes, setAjoutes] = useState<string[]>([]);

  useEffect(() => {
    let actif = true;
    scannerMachine(code)
      .then(async x => {
        if (!actif) return;
        setM(x);
        const h = await historiques(x.exercices);
        if (actif) setHisto(h);
      })
      .catch(e => actif && setErreur(estErreurReseau(e) ? t('common.erreur_reseau') : t('salle.machine_introuvable')));
    return () => {
      actif = false;
    };
  }, [code, t]);

  if (erreur) return <Ecran retour titre={t('salle.machine')}><Message ton="erreur">{erreur}</Message><Link className="lien-centre" to="/entrainement">{t('salle.aller_entrainement')}</Link></Ecran>;
  if (!m) return <Ecran retour titre={t('salle.machine')}><p className="texte-doux">{t('common.chargement')}</p></Ecran>;
  const exos = m.exercices.filter(id => PAR_ID[id]);
  const dejaDansSeance = new Set([...(enCours?.exos.map(x => x.ex) ?? []), ...ajoutes]);

  async function ajouter(id: string) {
    setCharge(id);
    const exo = await exoAjoute(id);
    modifier(s => ({ ...s, exos: [...s.exos, exo] }));
    setAjoutes(a => [...a, id]);
    setCharge(null);
  }

  async function demarrer() {
    if (!uid) return;
    setCharge('demarrer');
    await lancerSeance(uid, m!.nom, exos.map(exoParDefaut), null, null);
    navigate('/entrainement/seance');
  }

  return (
    <Ecran retour titre={m.nom}>
      <PhotoSalle chemin={m.photo_path} alt={m.nom} className="photo-machine" />
      {m.zone ? <p className="texte-doux petit">📍 {m.zone}</p> : null}
      {m.description ? (
        <Carte titre={t('salle.reglages_machine')}>
          <p className="texte-pre" dir="auto">{m.description}</p>
        </Carte>
      ) : null}

      {exos.length ? (
        <Carte titre={t('salle.exercices_machine')}>
          <ul className="liste-machine">
            {exos.map(id => {
              const media = medias[id];
              const h = histo[id];
              return (
                <li key={id}>
                  <Link to={`/entrainement/exercices/${id}`} className="machine-exo">
                    <span className="machine-vignette">
                      {media?.photo_path ? <PhotoSalle chemin={media.photo_path} alt="" /> : <Silhouette principaux={PAR_ID[id].principaux} secondaires={PAR_ID[id].secondaires} compacte />}
                    </span>
                    <span className="contact-texte">
                      <b>{nomExercice(textes, id)}</b>
                      <small>{h?.date ? `${t('entrainement.derniere_fois')} (${formatDate(h.date, l, { day: 'numeric', month: 'short' })}) : ${h.derniere.map(s => formatSerie(id, s)).join(' · ')}` : t('entrainement.jamais_fait')}</small>
                    </span>
                  </Link>
                  {media?.youtube ? <VideoExercice id={media.youtube} titre={nomExercice(textes, id)} /> : null}
                  {enCours ? (
                    dejaDansSeance.has(id)
                      ? <p className="texte-doux petit">✓ {t('salle.dans_seance')}</p>
                      : <Bouton variante="secondaire" className="btn-petit" chargement={charge === id} onClick={() => ajouter(id)}>+ {t('salle.ajouter_seance')}</Bouton>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Carte>
      ) : null}

      {enCours ? (
        <Link className="btn btn-principal" to="/entrainement/seance"><span>{t('salle.retour_seance')}</span></Link>
      ) : exos.length ? (
        <Bouton chargement={charge === 'demarrer'} onClick={demarrer}>{t('salle.demarrer_ici')}</Bouton>
      ) : null}
    </Ecran>
  );
}
