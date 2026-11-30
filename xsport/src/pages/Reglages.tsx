import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/session';
import { choisirTheme, lireTheme, type Theme } from '../lib/theme';
import { estInstallee, estIOS, installationPossible, installer, surChangement } from '../lib/installation';
import { formatDate, reglesMdp } from '../lib/utils';
import { LANGUES, langueActuelle } from '../i18n';
import type { Langue } from '../lib/types';
import { Bouton, Carte, Champ, Ecran, Message, Segment } from '../components/ui';
import { CarteMesDonnees, CarteNotifications } from '../components/MesReglages';

export default function Reglages() {
  const { t, i18n } = useTranslation();
  const l = langueActuelle();
  const navigate = useNavigate();
  const { moi, session, deconnecter } = useSession();
  const [theme, setTheme] = useState<Theme>(lireTheme());
  const [, forcer] = useState(0);
  useEffect(() => surChangement(() => forcer(x => x + 1)), []);

  const [actuel, setActuel] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [msgMdp, setMsgMdp] = useState<{ ton: 'succes' | 'erreur'; texte: string } | null>(null);
  const [chargeMdp, setChargeMdp] = useState(false);

  function changerLangue(x: Langue) {
    i18n.changeLanguage(x);
    if (moi?.compte) supabase.rpc('xs_langue', { p_langue: x }).then(() => undefined);
  }

  async function changerMdp(e: FormEvent) {
    e.preventDefault();
    setMsgMdp(null);
    const r = reglesMdp(nouveau);
    if (!r.longueur || !r.chiffre) return setMsgMdp({ ton: 'erreur', texte: t('activer.mdp_faible') });
    const email = session?.user.email;
    if (!email) return;
    setChargeMdp(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password: actuel });
    if (error) {
      setChargeMdp(false);
      return setMsgMdp({ ton: 'erreur', texte: t('reglages.mdp_actuel_faux') });
    }
    const { error: e2 } = await supabase.auth.updateUser({ password: nouveau });
    setChargeMdp(false);
    if (e2) return setMsgMdp({ ton: 'erreur', texte: t('common.erreur') });
    setActuel('');
    setNouveau('');
    setMsgMdp({ ton: 'succes', texte: t('reglages.mdp_change') });
  }

  async function sortir() {
    await deconnecter();
    navigate('/connexion', { replace: true });
  }

  return (
    <Ecran titre={t('reglages.titre')} retour>
      <Carte titre={t('reglages.langue')}>
        <Segment<Langue> label={t('reglages.langue')} valeur={l} onChange={changerLangue}
          options={LANGUES.map(x => ({ valeur: x, texte: t(`common.langue_${x}`), lang: x }))} />
      </Carte>

      <Carte titre={t('reglages.theme')}>
        <Segment<Theme> label={t('reglages.theme')} valeur={theme} onChange={v => { setTheme(v); choisirTheme(v); }}
          options={[
            { valeur: 'system', texte: t('reglages.theme_system') },
            { valeur: 'dark', texte: t('reglages.theme_dark') },
            { valeur: 'light', texte: t('reglages.theme_light') }
          ]} />
      </Carte>

      <Carte titre={t('reglages.installer')}>
        {estInstallee() ? (
          <p className="texte-doux">{t('reglages.installee')}</p>
        ) : (
          <>
            <p className="texte-doux">{t('reglages.installer_texte')}</p>
            {installationPossible() ? <Bouton onClick={() => installer()}>{t('reglages.installer_bouton')}</Bouton> : null}
            {estIOS() ? <p className="texte-doux petit">{t('reglages.installer_ios')}</p> : null}
          </>
        )}
      </Carte>

      <Carte titre={t('reglages.mdp')}>
        <form className="pile" onSubmit={changerMdp} noValidate>
          <Champ label={t('reglages.mdp_actuel')} motDePasse autoComplete="current-password" value={actuel} onChange={e => setActuel(e.target.value)} />
          <Champ label={t('reglages.mdp_nouveau')} motDePasse autoComplete="new-password" value={nouveau} onChange={e => setNouveau(e.target.value)}
            aide={`${t('activer.regle_longueur')} · ${t('activer.regle_chiffre')}`} />
          {msgMdp ? <Message ton={msgMdp.ton}>{msgMdp.texte}</Message> : null}
          <Bouton type="submit" variante="secondaire" chargement={chargeMdp} disabled={!actuel || !nouveau}>{t('reglages.mdp_changer')}</Bouton>
        </form>
      </Carte>

      <CarteNotifications />

      <Link className="carte-lien" to={moi?.compte?.role === 'coach' ? '/coach/aide' : '/aide'}>
        <span className="carte-lien-texte"><b>❓ {t('aide.titre')}</b><small>{t('aide.lien_texte')}</small></span>
        <span className="lien-carte">›</span>
      </Link>

      <CarteMesDonnees />

      <Carte titre={t('reglages.confidentialite')}>
        {moi?.compte?.consentement_le ? (
          <p className="texte-doux">{t('reglages.consentement_le', { date: formatDate(moi.compte.consentement_le, l) })}</p>
        ) : null}
        <p className="texte-doux">{t('reglages.donnees_texte')}</p>
        <Link className="lien-carte" to="/confidentialite">{t('reglages.confidentialite_lien')}</Link>
      </Carte>

      <Bouton variante="danger" onClick={sortir}>{t('common.deconnexion')}</Bouton>
    </Ecran>
  );
}
