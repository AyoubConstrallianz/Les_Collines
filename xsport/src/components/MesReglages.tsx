import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { appelApi } from '../lib/api';
import { estErreurReseau } from '../lib/donnees';
import { activerPush, changerPreference, desactiverPush, etatPush, lirePreferences, TYPES_ADHERENT, TYPES_COACH, type EtatPush, type Preferences, type TypeNotif } from '../lib/notifications';
import { lireExport, nbLignes, TABLEAUX, tableau, telecharger, type Export } from '../lib/export';
import { Bouton, Carte, Champ, Coche, Message } from './ui';

/** Réglages : notifications sur ce téléphone et types reçus */
export function CarteNotifications() {
  const { t } = useTranslation();
  const { moi, session } = useSession();
  const coach = moi?.compte?.role === 'coach';
  const [etat, setEtat] = useState<EtatPush | null>(null);
  const [prefs, setPrefs] = useState<Preferences>({});
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    etatPush().then(setEtat);
    if (session) lirePreferences(session.user.id).then(setPrefs).catch(() => undefined);
  }, [session]);

  async function basculer() {
    setCharge(true);
    setErreur(null);
    try {
      if (etat === 'actif') {
        await desactiverPush();
        setEtat('inactif');
      } else {
        setEtat(await activerPush());
      }
    } catch (e) {
      setErreur(estErreurReseau(e) ? t('common.erreur_reseau') : t('aide.notif_erreur'));
    } finally {
      setCharge(false);
    }
  }

  async function changer(type: TypeNotif, oui: boolean) {
    setPrefs(p => ({ ...p, [type]: oui }));
    try {
      setPrefs(await changerPreference(type, oui));
    } catch {
      setPrefs(p => ({ ...p, [type]: !oui }));
      setErreur(t('common.erreur'));
    }
  }

  const types = coach ? TYPES_COACH : TYPES_ADHERENT;
  return (
    <Carte titre={t('aide.notifications')}>
      {etat === null ? <p className="texte-doux">{t('common.chargement')}</p> : null}
      {etat === 'impossible' ? <p className="texte-doux">{t('aide.notif_impossible')}</p> : null}
      {etat === 'installer_ios' ? <p className="texte-doux">{t('aide.notif_ios')}</p> : null}
      {etat === 'refuse' ? <p className="texte-doux">{t('aide.notif_refusees')}</p> : null}
      {etat === 'inactif' || etat === 'actif' ? (
        <>
          <p className="texte-doux">{etat === 'actif' ? t('aide.notif_actives') : t('aide.notif_texte')}</p>
          <Bouton variante={etat === 'actif' ? 'secondaire' : 'principal'} chargement={charge} onClick={basculer}>
            {etat === 'actif' ? t('aide.notif_desactiver') : t('aide.notif_activer')}
          </Bouton>
        </>
      ) : null}
      {etat === 'actif' ? (
        <div className="pile-serree">
          <span className="texte-doux petit">{t('aide.notif_recevoir')}</span>
          {types.map(type => (
            <Coche key={type} coche={prefs[type] !== false} onChange={v => changer(type, v)}>{t(`aide.n_${type}`)}</Coche>
          ))}
        </div>
      ) : null}
      {erreur ? <Message ton="erreur">{erreur}</Message> : null}
    </Carte>
  );
}

/** Réglages : télécharger ses données, supprimer son compte XSPORT */
export function CarteMesDonnees() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { moi, deconnecter } = useSession();
  const coach = moi?.compte?.role === 'coach';
  const [ex, setEx] = useState<Export | null>(null);
  const [charge, setCharge] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [suppression, setSuppression] = useState(false);
  const [mdp, setMdp] = useState('');
  const [compris, setCompris] = useState(false);
  const jour = new Date().toISOString().slice(0, 10);

  async function preparer(): Promise<Export | null> {
    if (ex) return ex;
    setErreur(null);
    try {
      const e = await lireExport();
      setEx(e);
      return e;
    } catch (e) {
      setErreur(estErreurReseau(e) ? t('common.erreur_reseau') : t('common.erreur'));
      return null;
    }
  }

  async function toutTelecharger() {
    setCharge('json');
    const e = await preparer();
    if (e) telecharger(`xsport-mes-donnees-${jour}.json`, JSON.stringify(e, null, 2), 'application/json');
    setCharge(null);
  }

  async function supprimer(e: FormEvent) {
    e.preventDefault();
    if (!compris || !mdp) return;
    setCharge('suppr');
    setErreur(null);
    try {
      await appelApi('/compte/supprimer', { mot_de_passe: mdp });
      await deconnecter();
      navigate('/connexion?supprime=1', { replace: true });
    } catch (err) {
      const m = err instanceof Error ? err.message : '';
      setErreur(m === 'reseau' ? t('common.erreur_reseau') : /incorrect/i.test(m) ? t('aide.mdp_incorrect') : m && m !== 'erreur' ? m : t('common.erreur'));
      setCharge(null);
    }
  }

  return (
    <Carte titre={t('aide.mes_donnees')}>
      <p className="texte-doux">{t('aide.donnees_texte')}</p>
      <Bouton variante="secondaire" chargement={charge === 'json'} onClick={toutTelecharger}>⬇ {t('aide.tout_telecharger')}</Bouton>
      {ex ? (
        <div className="pile-serree">
          <span className="texte-doux petit">{t('aide.tableaux_excel')}</span>
          <div className="rangee">
            {(Object.keys(TABLEAUX) as (keyof typeof TABLEAUX)[]).filter(r => nbLignes(ex, r)).map(r => (
              <Bouton key={r} variante="secondaire" className="btn-petit" onClick={() => telecharger(`xsport-${r}-${jour}.csv`, tableau(ex, r), 'text/csv;charset=utf-8')}>
                {t(`aide.t_${r}`)} ({nbLignes(ex, r)})
              </Bouton>
            ))}
          </div>
        </div>
      ) : (
        <Bouton variante="lien" className="btn-petit" chargement={charge === 'prep'} onClick={async () => { setCharge('prep'); await preparer(); setCharge(null); }}>{t('aide.voir_tableaux')}</Bouton>
      )}

      {coach ? <p className="texte-doux petit">{t('aide.suppression_coach')}</p> : suppression ? (
        <form className="confirmer pile-serree" onSubmit={supprimer}>
          <b>{t('aide.supprimer_titre')}</b>
          <p className="petit">{t('aide.supprimer_texte')}</p>
          <Champ label={t('aide.mdp_confirmer')} motDePasse autoComplete="current-password" value={mdp} onChange={e => setMdp(e.target.value)} />
          <Coche coche={compris} onChange={setCompris}>{t('aide.supprimer_compris')}</Coche>
          <div className="rangee-boutons">
            <Bouton type="button" variante="secondaire" onClick={() => { setSuppression(false); setMdp(''); setCompris(false); }}>{t('common.annuler')}</Bouton>
            <Bouton type="submit" variante="danger" chargement={charge === 'suppr'} disabled={!compris || !mdp}>{t('aide.supprimer_definitivement')}</Bouton>
          </div>
        </form>
      ) : (
        <Bouton variante="lien" className="btn-petit texte-alerte" onClick={() => setSuppression(true)}>{t('aide.supprimer_compte')}</Bouton>
      )}
      {erreur ? <Message ton="erreur">{erreur}</Message> : null}
    </Carte>
  );
}
