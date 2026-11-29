import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { nomExercice } from '../exercices/catalogue';
import { useFavoris } from '../lib/donnees';
import { BoutonReglages } from '../components/BoutonReglages';
import { FiltresExercices, LigneExercice, OngletsEntrainement, useFiltreExercices } from '../components/Exercices';
import { Ecran } from '../components/ui';

/** Bibliothèque d'exercices : recherche, filtres, favoris */
export default function Exercices() {
  const { t } = useTranslation();
  const { donnees: favorisListe } = useFavoris();
  const favoris = useMemo(() => new Set(favorisListe || []), [favorisListe]);
  const f = useFiltreExercices(favoris);

  return (
    <Ecran titre={t('entrainement.titre')} actions={<BoutonReglages />}>
      <OngletsEntrainement />
      <FiltresExercices f={f} avecFavoris />
      <p className="texte-doux petit">{t('entrainement.nb_exercices', { count: f.liste.length })}</p>
      <div className="liste-exo">
        {f.liste.map(e => (
          <LigneExercice key={e.id} e={e} nom={nomExercice(f.textes, e.id)} favori={favoris.has(e.id)} lien={`/entrainement/exercices/${e.id}`} />
        ))}
        {!f.liste.length ? <p className="texte-doux">{f.seulFavoris ? t('entrainement.aucun_favori') : t('entrainement.aucun_exercice')}</p> : null}
      </div>
    </Ecran>
  );
}
