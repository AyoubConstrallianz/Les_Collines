import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { urlLecteur, urlMiniature, urlPhotoSalle } from '../salle/salle';

/** Vidéo YouTube : miniature d'abord, le lecteur ne se charge qu'au toucher (moins de données, pas de cookies avant) */
export function VideoExercice({ id, titre }: { id: string; titre: string }) {
  const { t } = useTranslation();
  const [lecture, setLecture] = useState(false);
  return (
    <div className="video">
      {lecture ? (
        <iframe src={urlLecteur(id)} title={titre} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin" />
      ) : (
        <button type="button" className="video-miniature" onClick={() => setLecture(true)} aria-label={t('salle.voir_video', { nom: titre })}>
          <img src={urlMiniature(id)} alt="" loading="lazy" />
          <span className="video-lecture" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span>
        </button>
      )}
    </div>
  );
}

/** Photo de la salle (machine ou exercice) */
export function PhotoSalle({ chemin, alt, className = '' }: { chemin: string | null | undefined; alt: string; className?: string }) {
  const url = urlPhotoSalle(chemin);
  return url ? <img className={`photo-salle ${className}`} src={url} alt={alt} loading="lazy" /> : null;
}
