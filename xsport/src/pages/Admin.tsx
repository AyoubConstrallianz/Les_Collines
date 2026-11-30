import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { appelApi } from '../lib/api';
import { useSession } from '../lib/session';
import { EMAIL_VALIDE, etatAbonnement, filtrer, statistiques, type Filtre } from '../lib/admin';
import { formatDate } from '../lib/utils';
import { LANGUES, langueActuelle } from '../i18n';
import type { Langue, LigneAdmin } from '../lib/types';
import { Wordmark } from '../components/Logo';
import { Bouton, Message, Pastille, Segment, type Ton } from '../components/ui';
import { AdminAnnonces, AdminCoachs } from './AdminCoachs';
import { AdminAide, AdminDefis, AdminExercices, AdminMachines, AdminTableau } from './AdminSalle';

type Vue = 'tableau' | 'adherents' | 'coachs' | 'machines' | 'exercices' | 'defis' | 'annonces' | 'aide';

type Retour = { ton: 'succes' | 'erreur'; texte: string };
const PAGE = 50;

function useMessageErreur() {
  const { t } = useTranslation();
  return (e: unknown) => {
    const m = e instanceof Error ? e.message : String(e);
    return m === 'reseau' ? t('common.erreur_reseau') : m === 'erreur' ? t('common.erreur') : m;
  };
}

