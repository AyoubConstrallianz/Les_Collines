import { useTranslation } from 'react-i18next';
import type { Objectifs, Totaux } from '../nutrition/types';
import { formatNombre } from '../lib/utils';
import { langueActuelle } from '../i18n';

/** Barre de progression d'un nutriment */
export function BarreNutriment({ libelle, valeur, objectif, unite, classe = '' }: { libelle: string; valeur: number; objectif: number; unite: string; classe?: string }) {
  const l = langueActuelle();
  const part = objectif > 0 ? valeur / objectif : 0;
  return (
    <div className={`nutriment ${classe}`}>
      <div className="nutriment-tete">
        <span>{libelle}</span>
        <b>{formatNombre(valeur, l, 0)} <small>/ {formatNombre(objectif, l, 0)} {unite}</small></b>
      </div>
      <div className={`barre ${part > 1.1 ? 'barre-depasse' : ''}`}><i style={{ width: `${Math.min(100, part * 100)}%` }} /></div>
    </div>
  );
}

/** Résumé calories + macros (journal et accueil) */
export function ResumeJour({ t: tot, o, compact }: { t: Totaux; o: Objectifs; compact?: boolean }) {
  const { t } = useTranslation();
  const l = langueActuelle();
  const reste = o.kcal - tot.kcal;
  return (
    <div className="resume-jour">
      <div className="resume-kcal">
        <div className="grand-chiffre"><b>{formatNombre(tot.kcal, l, 0)}</b><span>/ {formatNombre(o.kcal, l, 0)} {t('nutrition.kcal')}</span></div>
        <span className={reste < 0 ? 'texte-alerte petit' : 'texte-doux petit'}>
          {reste >= 0 ? t('nutrition.reste', { n: formatNombre(reste, l, 0) }) : t('nutrition.depasse', { n: formatNombre(-reste, l, 0) })}
        </span>
      </div>
      <div className={`barre barre-kcal ${reste < -o.kcal * 0.1 ? 'barre-depasse' : ''}`}><i style={{ width: `${Math.min(100, (tot.kcal / o.kcal) * 100)}%` }} /></div>
      {!compact || o.proteines ? (
        <div className="nutriments">
          <BarreNutriment classe="n-p" libelle={t('nutrition.proteines')} valeur={tot.proteines} objectif={o.proteines} unite={t('nutrition.g')} />
          <BarreNutriment classe="n-g" libelle={t('nutrition.glucides')} valeur={tot.glucides} objectif={o.glucides} unite={t('nutrition.g')} />
          <BarreNutriment classe="n-l" libelle={t('nutrition.lipides')} valeur={tot.lipides} objectif={o.lipides} unite={t('nutrition.g')} />
        </div>
      ) : null}
    </div>
  );
}

