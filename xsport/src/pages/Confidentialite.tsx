import { useTranslation } from 'react-i18next';
import { Ecran } from '../components/ui';

const SECTIONS = ['qui', 'quoi', 'pourquoi', 'qui_voit', 'ou', 'duree', 'droits', 'sante'];

export default function Confidentialite() {
  const { t } = useTranslation();
  return (
    <Ecran titre={t('confidentialite.titre')} retour>
      <article className="texte-long">
        {SECTIONS.map(s => (
          <section key={s}>
            <h2>{t(`confidentialite.p_${s}_t`)}</h2>
            <p>{t(`confidentialite.p_${s}`)}</p>
          </section>
        ))}
      </article>
    </Ecran>
  );
}
