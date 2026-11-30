import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { formatDate } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { commentairesSeance, envoyerMessage, lireMessages, marquerLus, partagerAvecCoach, useMesCoachs, useNotifications } from '../coach/donnees';
import { dansDiscussion, fusionner, grouperParJour, joursDepuis, LONGUEUR_MAX, textePropre, type MessageXs } from '../coach/messages';
import { estErreurReseau } from '../lib/donnees';
import { Avatar } from './Avatar';
import { Carte, Coche, Message } from './ui';

/** Chemin de base de la messagerie selon le rôle */
export function useBaseMessages(): string {
  const { moi } = useSession();
  return moi?.compte?.role === 'coach' ? '/coach/messages' : '/messages';
}

/** Bouton d'en-tête vers les messages, avec le nombre de messages et d'annonces non lus */
export function BoutonMessages() {
  const { t } = useTranslation();
  const base = useBaseMessages();
  const n = useNotifications();
  const total = n.messages + n.annonces;
  return (
    <Link to={base} className="icone-btn icone-badge" aria-label={total ? t('messages.titre_non_lus', { count: total }) : t('messages.titre')} title={t('messages.titre')}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
      {total ? <span className="compteur" aria-hidden="true">{total > 99 ? '99+' : total}</span> : null}
    </Link>
  );
}

/** Pastille de nombre (onglets, listes) */
export function Compteur({ n }: { n: number }) {
  return n > 0 ? <span className="compteur compteur-ligne">{n > 99 ? '99+' : n}</span> : null;
}

/** « Aujourd'hui », « Hier » ou la date */
export function useJourLisible() {
  const { t } = useTranslation();
  const l = langueActuelle();
  return (iso: string) => {
    const j = joursDepuis(iso);
    if (j === 0) return t('messages.aujourdhui');
    if (j === 1) return t('messages.hier');
    return formatDate(iso, l, { weekday: 'long', day: 'numeric', month: 'long' });
  };
}

export function heure(iso: string, l: string) {
  return new Date(iso).toLocaleTimeString(l === 'ar' ? 'ar-MA' : l, { hour: '2-digit', minute: '2-digit' });
}

/** Fil de discussion avec une personne (adhérent ↔ coach) */
export function Discussion({ avec, actif, lienSeance }: { avec: string; actif: boolean; lienSeance: (m: MessageXs) => string }) {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { session } = useSession();
  const moi = session?.user.id;
  const jour = useJourLisible();
  const [messages, setMessages] = useState<MessageXs[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [texte, setTexte] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const bas = useRef<HTMLDivElement>(null);

  const charger = useCallback(async () => {
    try {
      const liste = await lireMessages(avec);
      setMessages(m => fusionner(m || [], liste));
      setErreur(null);
      if (liste.some(x => x.auteur === avec && !x.lu_le)) marquerLus(avec).catch(() => undefined);
    } catch (e) {
      setErreur(estErreurReseau(e) ? t('common.erreur_reseau') : t('common.erreur'));
    }
  }, [avec, t]);

  useEffect(() => {
    setMessages(null);
    charger();
    // Messages reçus en direct ; sinon, nouvelle lecture toutes les 20 s
    const recu = (e: Event) => {
      const m = (e as CustomEvent<MessageXs>).detail;
      if (!m || !dansDiscussion(m, avec)) return;
      setMessages(liste => fusionner(liste || [], [m]));
      if (m.auteur === avec) marquerLus(avec).catch(() => undefined);
    };
    window.addEventListener('xs-message', recu);
    const minuteur = window.setInterval(() => {
      if (document.visibilityState === 'visible') charger();
    }, 20000);
    return () => {
      window.removeEventListener('xs-message', recu);
      window.clearInterval(minuteur);
    };
  }, [avec, charger]);

  const nb = messages?.length ?? 0;
  useEffect(() => {
    bas.current?.scrollIntoView({ block: 'end' });
  }, [nb]);

  async function envoyer(e?: FormEvent) {
    e?.preventDefault();
    const propre = textePropre(texte);
    if (!propre || envoi) return;
    setEnvoi(true);
    setErreur(null);
    try {
      await envoyerMessage(avec, propre);
      setTexte('');
      await charger();
    } catch (err) {
      const m = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? '');
      setErreur(estErreurReseau(err) ? t('common.erreur_reseau') : /Trop de messages/.test(m) ? t('messages.trop') : t('common.erreur'));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div className="discussion">
      {erreur ? <Message ton="erreur">{erreur}</Message> : null}
      {!messages && !erreur ? <p className="texte-doux">{t('common.chargement')}</p> : null}
      {messages && !messages.length ? <p className="texte-doux centre">{t('messages.premier')}</p> : null}
      <div className="fil" role="log" aria-live="polite">
        {grouperParJour(messages || []).map(g => (
          <div key={g.jour} className="fil-jour">
            <div className="fil-date"><span>{jour(g.messages[0].created_at)}</span></div>
            {g.messages.map(m => (
              <div key={m.id} className={`bulle ${m.auteur === moi ? 'bulle-moi' : 'bulle-autre'}`}>
                {m.seance_id ? <Link className="bulle-seance" to={lienSeance(m)}>🏋️ {t('messages.sur_seance')}</Link> : null}
                <p dir="auto">{m.texte}</p>
                <small>{heure(m.created_at, l)}{m.auteur === moi && m.lu_le ? ` · ${t('messages.lu')}` : ''}</small>
              </div>
            ))}
          </div>
        ))}
        <div ref={bas} />
      </div>
      {actif ? (
        <form className="saisie-message" onSubmit={envoyer}>
          <textarea dir="auto" rows={1} maxLength={LONGUEUR_MAX} value={texte} placeholder={t('messages.ecrire')} aria-label={t('messages.ecrire')}
            onChange={e => setTexte(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) envoyer(); }} />
          <button type="submit" className="btn-envoyer" disabled={!textePropre(texte) || envoi} aria-label={t('messages.envoyer')}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 16-2-7z" /></svg>
          </button>
        </form>
      ) : (
        <p className="texte-doux petit centre">{t('messages.plus_possible')}</p>
      )}
    </div>
  );
}

