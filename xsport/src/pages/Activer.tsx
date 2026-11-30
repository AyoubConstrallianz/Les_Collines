import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/session';
import { reglesMdp } from '../lib/utils';
import { CONSENTEMENT_VERSION } from '../lib/config';
import { langueActuelle } from '../i18n';
import type { Moi } from '../lib/types';
import { Bouton, Champ, Coche, Message } from '../components/ui';
import { EnteteAuth } from '../components/EnteteAuth';

function Regle({ ok, children }: { ok: boolean; children: string }) {
  return (
    <li className={ok ? 'regle-ok' : 'regle'}>
      <svg viewBox="0 0 24 24" aria-hidden="true">{ok ? <path d="M5 12l5 5 9-10" /> : <circle cx="12" cy="12" r="4" />}</svg>
      <span>{children}</span>
    </li>
  );
}

/**
 * Activation du compte (lien d'invitation) ou nouveau mot de passe (lien « mot de passe oublié »).
 * Le jeton du lien n'est utilisé qu'au moment de valider : un logiciel qui ouvre le lien avant l'adhérent ne le consomme pas.
 */
export default function Activer() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { session, moi, rafraichir, definirMoi } = useSession();
  const jeton = params.get('t');
  const prenom = params.get('n') || moi?.client?.prenom || moi?.coach?.prenom || '';
  const coach = params.get('r') === 'coach' || moi?.compte?.role === 'coach';
  // Sans jeton, on peut finir une activation commencée (compte connecté encore « invité »)
  const sansJetonPossible = !jeton && !!session && moi?.compte?.statut === 'invite';
  const invitation = sansJetonPossible || params.get('type') !== 'reset';

  const [mdp, setMdp] = useState('');
  const [mdp2, setMdp2] = useState('');
  const [accord, setAccord] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [charge, setCharge] = useState(false);
  const regles = reglesMdp(mdp);
  const identiques = mdp.length > 0 && mdp === mdp2;

  async function envoyer(e: FormEvent) {
    e.preventDefault();
    setErreur(null);
    if (!regles.longueur || !regles.chiffre) return setErreur(t('activer.mdp_faible'));
    if (!identiques) return setErreur(t('activer.mdp_differents'));
    if (invitation && !accord) return setErreur(t('activer.consentement_requis'));
    setCharge(true);
    try {
      if (jeton) {
        const { error } = await supabase.auth.verifyOtp({ token_hash: jeton, type: 'recovery' });
        if (error) {
          setErreur(/fetch|network/i.test(error.message) ? t('common.erreur_reseau') : t('activer.lien_invalide'));
          return;
        }
      }
      const { error: e2 } = await supabase.auth.updateUser({ password: mdp });
      if (e2 && !/different from the old/i.test(e2.message)) {
        setErreur(t('common.erreur'));
        return;
      }
      if (invitation) {
        const { data, error: e3 } = await supabase.rpc('xs_activer', { p_version: CONSENTEMENT_VERSION, p_langue: langueActuelle() });
        if (e3) {
          setErreur(t('activer.lien_invalide'));
          return;
        }
        definirMoi(data as Moi);
      }
      // Relecture après activation : remplace une lecture plus ancienne lancée à la connexion
      await rafraichir();
      navigate('/', { replace: true });
    } finally {
      setCharge(false);
    }
  }

  if (!jeton && !sansJetonPossible) {
    return (
      <main className="ecran ecran-auth">
        <EnteteAuth />
        <Message ton="erreur">{t('activer.lien_absent')}</Message>
        <Link className="lien-centre" to="/connexion">{t('oubli.retour')}</Link>
      </main>
    );
  }

  return (
    <main className="ecran ecran-auth">
      <EnteteAuth />
      <div className="auth-intro">
        <h1 className="titre-xl">
          {invitation ? (prenom ? t('activer.bienvenue', { prenom }) : t('activer.bienvenue_seul')) : t('activer.titre_reset')}
        </h1>
        <p className="texte-doux">{invitation ? t('activer.sous_titre') : t('activer.sous_titre_reset')}</p>
      </div>
      <form className="pile" onSubmit={envoyer} noValidate>
        <Champ label={t('activer.nouveau_mdp')} motDePasse autoComplete="new-password" required
          value={mdp} onChange={e => setMdp(e.target.value)} />
        <Champ label={t('activer.confirmer_mdp')} motDePasse autoComplete="new-password" required
          value={mdp2} onChange={e => setMdp2(e.target.value)} />
        <ul className="regles">
          <Regle ok={regles.longueur}>{t('activer.regle_longueur')}</Regle>
          <Regle ok={regles.chiffre}>{t('activer.regle_chiffre')}</Regle>
          <Regle ok={identiques}>{t('activer.regle_identiques')}</Regle>
        </ul>
        {invitation ? (
          <div className="pile-serree">
            <Coche coche={accord} onChange={setAccord}>{coach ? t('activer.consentement_coach') : t('activer.consentement')}</Coche>
            <Link className="lien-petit" to="/confidentialite">{t('activer.lire_confidentialite')}</Link>
          </div>
        ) : null}
        {erreur ? <Message ton="erreur">{erreur}</Message> : null}
        <Bouton type="submit" chargement={charge}>{invitation ? t('activer.bouton') : t('activer.bouton_reset')}</Bouton>
      </form>
    </main>
  );
}
