import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/session';
import { Bouton, Champ, Message } from '../components/ui';
import { EnteteAuth } from '../components/EnteteAuth';

export default function Connexion() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // Page demandée avant la connexion (QR code d'une machine) : seulement un chemin interne /m/…
  const supprime = params.get('supprime') === '1';
  const suite = /^\/m\/[a-z0-9]{6,12}$/.test(params.get('suite') || '') ? params.get('suite')! : '/';
  const { session, moi, rafraichir, deconnecter } = useSession();
  const [email, setEmail] = useState('');
  const [mdp, setMdp] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [charge, setCharge] = useState(false);

  // Déjà connecté : direction l'application (ou le portail pour le super_admin)
  useEffect(() => {
    if (!session || !moi || charge) return;
    if (moi.compte) navigate(suite, { replace: true });
    else if (moi.admin) navigate('/admin', { replace: true });
  }, [session, moi, charge, navigate, suite]);

  async function envoyer(e: FormEvent) {
    e.preventDefault();
    setErreur(null);
    if (!email.trim() || !mdp) return setErreur(t('login.erreur_identifiants'));
    setCharge(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: mdp });
    if (error) {
      setCharge(false);
      if (/banned/i.test(error.message)) setErreur(t('statut.suspendu_texte'));
      else if (/fetch|network/i.test(error.message)) setErreur(t('common.erreur_reseau'));
      else setErreur(t('login.erreur_identifiants'));
      return;
    }
    const m = await rafraichir();
    setCharge(false);
    if (!m) return setErreur(t('common.erreur'));
    if (m.compte) navigate(suite, { replace: true });
    else if (m.admin) navigate('/admin', { replace: true });
    else {
      await deconnecter();
      setErreur(t('login.pas_acces'));
    }
  }

  return (
    <main className="ecran ecran-auth">
      <EnteteAuth />
      <div className="auth-intro">
        <h1 className="titre-xl">{t('login.titre')}</h1>
        <p className="texte-doux">{t('login.sous_titre')}</p>
      </div>
      {supprime ? <Message ton="succes">{t('aide.compte_supprime')}</Message> : null}
      <form className="pile" onSubmit={envoyer} noValidate>
        <Champ label={t('login.email')} type="email" inputMode="email" autoComplete="email" dir="ltr" required
          value={email} onChange={e => setEmail(e.target.value)} />
        <Champ label={t('login.mdp')} motDePasse autoComplete="current-password" required
          value={mdp} onChange={e => setMdp(e.target.value)} />
        {erreur ? <Message ton="erreur">{erreur}</Message> : null}
        <Bouton type="submit" chargement={charge}>{t('login.bouton')}</Bouton>
        <Link className="lien-centre" to="/mot-de-passe-oublie">{t('login.oublie')}</Link>
      </form>
      <p className="note-bas">{t('login.invitation_seule')}</p>
    </main>
  );
}
