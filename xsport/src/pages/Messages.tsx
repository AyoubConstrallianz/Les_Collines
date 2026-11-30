import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { langueActuelle } from '../i18n';
import { annoncesVues, useAnnonces, useConversations, useNotifications } from '../coach/donnees';
import { joursDepuis } from '../coach/messages';
import { formatDate } from '../lib/utils';
import { Avatar } from '../components/Avatar';
import { Compteur, Discussion, heure, useBaseMessages } from '../components/Messagerie';
import { Carte, Ecran, Message } from '../components/ui';
import { estErreurReseau } from '../lib/donnees';

/** Liste : annonces de la salle + discussions (coach ou adhérents) */
export default function Messages() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const base = useBaseMessages();
  const { moi } = useSession();
  const coach = moi?.compte?.role === 'coach';
  const { donnees, erreur, charger } = useConversations();
  const n = useNotifications();
  useEffect(() => {
    charger();
  }, [n.messages, charger]);

  const quand = (iso: string) => (joursDepuis(iso) === 0 ? heure(iso, l) : formatDate(iso, l, { day: 'numeric', month: 'short' }));

  return (
    <Ecran titre={t('messages.titre')} retour={!coach}>
      <Link className="carte-lien" to={`${base}/annonces`}>
        <span className="carte-lien-texte"><b>📣 {t('messages.annonces')}</b><small>{t('messages.annonces_texte')}</small></span>
        {n.annonces ? <Compteur n={n.annonces} /> : <span className="lien-carte">›</span>}
      </Link>

      {erreur && !donnees ? <Message ton="erreur">{estErreurReseau(erreur) ? t('common.erreur_reseau') : t('common.erreur')}</Message> : null}
      {!donnees && !erreur ? <p className="texte-doux">{t('common.chargement')}</p> : null}
      {donnees && !donnees.length ? (
        <Carte className="carte-discrete"><p className="texte-doux">{coach ? t('messages.aucun_adherent') : t('messages.aucun_coach')}</p></Carte>
      ) : null}
      {donnees && donnees.length ? (
        <ul className="liste-contacts">
          {donnees.map(c => (
            <li key={c.avec}>
              <Link className="contact" to={`${base}/${c.avec}`}>
                <Avatar chemin={c.photo_path} prenom={c.prenom} nom={c.nom} taille={48} />
                <span className="contact-texte">
                  <b>{c.prenom} {c.nom}</b>
                  <small className={c.non_lus ? 'non-lu' : ''}>
                    {c.dernier_texte ? `${c.dernier_de_moi ? t('messages.vous') + ' : ' : ''}${c.dernier_texte}` : t('messages.aucun_message')}
                  </small>
                </span>
                <span className="contact-fin">
                  {c.dernier_le ? <small className="texte-doux">{quand(c.dernier_le)}</small> : null}
                  <Compteur n={c.non_lus} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {!coach ? <p className="texte-doux petit">{t('messages.note_adherent')}</p> : null}
    </Ecran>
  );
}

/** Une discussion */
export function PageDiscussion() {
  const { t } = useTranslation();
  const { avec = '' } = useParams();
  const { moi } = useSession();
  const coach = moi?.compte?.role === 'coach';
  const { donnees } = useConversations();
  const c = donnees?.find(x => x.avec === avec);
  const titre = c ? (
    <span className="titre-contact">
      <Avatar chemin={c.photo_path} prenom={c.prenom} nom={c.nom} taille={34} />
      <span>{c.prenom} {c.nom}</span>
    </span>
  ) : t('messages.titre');
  return (
    <Ecran retour titre={titre} actions={coach && c ? <Link className="lien-carte" to={`/coach/adherent/${avec}`}>{t('coach.fiche')}</Link> : undefined}>
      <Discussion avec={avec} actif={c ? c.actif : true}
        lienSeance={m => (coach ? `/coach/adherent/${m.adherent}?onglet=seances&s=${m.seance_id}` : `/entrainement/historique?s=${m.seance_id}`)} />
    </Ecran>
  );
}

/** Annonces de la salle */
export function PageAnnonces() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { donnees, erreur } = useAnnonces();
  useEffect(() => {
    annoncesVues().catch(() => undefined);
  }, []);
  return (
    <Ecran retour titre={t('messages.annonces')}>
      {erreur && !donnees ? <Message ton="erreur">{t('common.erreur')}</Message> : null}
      {!donnees && !erreur ? <p className="texte-doux">{t('common.chargement')}</p> : null}
      {donnees && !donnees.length ? <Carte className="carte-discrete"><p className="texte-doux">{t('messages.aucune_annonce')}</p></Carte> : null}
      {donnees?.map(a => (
        <Carte key={a.id} titre={a.titre} action={<small className="texte-doux">{formatDate(a.created_at, l, { day: 'numeric', month: 'long' })}</small>}>
          <p className="texte-pre" dir="auto">{a.texte}</p>
        </Carte>
      ))}
    </Ecran>
  );
}