/** Accueil de l'adhérent : son ou ses coachs, avec un bouton pour écrire */
export function CarteMesCoachs() {
  const { t } = useTranslation();
  const { moi } = useSession();
  const { donnees } = useMesCoachs();
  if (!donnees || !donnees.length) return null;
  const partage = moi?.compte?.partage_coach !== false;
  return (
    <Carte titre={donnees.length > 1 ? t('messages.mes_coachs') : t('messages.mon_coach')}>
      <ul className="liste-contacts">
        {donnees.map(c => (
          <li key={c.user_id}>
            <Link className="contact" to={`/messages/${c.user_id}`}>
              <Avatar chemin={c.photo_path} prenom={c.prenom} nom={c.nom} taille={44} />
              <span className="contact-texte">
                <b>{c.prenom} {c.nom}</b>
                <small>{(c.sports || []).join(' · ')}</small>
              </span>
              {c.non_lus ? <Compteur n={c.non_lus} /> : <span className="lien-carte">{t('messages.ecrire_court')}</span>}
            </Link>
          </li>
        ))}
      </ul>
      <p className="texte-doux petit">
        {partage ? t('messages.partage_oui') : t('messages.partage_non')} <Link className="lien-petit" to="/profil#coach">{t('messages.partage_regler')}</Link>
      </p>
    </Carte>
  );
}

/** Commentaires du coach sous une séance (historique de l'adhérent ou fiche du coach) */
export function CommentairesSeance({ seanceId, nouveau }: { seanceId: string; nouveau?: number }) {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { session } = useSession();
  const [liste, setListe] = useState<MessageXs[] | null>(null);
  useEffect(() => {
    let actif = true;
    commentairesSeance(seanceId).then(x => actif && setListe(x)).catch(() => actif && setListe([]));
    return () => {
      actif = false;
    };
  }, [seanceId, nouveau]);
  if (!liste || !liste.length) return null;
  return (
    <div className="commentaires">
      <small className="texte-doux">{t('messages.commentaires')}</small>
      <ul>
        {liste.map(m => (
          <li key={m.id} className={m.auteur === session?.user.id ? 'de-moi' : ''}>
            <span aria-hidden="true">💬</span>
            <div>
              <p dir="auto">{m.texte}</p>
              <small>{formatDate(m.created_at, l, { day: 'numeric', month: 'short' })} · {heure(m.created_at, l)}</small>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Profil de l'adhérent : ce que voit son coach, et l'arrêt du partage */
export function CartePartageCoach() {
  const { t } = useTranslation();
  const { moi, rafraichir } = useSession();
  const { donnees } = useMesCoachs();
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const ancre = useRef<HTMLDivElement>(null);
  const avecCoach = !!donnees?.length;
  useEffect(() => {
    if (avecCoach && window.location.hash === '#coach') ancre.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [avecCoach]);
  if (!donnees || !donnees.length) return null;
  const oui = moi?.compte?.partage_coach !== false;
  async function changer(v: boolean) {
    if (charge) return;
    setCharge(true);
    setErreur(null);
    try {
      await partagerAvecCoach(v);
      await rafraichir();
    } catch (e) {
      setErreur(estErreurReseau(e) ? t('common.erreur_reseau') : t('common.erreur'));
    } finally {
      setCharge(false);
    }
  }
  return (
    <div id="coach" ref={ancre}>
      <Carte titre={donnees.length > 1 ? t('messages.mes_coachs') : t('messages.mon_coach')}>
        <p>{donnees.map(c => `${c.prenom} ${c.nom}`).join(', ')}</p>
        <Coche coche={oui} onChange={changer}>{t('messages.partage_coche')}</Coche>
        <p className="texte-doux petit">{oui ? t('messages.partage_detail_oui') : t('messages.partage_detail_non')}</p>
        {erreur ? <Message ton="erreur">{erreur}</Message> : null}
      </Carte>
    </div>
  );
}