function LigneAdherent({ l, onFait }: { l: LigneAdmin; onFait: (r: Retour) => void }) {
  const { t } = useTranslation();
  const lg = langueActuelle();
  const texteErreur = useMessageErreur();
  const [email, setEmail] = useState(l.email_fiche || '');
  const [langue, setLangue] = useState<Langue>('fr');
  const [confirmer, setConfirmer] = useState(false);
  const [charge, setCharge] = useState<string | null>(null);
  const court: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };

  async function action(nom: string, corps: Record<string, unknown>, succes: (r: Record<string, unknown>) => string) {
    setCharge(nom);
    try {
      const r = await appelApi<Record<string, unknown>>(`/admin/${nom}`, { client_id: l.client_id, ...corps });
      if (r.email_envoye === false) onFait({ ton: 'erreur', texte: t('admin.email_non_parti', { erreur: String(r.erreur_email || '') }) });
      else onFait({ ton: 'succes', texte: succes(r) });
    } catch (e) {
      onFait({ ton: 'erreur', texte: texteErreur(e) });
    } finally {
      setCharge(null);
      setConfirmer(false);
    }
  }

  const etat = etatAbonnement(l.abo_fin);
  const tonAbo: Ton = etat === 'ok' ? 'ok' : etat === 'bientot' ? 'attention' : etat === 'expire' ? 'alerte' : 'neutre';
  const texteAbo = etat === 'aucun' ? t('admin.abo_aucun')
    : etat === 'expire' ? t('admin.abo_expire', { date: formatDate(l.abo_fin, lg, court) })
    : t('admin.abo_jusqu', { date: formatDate(l.abo_fin, lg, court) });

  const acces: { ton: Ton; texte: string } = !l.xs_statut ? { ton: 'neutre', texte: t('admin.st_non') }
    : l.xs_statut === 'invite' ? { ton: 'attention', texte: t('admin.st_invite', { date: formatDate(l.invite_le, lg, court) }) }
    : l.xs_statut === 'actif' ? { ton: 'ok', texte: t('admin.st_actif') }
    : { ton: 'alerte', texte: t('admin.st_suspendu') };

  const emailOk = EMAIL_VALIDE.test(email.trim());

  return (
    <li className="adh">
      <div className="adh-num">{l.numero ?? '—'}</div>
      <div className="adh-qui">
        <b>{l.prenom} {l.nom}</b>
        <small dir="ltr">{l.xs_email || l.email_fiche || t('admin.pas_email_fiche')}</small>
        {l.statut_client === 'Suspendu' ? <small className="texte-alerte">{t('admin.client_suspendu')}</small> : null}
      </div>
      <div className="adh-abo"><Pastille ton={tonAbo}>{texteAbo}</Pastille></div>
      <div className="adh-acces"><Pastille ton={acces.ton}>{acces.texte}</Pastille></div>
      <div className="adh-actions">
        {confirmer ? (
          <div className="confirmer">
            <p>{t('admin.confirmer_texte', { nom: `${l.prenom} ${l.nom}` })}</p>
            <div className="rangee">
              <Bouton variante="secondaire" className="btn-petit" onClick={() => setConfirmer(false)}>{t('common.annuler')}</Bouton>
              <Bouton variante="danger" className="btn-petit" chargement={charge === 'supprimer'}
                onClick={() => action('supprimer', {}, () => t('admin.supprime_ok'))}>{t('admin.confirmer_suppr')}</Bouton>
            </div>
          </div>
        ) : !l.xs_statut ? (
          <form className="inviter" onSubmit={e => { e.preventDefault(); if (emailOk) action('inviter', { email: email.trim().toLowerCase(), langue }, () => t('admin.invite_ok', { email: email.trim().toLowerCase() })); }}>
            <input type="email" dir="ltr" inputMode="email" aria-label={t('admin.email_placeholder')} placeholder={t('admin.email_placeholder')}
              value={email} onChange={e => setEmail(e.target.value)} />
            <select aria-label={t('admin.langue_email')} value={langue} onChange={e => setLangue(e.target.value as Langue)}>
              {LANGUES.map(x => <option key={x} value={x}>{x.toUpperCase()}</option>)}
            </select>
            <Bouton type="submit" className="btn-petit" chargement={charge === 'inviter'} disabled={!emailOk || l.statut_client === 'Suspendu'}>{t('admin.inviter')}</Bouton>
          </form>
        ) : (
          <div className="rangee">
            {l.xs_statut === 'suspendu' ? (
              <Bouton variante="secondaire" className="btn-petit" chargement={charge === 'reactiver'} onClick={() => action('reactiver', {}, () => t('admin.reactive_ok'))}>{t('admin.reactiver')}</Bouton>
            ) : (
              <>
                <Bouton variante="secondaire" className="btn-petit" chargement={charge === 'renvoyer'} onClick={() => action('renvoyer', {}, () => t('admin.renvoye_ok'))}>{t('admin.renvoyer')}</Bouton>
                {l.xs_statut === 'actif' ? (
                  <Bouton variante="secondaire" className="btn-petit" chargement={charge === 'suspendre'} onClick={() => action('suspendre', {}, () => t('admin.suspendu_ok'))}>{t('admin.suspendre')}</Bouton>
                ) : null}
              </>
            )}
            <Bouton variante="lien" className="btn-petit texte-alerte" onClick={() => setConfirmer(true)}>
              {l.xs_statut === 'invite' ? t('admin.annuler_invitation') : t('admin.supprimer')}
            </Bouton>
          </div>
        )}
      </div>
    </li>
  );
}

