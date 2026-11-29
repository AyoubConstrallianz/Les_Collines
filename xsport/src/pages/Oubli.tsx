import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { appelApi } from '../lib/api';
import { Bouton, Champ, Message } from '../components/ui';
import { EnteteAuth } from '../components/EnteteAuth';

export default function Oubli() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [etat, setEtat] = useState<'saisie' | 'envoye'>('saisie');
  const [erreur, setErreur] = useState<string | null>(null);
  const [charge, setCharge] = useState(false);

  async function envoyer(e: FormEvent) {
    e.preventDefault();
    setErreur(null);
    if (!email.trim()) return setErreur(t('admin.email_invalide'));
    setCharge(true);
    try {
      await appelApi('/mot-de-passe-oublie', { email: email.trim().toLowerCase() });
      setEtat('envoye');
    } catch (err) {
      const m = err instanceof Error ? err.message : '';
      setErreur(m === 'reseau' ? t('common.erreur_reseau') : /invalide/i.test(m) ? t('admin.email_invalide') : t('common.erreur'));
    } finally {
      setCharge(false);
    }
  }

  return (
    <main className="ecran ecran-auth">
      <EnteteAuth />
      <div className="auth-intro">
        <h1 className="titre-xl">{t('oubli.titre')}</h1>
        <p className="texte-doux">{t('oubli.sous_titre')}</p>
      </div>
      {etat === 'envoye' ? (
        <Message ton="succes">{t('oubli.envoye')}</Message>
      ) : (
        <form className="pile" onSubmit={envoyer} noValidate>
          <Champ label={t('login.email')} type="email" inputMode="email" autoComplete="email" dir="ltr" required
            value={email} onChange={e => setEmail(e.target.value)} />
          {erreur ? <Message ton="erreur">{erreur}</Message> : null}
          <Bouton type="submit" chargement={charge}>{t('oubli.bouton')}</Bouton>
        </form>
      )}
      <Link className="lien-centre" to="/connexion">{t('oubli.retour')}</Link>
    </main>
  );
}
