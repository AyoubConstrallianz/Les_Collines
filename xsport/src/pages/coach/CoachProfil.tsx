import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';
import { useSession } from '../../lib/session';
import { compresserImage } from '../../lib/utils';
import type { Moi } from '../../lib/types';
import { Avatar } from '../../components/Avatar';
import { BoutonReglages } from '../../components/BoutonReglages';
import { Bouton, Carte, Ecran, Message } from '../../components/ui';

/** Profil du coach : photo (visible par ses adhérents), disciplines, réglages */
export default function CoachProfil() {
  const { t } = useTranslation();
  const { moi, session, definirMoi } = useSession();
  const fichier = useRef<HTMLInputElement>(null);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const c = moi?.coach;
  const photo = moi?.profil?.photo_path;

  async function changerPhoto(f: File | undefined) {
    if (!f || !session) return;
    setMessage(null);
    setEnvoi(true);
    try {
      const image = await compresserImage(f, 512);
      const chemin = `${session.user.id}/avatar-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from('xsport').upload(chemin, image, { contentType: 'image/jpeg', upsert: false });
      if (error) throw error;
      const { data, error: e2 } = await supabase.rpc('xs_maj_photo', { p_path: chemin });
      if (e2) throw e2;
      definirMoi(data as Moi);
      if (photo && photo !== chemin) await supabase.storage.from('xsport').remove([photo]);
    } catch {
      setMessage(t('profil.photo_erreur'));
    } finally {
      setEnvoi(false);
      if (fichier.current) fichier.current.value = '';
    }
  }

  return (
    <Ecran titre={t('profil.titre')} actions={<BoutonReglages vers="/coach/reglages" />}>
      <div className="identite">
        <Avatar chemin={photo} prenom={c?.prenom} nom={c?.nom} taille={88} />
        <div className="identite-texte">
          <div className="titre-l">{c?.prenom} {c?.nom}</div>
          <div className="texte-doux petit">{t('coach.role')}</div>
          <input ref={fichier} type="file" accept="image/*" hidden onChange={e => changerPhoto(e.target.files?.[0])} />
          <Bouton variante="secondaire" className="btn-petit" chargement={envoi} onClick={() => fichier.current?.click()}>
            {envoi ? t('profil.photo_envoi') : photo ? t('profil.photo_changer') : t('profil.photo_ajouter')}
          </Bouton>
        </div>
      </div>
      {message ? <Message ton="erreur">{message}</Message> : null}

      <Carte titre={t('coach.mes_disciplines')}>
        {c?.sports?.length ? <p>{c.sports.join(' · ')}</p> : <p className="texte-doux">{t('coach.aucune_discipline')}</p>}
        <p className="texte-doux petit">{t('coach.disciplines_aide')}</p>
      </Carte>

      <Carte titre={t('coach.ce_que_je_vois')}>
        <p className="texte-doux">{t('coach.ce_que_je_vois_texte')}</p>
        <Link className="lien-carte" to="/confidentialite">{t('reglages.confidentialite_lien')}</Link>
      </Carte>

      <Carte titre={t('profil.email')}>
        <p dir="ltr">{moi?.compte?.email || session?.user.email}</p>
      </Carte>
    </Ecran>
  );
}
