import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../../lib/session';
import { estErreurReseau } from '../../lib/donnees';
import { useAdherentsSuivis, useNotifications } from '../../coach/donnees';
import { correspondNom, joursDepuis, trierAdherents } from '../../coach/messages';
import { Avatar } from '../../components/Avatar';
import { BoutonMessages, Compteur } from '../../components/Messagerie';
import { BoutonReglages } from '../../components/BoutonReglages';
import { Carte, Ecran, Message } from '../../components/ui';

/** Accueil du coach : ses adhérents (lien automatique par discipline) */
export default function CoachAccueil() {
  const { t } = useTranslation();
  const { moi } = useSession();
  const { donnees, erreur, charger } = useAdherentsSuivis();
  const n = useNotifications();
  const [recherche, setRecherche] = useState('');
  useEffect(() => {
    charger();
  }, [n.messages, charger]);

  const liste = useMemo(() => trierAdherents((donnees || []).filter(a => correspondNom(a, recherche))), [donnees, recherche]);
  const c = moi?.coach;
  const seancesSemaine = (donnees || []).reduce((s, a) => s + (a.seances_semaine || 0), 0);
  const actifs = (donnees || []).filter(a => a.seances_semaine).length;

  const derniere = (iso: string | null) => {
    if (!iso) return t('coach.jamais');
    const j = joursDepuis(iso);
    return j === 0 ? t('coach.aujourdhui') : j === 1 ? t('coach.hier') : t('coach.il_y_a', { count: j });
  };

  return (
    <Ecran actions={<><BoutonMessages /><BoutonReglages vers="/coach/reglages" /></>}>
      <div className="bonjour">
        <Avatar chemin={moi?.profil?.photo_path} prenom={c?.prenom} nom={c?.nom} taille={56} />
        <div className="bonjour-texte">
          <h1 className="titre-l">{t('accueil.bonjour', { prenom: c?.prenom || '' })}</h1>
          <p className="texte-doux petit">{t('coach.role')}{c?.sports?.length ? ` · ${c.sports.join(', ')}` : ''}</p>
        </div>
      </div>

      <div className="stats stats-3">
        <div><span>{t('coach.adherents')}</span><b>{donnees ? donnees.length : '…'}</b></div>
        <div><span>{t('coach.actifs_semaine')}</span><b>{donnees ? actifs : '…'}</b></div>
        <div><span>{t('coach.seances_semaine')}</span><b>{donnees ? seancesSemaine : '…'}</b></div>
      </div>

      {erreur && !donnees ? <Message ton="erreur">{estErreurReseau(erreur) ? t('common.erreur_reseau') : t('common.erreur')}</Message> : null}
      {!donnees && !erreur ? <p className="texte-doux">{t('common.chargement')}</p> : null}

      {donnees && !donnees.length ? (
        <Carte titre={t('coach.aucun_titre')} className="carte-discrete">
          <p className="texte-doux">{t('coach.aucun_texte')}</p>
        </Carte>
      ) : null}

      {donnees && donnees.length ? (
        <>
          {donnees.length > 6 ? (
            <input className="recherche" type="search" placeholder={t('coach.rechercher')} aria-label={t('coach.rechercher')}
              value={recherche} onChange={e => setRecherche(e.target.value)} />
          ) : null}
          <ul className="liste-contacts">
            {liste.map(a => (
              <li key={a.user_id}>
                <Link className="contact" to={`/coach/adherent/${a.user_id}`}>
                  <Avatar chemin={a.photo_path} prenom={a.prenom} nom={a.nom} taille={48} />
                  <span className="contact-texte">
                    <b>{a.prenom} {a.nom}</b>
                    <small>
                      {a.partage
                        ? `${t('coach.derniere_seance')} : ${derniere(a.derniere_seance)} · ${t('coach.cette_semaine', { count: a.seances_semaine || 0 })}`
                        : t('coach.partage_coupe_court')}
                    </small>
                    <small className="texte-doux">{(a.sports || []).join(' · ')}</small>
                  </span>
                  <span className="contact-fin">
                    <Compteur n={a.non_lus} />
                    <span className="lien-carte">›</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {!liste.length ? <p className="texte-doux">{t('admin.aucun_resultat')}</p> : null}
        </>
      ) : null}
      <p className="texte-doux petit">{t('coach.note_lien')}</p>
    </Ecran>
  );
}
