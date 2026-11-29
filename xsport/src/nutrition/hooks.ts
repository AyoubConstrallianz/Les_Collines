import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { ageDepuis, formatNombre, normSexe } from '../lib/utils';
import { num } from '../lib/progres';
import { langueActuelle } from '../i18n';
import { objectifsEstimes, objectifsFinaux } from './calculs';
import { useReglagesNutrition } from './donnees';
import type { LigneRepas, Repas } from './types';

/** Objectifs du jour : estimation d'après le profil, remplacée par les valeurs choisies par l'adhérent */
export function useObjectifs() {
  const { moi } = useSession();
  const { donnees: reglages, charger } = useReglagesNutrition();
  const p = moi?.profil;
  const c = moi?.client;
  const estimes = useMemo(() => objectifsEstimes({
    sexe: p?.sexe ?? normSexe(c?.sexe),
    poids: num(p?.poids_actuel),
    taille: num(p?.taille_cm),
    age: ageDepuis(p?.date_naissance ?? c?.date_naissance),
    objectif: p?.objectif ?? null,
    niveau: p?.niveau ?? null
  }), [p, c]);
  return { estimes, objectifs: objectifsFinaux(estimes, reglages), reglages, ramadan: !!reglages?.ramadan, charger };
}

/** Nom d'un repas selon le mode (Ramadan : Ftour, Dîner, Shour, Collation) */
export function useNomRepas(ramadan: boolean) {
  const { t } = useTranslation();
  return (r: Repas) => t(`nutrition.${ramadan ? 'ram_' : 'r_'}${r}`);
}

/** Quantité en texte : « 2 msemen », « 1 bol », « 150 g » */
export function useQuantite() {
  const { t } = useTranslation();
  const l = langueActuelle();
  return (q: Pick<LigneRepas, 'quantite_g' | 'portion' | 'nb'>) => {
    if (q.portion && q.nb) return `${formatNombre(q.nb, l)} × ${t(`nutrition.u_${q.portion}`)} (${formatNombre(q.quantite_g, l, 0)} ${t('nutrition.g')})`;
    return `${formatNombre(q.quantite_g, l, 0)} ${t('nutrition.g')}`;
  };
}
