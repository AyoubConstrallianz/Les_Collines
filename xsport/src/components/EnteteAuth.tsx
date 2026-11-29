import { useTranslation } from 'react-i18next';
import { LANGUES, langueActuelle } from '../i18n';
import type { Langue } from '../lib/types';
import { Wordmark } from './Logo';

const COURT: Record<Langue, string> = { fr: 'FR', ar: 'ع', en: 'EN' };

/** En-tête des écrans sans connexion : logo + choix rapide de la langue */
export function EnteteAuth() {
  const { i18n } = useTranslation();
  const l = langueActuelle();
  return (
    <header className="entete-auth">
      <Wordmark className="logo-petit" />
      <div className="langues-mini" role="group" aria-label="Langue">
        {LANGUES.map(x => (
          <button key={x} type="button" aria-pressed={l === x} lang={x} onClick={() => i18n.changeLanguage(x)}>{COURT[x]}</button>
        ))}
      </div>
    </header>
  );
}
