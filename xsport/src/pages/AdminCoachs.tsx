import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { appelApi } from '../lib/api';
import { EMAIL_VALIDE } from '../lib/admin';
import { formatDate } from '../lib/utils';
import { LANGUES, langueActuelle } from '../i18n';
import type { Langue } from '../lib/types';
import { lireAnnoncesAdmin, lireCoachsAdmin, publierAnnonce, supprimerAnnonce, type Annonce, type LigneCoach } from '../coach/donnees';
import { Bouton, Carte, Champ, Message, Pastille, type Ton } from '../components/ui';

type Retour = { ton: 'succes' | 'erreur'; texte: string };
const texteErreur = (e: unknown, t: (k: string) => string) => {
  const m = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
  return m === 'reseau' || /fetch|network/i.test(m) ? t('common.erreur_reseau') : m === 'erreur' ? t('common.erreur') : m;
};

/** Portail admin : comptes des coachs */
export function AdminCoachs() {
  const { t } = useTranslation();
  const [lignes, setLignes] = useState<LigneCoach[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [retour, setRetour] = useState<Retour | null>(null);
  const charger = useCallback(async () => {
    try {
      setLignes(await lireCoachsAdmin());
      setErreur(null);
    } catch (e) {
      setErreur(texteErreur(e, t));
    }
  }, [t]);
  useEffect(() => { charger(); }, [charger]);

  return (
    <div className="pile">
      <p className="texte-doux">{t('admin.coachs_aide')}</p>
      {retour ? <Message ton={retour.ton}>{retour.texte}</Message> : null}
      {erreur ? <Message ton="erreur">{erreur}</Message> : null}
      {!lignes && !erreur ? <p className="texte-doux">{t('common.chargement')}</p> : null}
      {lignes && !lignes.length ? <p className="texte-doux">{t('admin.aucun_coach')}</p> : null}
      <div className="grille-coachs">
        {(lignes || []).map(l => <LigneCoachAdmin key={l.employe_id + (l.xs_statut || '')} l={l} onFait={r => { setRetour(r); charger(); }} />)}
      </div>
    </div>
  );
}

function LigneCoachAdmin({ l, onFait }: { l: LigneCoach; onFait: (r: Retour) => void }) {
  const { t } = useTranslation();
  const lg = langueActuelle();
  const [email, setEmail] = useState('');
  const [langue, setLangue] = useState<Langue>('fr');
  const [confirmer, setConfirmer] = useState(false);
  const [charge, setCharge] = useState<string | null>(null);
  const court: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };

  async function action(chemin: string, corps: Record<string, unknown>, succes: string) {
    setCharge(chemin);
    try {
      const r = await appelApi<Record<string, unknown>>(chemin, { employe_id: l.employe_id, ...corps });
      if (r.email_envoye === false) onFait({ ton: 'erreur', texte: t('admin.email_non_parti', { erreur: String(r.erreur_email || '') }) });
      else onFait({ ton: 'succes', texte: succes });
    } catch (e) {
      onFait({ ton: 'erreur', texte: texteErreur(e, t) });
    } finally {
      setCharge(null);
      setConfirmer(false);
    }
  }

  const acces: { ton: Ton; texte: string } = !l.xs_statut ? { ton: 'neutre', texte: t('admin.st_non') }
    : l.xs_statut === 'invite' ? { ton: 'attention', texte: t('admin.st_invite', { date: formatDate(l.invite_le, lg, court) }) }
    : l.xs_statut === 'actif' ? { ton: 'ok', texte: t('admin.st_actif') }
    : { ton: 'alerte', texte: t('admin.st_suspendu') };
  const emailOk = EMAIL_VALIDE.test(email.trim());
  const nom = `${l.prenom || ''} ${l.nom || ''}`.trim();

  return (
    <Carte titre={nom} action={<Pastille ton={acces.ton}>{acces.texte}</Pastille>}>
      <p className="texte-doux petit">
        {[l.poste, l.sports.length ? l.sports.join(', ') : null].filter(Boolean).join(' · ')}
        {l.xs_email ? <><br /><span dir="ltr">{l.xs_email}</span></> : null}
      </p>
      {!l.sports.length ? <p className="texte-attention petit">{t('admin.coach_sans_discipline')}</p> : null}
      {l.xs_statut === 'actif' ? <p className="petit">{t('admin.coach_adherents', { count: l.adherents })}</p> : null}
      {!l.actif ? <p className="texte-alerte petit">{t('admin.coach_parti')}</p> : null}

      {confirmer ? (
        <div className="confirmer">
          <p>{t('admin.confirmer_coach', { nom })}</p>
          <div className="rangee">
            <Bouton variante="secondaire" className="btn-petit" onClick={() => setConfirmer(false)}>{t('common.annuler')}</Bouton>
            <Bouton variante="danger" className="btn-petit" chargement={charge === '/admin/supprimer'}
              onClick={() => action('/admin/supprimer', {}, t('admin.supprime_ok'))}>{t('admin.confirmer_suppr')}</Bouton>
          </div>
        </div>
      ) : !l.xs_statut ? (
        <form className="inviter" onSubmit={e => { e.preventDefault(); if (emailOk) action('/admin/coach/inviter', { email: email.trim().toLowerCase(), langue }, t('admin.invite_ok', { email: email.trim().toLowerCase() })); }}>
          <input type="email" dir="ltr" inputMode="email" aria-label={t('admin.email_coach')} placeholder={t('admin.email_coach')}
            value={email} onChange={e => setEmail(e.target.value)} />
          <select aria-label={t('admin.langue_email')} value={langue} onChange={e => setLangue(e.target.value as Langue)}>
            {LANGUES.map(x => <option key={x} value={x}>{x.toUpperCase()}</option>)}
          </select>
          <Bouton type="submit" className="btn-petit" chargement={charge === '/admin/coach/inviter'} disabled={!emailOk || !l.actif}>{t('admin.inviter')}</Bouton>
        </form>
      ) : (
        <div className="rangee">
          {l.xs_statut === 'suspendu' ? (
            <Bouton variante="secondaire" className="btn-petit" chargement={charge === '/admin/reactiver'} onClick={() => action('/admin/reactiver', {}, t('admin.reactive_ok'))}>{t('admin.reactiver')}</Bouton>
          ) : (
            <>
              <Bouton variante="secondaire" className="btn-petit" chargement={charge === '/admin/renvoyer'} onClick={() => action('/admin/renvoyer', {}, t('admin.renvoye_ok'))}>{t('admin.renvoyer')}</Bouton>
              {l.xs_statut === 'actif' ? (
                <Bouton variante="secondaire" className="btn-petit" chargement={charge === '/admin/suspendre'} onClick={() => action('/admin/suspendre', {}, t('admin.suspendu_ok'))}>{t('admin.suspendre')}</Bouton>
              ) : null}
            </>
          )}
          <Bouton variante="lien" className="btn-petit texte-alerte" onClick={() => setConfirmer(true)}>
            {l.xs_statut === 'invite' ? t('admin.annuler_invitation') : t('admin.supprimer')}
          </Bouton>
        </div>
      )}
    </Carte>
  );
}