export default function Admin() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { deconnecter } = useSession();
  const [lignes, setLignes] = useState<LigneAdmin[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [recherche, setRecherche] = useState('');
  const [filtre, setFiltre] = useState<Filtre>('tous');
  const [limite, setLimite] = useState(PAGE);
  const [retour, setRetour] = useState<Retour | null>(null);
  const [vue, setVue] = useState<Vue>('tableau');

  const charger = useCallback(async () => {
    const { data, error } = await supabase.rpc('xs_admin_liste');
    if (error) return setErreur(/fetch|network/i.test(error.message) ? t('common.erreur_reseau') : error.message);
    setErreur(null);
    setLignes(data as LigneAdmin[]);
  }, [t]);
  useEffect(() => { charger(); }, [charger]);
  useEffect(() => setLimite(PAGE), [recherche, filtre]);

  const visibles = useMemo(() => (lignes ? filtrer(lignes, recherche, filtre) : []), [lignes, recherche, filtre]);
  const stats = useMemo(() => statistiques(lignes || []), [lignes]);

  function fait(r: Retour) {
    setRetour(r);
    charger();
  }

  return (
    <main className="ecran ecran-large admin">
      <header className="admin-tete">
        <div className="admin-titre">
          <Wordmark className="logo-petit" />
          <h1>{t(`admin.v_${vue}`)}</h1>
        </div>
        <Bouton variante="secondaire" className="btn-petit" onClick={async () => { await deconnecter(); navigate('/connexion', { replace: true }); }}>
          {t('common.deconnexion')}
        </Bouton>
      </header>

      <Segment<Vue> label={t('admin.titre')} valeur={vue} onChange={setVue} options={[
        { valeur: 'tableau', texte: t('admin.v_tableau') },
        { valeur: 'adherents', texte: t('admin.v_adherents') },
        { valeur: 'coachs', texte: t('admin.v_coachs') },
        { valeur: 'machines', texte: t('admin.v_machines') },
        { valeur: 'exercices', texte: t('admin.v_exercices') },
        { valeur: 'defis', texte: t('admin.v_defis') },
        { valeur: 'annonces', texte: t('admin.v_annonces') },
        { valeur: 'aide', texte: t('admin.v_aide') }
      ]} />

      {vue === 'tableau' ? <AdminTableau /> : null}
      {vue === 'machines' ? <AdminMachines /> : null}
      {vue === 'exercices' ? <AdminExercices /> : null}
      {vue === 'defis' ? <AdminDefis /> : null}
      {vue === 'aide' ? <AdminAide /> : null}

      {vue === 'coachs' ? <AdminCoachs /> : null}
      {vue === 'annonces' ? <AdminAnnonces /> : null}
      {vue === 'adherents' ? (<>
      <div className="stats">
        <div><span>{t('admin.actifs')}</span><b>{stats.actifs}</b></div>
        <div><span>{t('admin.attente')}</span><b>{stats.attente}</b></div>
        <div><span>{t('admin.sans_email')}</span><b>{stats.sansEmail}</b></div>
        <div><span>{t('admin.suspendus')}</span><b>{stats.suspendus}</b></div>
      </div>

      <div className="outils">
        <input className="recherche" type="search" placeholder={t('admin.recherche')} aria-label={t('admin.recherche')}
          value={recherche} onChange={e => setRecherche(e.target.value)} />
        <Segment<Filtre> label="Filtre" valeur={filtre} onChange={setFiltre} options={[
          { valeur: 'tous', texte: t('admin.f_tous') },
          { valeur: 'non', texte: t('admin.f_non') },
          { valeur: 'invites', texte: t('admin.f_invites') },
          { valeur: 'actifs', texte: t('admin.f_actifs') },
          { valeur: 'suspendus', texte: t('admin.f_suspendus') }
        ]} />
      </div>

      {retour ? <Message ton={retour.ton}>{retour.texte}</Message> : null}
      {erreur ? <Message ton="erreur">{erreur}</Message> : null}

      {lignes === null && !erreur ? <p className="texte-doux">{t('common.chargement')}</p> : null}
      {lignes ? (
        <>
          <p className="texte-doux petit">{t('admin.nb_resultats', { count: visibles.length })}</p>
          {visibles.length === 0 ? <p className="texte-doux">{t('admin.aucun_resultat')}</p> : (
            <ul className="liste-adh">
              <li className="adh adh-entete" aria-hidden="true">
                <div>{t('admin.col_num')}</div><div>{t('admin.col_adherent')}</div><div>{t('admin.col_abo')}</div>
                <div>{t('admin.col_acces')}</div><div>{t('admin.col_actions')}</div>
              </li>
              {visibles.slice(0, limite).map(l => <LigneAdherent key={l.client_id + (l.xs_statut || '')} l={l} onFait={fait} />)}
            </ul>
          )}
          {visibles.length > limite ? (
            <Bouton variante="secondaire" onClick={() => setLimite(x => x + PAGE)}>+ {Math.min(PAGE, visibles.length - limite)}</Bouton>
          ) : null}
        </>
      ) : null}
      </>) : null}

      <p className="note-bas">{t('admin.pied')}</p>
    </main>
  );
}
