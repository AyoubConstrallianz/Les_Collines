import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import fr from './fr';
import ar from './ar';
import en from './en';
import type { Langue } from '../lib/types';

export const LANGUES: Langue[] = ['fr', 'ar', 'en'];

function langueInitiale(): Langue {
  try {
    const l = localStorage.getItem('xs-lang');
    if (l === 'fr' || l === 'ar' || l === 'en') return l;
  } catch {
    /* stockage indisponible */
  }
  const n = (navigator.language || '').toLowerCase();
  if (n.startsWith('ar')) return 'ar';
  if (n.startsWith('en')) return 'en';
  return 'fr';
}

function appliquer(l: string) {
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
}

i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr }, ar: { translation: ar }, en: { translation: en } },
  lng: langueInitiale(),
  fallbackLng: 'fr',
  interpolation: { escapeValue: false }
});
appliquer(i18n.language);
i18n.on('languageChanged', l => {
  appliquer(l);
  try {
    localStorage.setItem('xs-lang', l);
  } catch {
    /* stockage indisponible */
  }
});

export const langueActuelle = (): Langue => (LANGUES.includes(i18n.language as Langue) ? (i18n.language as Langue) : 'fr');
export default i18n;