/** Portail admin : annonces envoyées à tous les comptes XSPORT */
export function AdminAnnonces() {
  const { t } = useTranslation();
  const lg = langueActuelle();
  const [liste, setListe] = useState<Annonce[] | null>(null);
  const [titre, setTitre] = useState('');
  const [texte, setTexte] = useState('');
  const [charge, setCharge] = useState(false);
  const [confirmer, setConfirmer] = useState<number | null>(null);
  const [retour, setRetour] = useState<Retour | null>(null);
  const charger = useCallback(async () => {
    try {
      setListe(await lireAnnoncesAdmin());
    } catch (e) {
      setRetour({ ton: 'erreur', texte: texteErreur(e, t) });
    }
  }, [t]);
  useEffect(() => { charger(); }, [charger]);

  async function publier() {
    if (!titre.trim() || !texte.trim()) return;
    setCharge(true);
    setRetour(null);
    try {
      await publierAnnonce(titre.trim(), texte.trim());
      setTitre('');
      setTexte('');
      setRetour({ ton: 'succes', texte: t('admin.annonce_ok') });
      await charger();
    } catch (e) {
      setRetour({ ton: 'erreur', texte: texteErreur(e, t) });
    } finally {
      setCharge(false);
    }
  }
  async function supprimer(id: number) {
    try {
      await supprimerAnnonce(id);
      setConfirmer(null);
      await charger();
    } catch (e) {
      setRetour({ ton: 'erreur', texte: texteErreur(e, t) });
    }
  }

  return (
    <div className="pile">
      <Carte titre={t('admin.nouvelle_annonce')}>
        <Champ label={t('admin.annonce_titre')} value={titre} maxLength={100} onChange={e => setTitre(e.target.value)} placeholder={t('admin.annonce_titre_ex')} />
        <div className="champ">
          <label htmlFor="annonce-texte">{t('admin.annonce_texte')}</label>
          <textarea id="annonce-texte" className="zone-texte" dir="auto" rows={4} maxLength={2000} value={texte} onChange={e => setTexte(e.target.value)} />
        </div>
        <p className="texte-doux petit">{t('admin.annonce_aide')}</p>
        {retour ? <Message ton={retour.ton}>{retour.texte}</Message> : null}
        <Bouton chargement={charge} disabled={!titre.trim() || !texte.trim()} onClick={publier}>{t('admin.publier')}</Bouton>
      </Carte>
      {!liste ? <p className="texte-doux">{t('common.chargement')}</p> : null}
      {liste && !liste.length ? <p className="texte-doux">{t('messages.aucune_annonce')}</p> : null}
      {(liste || []).map(a => (
        <Carte key={a.id} titre={a.titre} action={<small className="texte-doux">{formatDate(a.created_at, lg, { day: 'numeric', month: 'long', year: 'numeric' })}</small>}>
          <p className="texte-pre" dir="auto">{a.texte}</p>
          {confirmer === a.id ? (
            <div className="rangee">
              <Bouton variante="secondaire" className="btn-petit" onClick={() => setConfirmer(null)}>{t('common.annuler')}</Bouton>
              <Bouton variante="danger" className="btn-petit" onClick={() => supprimer(a.id)}>{t('admin.confirmer_suppr')}</Bouton>
            </div>
          ) : (
            <Bouton variante="lien" className="btn-petit texte-alerte" onClick={() => setConfirmer(a.id)}>{t('admin.supprimer_annonce')}</Bouton>
          )}
        </Carte>
      ))}
    </div>
  );
}
