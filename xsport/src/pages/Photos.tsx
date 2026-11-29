import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { envoyerPhotoProgres, estErreurReseau, supprimerPhotoProgres, usePesees, usePhotos } from '../lib/donnees';
import { ANGLES, aujourdhuiIso, grouperPhotos, poidsAuJour, type Angle, type PhotoProgres } from '../lib/progres';
import { formatDate, formatNombre } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { useUrlPhoto } from '../components/Avatar';
import { OngletsProgres } from '../components/OngletsProgres';
import { BoutonReglages } from '../components/BoutonReglages';
import { Bouton, Carte, Champ, Choix, Ecran, Message, Segment } from '../components/ui';

/** Photo privée lue par lien signé, avec un fond neutre pendant le chargement */
function PhotoPrivee({ chemin, alt }: { chemin: string; alt: string }) {
  const url = useUrlPhoto(chemin);
  return <div className="photo-cadre">{url ? <img src={url} alt={alt} loading="lazy" /> : <span className="photo-attente" />}</div>;
}

export default function Photos() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { session } = useSession();
  const { donnees, erreur, charger } = usePhotos();
  const { donnees: pesees } = usePesees();
  const [angle, setAngle] = useState<Angle>('face');
  const [date, setDate] = useState(aujourdhuiIso());
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<{ ton: 'succes' | 'erreur'; texte: string } | null>(null);
  const [angleComp, setAngleComp] = useState<Angle>('face');
  const [idAvant, setIdAvant] = useState<number | null>(null);
  const [idApres, setIdApres] = useState<number | null>(null);
  const [ouverte, setOuverte] = useState<PhotoProgres | null>(null);
  const [confirmer, setConfirmer] = useState(false);
  const fichier = useRef<HTMLInputElement>(null);

  const photos = useMemo(() => donnees || [], [donnees]);
  const groupes = useMemo(() => grouperPhotos(photos), [photos]);
  const serieComp = useMemo(() => photos.filter(p => p.angle === angleComp).sort((a, b) => (a.date < b.date ? -1 : 1)), [photos, angleComp]);
  const avant = serieComp.find(p => p.id === idAvant) ?? serieComp[0];
  const apres = serieComp.find(p => p.id === idApres) ?? serieComp[serieComp.length - 1];
  const anglesComparables = ANGLES.filter(a => photos.filter(p => p.angle === a).length >= 2);

  // Choisit automatiquement un angle comparable
  useEffect(() => {
    if (anglesComparables.length && !anglesComparables.includes(angleComp)) setAngleComp(anglesComparables[0]);
  }, [anglesComparables, angleComp]);

  // Échap ferme la photo agrandie
  useEffect(() => {
    if (!ouverte) return;
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuverte(null); };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [ouverte]);

  async function envoyer(f: File | undefined) {
    if (!f || !session) return;
    setMessage(null);
    if (!date || date > aujourdhuiIso()) return setMessage({ ton: 'erreur', texte: t('progres.erreur_date') });
    setEnvoi(true);
    try {
      await envoyerPhotoProgres(session.user.id, date, angle, f);
      await charger();
      setIdAvant(null);
      setIdApres(null);
      setMessage({ ton: 'succes', texte: t('progres.photo_ok') });
    } catch (err) {
      setMessage({ ton: 'erreur', texte: estErreurReseau(err) ? t('common.erreur_reseau') : t('profil.photo_erreur') });
    } finally {
      setEnvoi(false);
      if (fichier.current) fichier.current.value = '';
    }
  }

  async function supprimer(p: PhotoProgres) {
    try {
      await supprimerPhotoProgres(p.id);
      setOuverte(null);
      setConfirmer(false);
      setIdAvant(null);
      setIdApres(null);
      await charger();
    } catch (err) {
      setMessage({ ton: 'erreur', texte: estErreurReseau(err) ? t('common.erreur_reseau') : t('common.erreur') });
      setOuverte(null);
    }
  }

  const legende = (p: PhotoProgres) => {
    const kg = poidsAuJour(pesees || [], p.date);
    return [formatDate(p.date, l), kg !== null ? `${formatNombre(kg, l)} ${t('profil.unite_kg')}` : ''].filter(Boolean).join(' · ');
  };
  const optionsDates = serieComp.map(p => ({ valeur: String(p.id), texte: formatDate(p.date, l) }));
  const anglesTexte = ANGLES.map(a => ({ valeur: a, texte: t(`progres.angle_${a}`) }));

  return (
    <Ecran titre={t('progres.titre')} actions={<BoutonReglages />}>
      <OngletsProgres />

      <Message ton="info">
        <span className="cadenas">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          {t('progres.photos_privees')}
        </span>
      </Message>

      <Carte titre={t('progres.ajouter_photo')}>
        <Segment<Angle> label={t('progres.angle')} valeur={angle} onChange={setAngle} options={anglesTexte} />
        <Champ label={t('progres.date')} type="date" value={date} max={aujourdhuiIso()} onChange={e => setDate(e.target.value)} />
        <input ref={fichier} type="file" accept="image/*" hidden onChange={e => envoyer(e.target.files?.[0])} />
        {message ? <Message ton={message.ton}>{message.texte}</Message> : null}
        <Bouton chargement={envoi} onClick={() => fichier.current?.click()}>
          {envoi ? t('profil.photo_envoi') : t('progres.choisir_photo')}
        </Bouton>
        <p className="texte-doux petit">{t('progres.conseil_photo')}</p>
      </Carte>

      {erreur && !donnees ? (
        <Message ton="erreur">{estErreurReseau(erreur) ? t('common.erreur_reseau') : t('common.erreur')}</Message>
      ) : null}

      {anglesComparables.length && avant && apres ? (
        <Carte titre={t('progres.avant_apres')}>
          <Segment<Angle> label={t('progres.angle')} valeur={angleComp} onChange={a => { setAngleComp(a); setIdAvant(null); setIdApres(null); }}
            options={anglesTexte.filter(a => anglesComparables.includes(a.valeur))} />
          <div className="grille-champs grille-2">
            <Choix label={t('progres.avant')} value={String(avant.id)} onChange={e => setIdAvant(Number(e.target.value))} options={optionsDates} />
            <Choix label={t('progres.apres')} value={String(apres.id)} onChange={e => setIdApres(Number(e.target.value))} options={optionsDates} />
          </div>
          <div className="avant-apres">
            {[avant, apres].map((p, i) => (
              <figure key={i}>
                <PhotoPrivee chemin={p.path} alt={`${t(`progres.angle_${p.angle}`)} · ${formatDate(p.date, l)}`} />
                <figcaption><b>{i === 0 ? t('progres.avant') : t('progres.apres')}</b><span>{legende(p)}</span></figcaption>
              </figure>
            ))}
          </div>
        </Carte>
      ) : null}

      {groupes.length ? (
        <Carte titre={t('progres.galerie')}>
          <div className="galerie">
            {groupes.map(g => (
              <section key={g.date} className="galerie-jour">
                <h3>{legende({ id: 0, date: g.date, angle: 'face', path: '' })}</h3>
                <div className="galerie-ligne">
                  {ANGLES.map(a => {
                    const p = g.angles[a];
                    return p ? (
                      <button key={a} type="button" className="vignette" onClick={() => { setOuverte(p); setConfirmer(false); }}
                        aria-label={`${t(`progres.angle_${a}`)} · ${formatDate(g.date, l)}`}>
                        <PhotoPrivee chemin={p.path} alt="" />
                        <span>{t(`progres.angle_${a}`)}</span>
                      </button>
                    ) : (
                      <div key={a} className="vignette vignette-vide"><span>{t(`progres.angle_${a}`)}</span></div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </Carte>
      ) : donnees ? (
        <Carte className="carte-discrete"><p className="texte-doux">{t('progres.vide_photos')}</p></Carte>
      ) : null}

      {ouverte ? (
        <div className="visionneuse" role="dialog" aria-modal="true" aria-label={legende(ouverte)} onClick={() => setOuverte(null)}>
          <div className="visionneuse-boite" onClick={e => e.stopPropagation()}>
            <PhotoPrivee chemin={ouverte.path} alt={legende(ouverte)} />
            <div className="visionneuse-pied">
              <div><b>{t(`progres.angle_${ouverte.angle}`)}</b><span className="texte-doux petit">{legende(ouverte)}</span></div>
              {confirmer ? (
                <div className="rangee">
                  <Bouton variante="secondaire" className="btn-petit" onClick={() => setConfirmer(false)}>{t('common.annuler')}</Bouton>
                  <Bouton variante="danger" className="btn-petit" onClick={() => supprimer(ouverte)}>{t('progres.confirmer_suppr')}</Bouton>
                </div>
              ) : (
                <div className="rangee">
                  <Bouton variante="danger" className="btn-petit" onClick={() => setConfirmer(true)}>{t('progres.supprimer')}</Bouton>
                  <Bouton className="btn-petit" onClick={() => setOuverte(null)} autoFocus>{t('progres.fermer')}</Bouton>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </Ecran>
  );
}
