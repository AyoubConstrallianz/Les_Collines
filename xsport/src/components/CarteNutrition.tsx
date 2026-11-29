import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useEau, useJournal } from '../nutrition/donnees';
import { totaux } from '../nutrition/calculs';
import { useObjectifs } from '../nutrition/hooks';
import { aujourdhuiIso } from '../lib/progres';
import { ResumeJour } from './Nutrition';
import { Carte } from './ui';

/** Tableau de bord : calories et macros du jour */
export function CarteNutrition() {
  const { t } = useTranslation();
  const auj = aujourdhuiIso();
  const { donnees } = useJournal(auj);
  const { donnees: eau } = useEau(auj);
  const { objectifs } = useObjectifs();
  if (!objectifs) return null;
  const tot = totaux((donnees || []).filter(x => x.date === auj));
  return (
    <Carte titre={t('nav.nutrition')} action={<Link className="lien-carte" to="/nutrition">{t('accueil.voir_tout')}</Link>}>
      <ResumeJour t={tot} o={objectifs} compact />
      <div className="rangee">
        <Link className="btn btn-secondaire btn-petit" to="/nutrition/ajouter"><span>+ {t('nutrition.ajouter_repas')}</span></Link>
        <span className="texte-doux petit repos-info">💧 {t('nutrition.verres', { count: eau?.[auj] ?? 0 })} / {objectifs.eau_verres}</span>
      </div>
    </Carte>
  );
}
