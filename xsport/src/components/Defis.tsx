import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatNombre } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { useDefis } from '../salle/donnees';
import { joursRestants, partDefi, trierDefis, type Defi } from '../salle/salle';
import { Carte, Pastille } from './ui';

/** Valeur d'un défi dans son unité : « 5 / 12 séances », « 320 / 600 min » */
export function useTexteDefi() {
  const { t } = useTranslation();
  const l = langueActuelle();
  return (d: Pick<Defi, 'metrique' | 'cible' | 'valeur'>, avecValeur = true) => {
    const n = (x: number) => formatNombre(x, l, 0);
    const cible = t(`salle.m_${d.metrique}`, { count: Number(d.cible), n: n(Number(d.cible)) });
    return avecValeur ? `${n(Number(d.valeur))} / ${cible}` : cible;
  };
}

export function EtatDefi({ d }: { d: Defi }) {
  const { t } = useTranslation();
  if (d.reussi_le) return <Pastille ton="ok">{t('salle.reussi')}</Pastille>;
  if (d.etat === 'a_venir') return <Pastille ton="neutre">{t('salle.a_venir')}</Pastille>;
  if (d.etat === 'termine') return <Pastille ton="neutre">{t('salle.termine')}</Pastille>;
  return <Pastille ton={d.participe ? 'attention' : 'neutre'}>{t('salle.jours_restants', { count: joursRestants(d.fin) })}</Pastille>;
}

/** « Ma progression » : défis de la salle */
export function CarteDefis() {
  const { t } = useTranslation();
  const { donnees } = useDefis();
  const texte = useTexteDefi();
  if (!donnees || !donnees.length) return null;
  return (
    <Carte titre={t('salle.defis')}>
      <div className="liste-cartes">
        {trierDefis(donnees).map(d => (
          <Link key={d.id} className="carte-lien carte-lien-col" to={`/motivation/defis/${d.id}`}>
            <span className="ligne-bouton">
              <span className="carte-lien-texte">
                <b>🎯 {d.titre}</b>
                <small>{d.participe ? texte(d) : texte(d, false)} · +{d.points} {t('motivation.pts')}</small>
              </span>
              <EtatDefi d={d} />
            </span>
            {d.participe && d.etat !== 'a_venir' ? <div className="barre barre-fine"><i style={{ width: `${partDefi(d) * 100}%` }} /></div> : null}
          </Link>
        ))}
      </div>
    </Carte>
  );
}
