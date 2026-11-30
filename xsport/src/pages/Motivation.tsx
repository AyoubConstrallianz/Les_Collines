import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { estErreurReseau } from '../lib/donnees';
import { formatDate, formatNombre, lireNombre } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { majObjectifsSemaine, useCatalogueBadges, useProgression } from '../motivation/donnees';
import { CarteDefis } from '../components/Defis';
import { defiDuMois, etatBadges, iconeBadge, niveauDe, objectifsSemaine, type Progression } from '../motivation/niveaux';
import { Bouton, Carte, Champ, Ecran, Message } from '../components/ui';

/** Ma progression : niveau, objectifs de la semaine, séries, défi du mois, badges, classement */
export default function Motivation() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { donnees: p, erreur, charger } = useProgression();
  const { donnees: catalogue } = useCatalogueBadges();
  const [edition, setEdition] = useState(false);
  const [choisi, setChoisi] = useState<string | null>(null);

  if (!p) {
    return (
      <Ecran retour titre={t('motivation.titre')}>
        {erreur ? <Message ton="erreur">{estErreurReseau(erreur) ? t('common.erreur_reseau') : t('common.erreur')}</Message> : <p className="texte-doux">{t('common.chargement')}</p>}
      </Ecran>
    );
  }

  const niv = niveauDe(p.points);
  const badges = etatBadges(catalogue || [], p);
  const obtenus = badges.filter(b => b.obtenu).length;
  const defi = defiDuMois(p);
  const detail = badges.find(b => b.id === choisi);

  return (
    <Ecran retour titre={t('motivation.titre')}>
      <Carte className="carte-niveau">
        <div className="niveau-tete">
          <span className="niveau-medaille" style={{ background: niv.actuel.couleur }} aria-hidden="true">★</span>
          <div>
            <span className="texte-doux petit">{t('motivation.niveau')}</span>
            <div className="abo-formule">{t(`motivation.n_${niv.actuel.id}`)}</div>
          </div>
          <div className="niveau-points">
            <b>{formatNombre(p.points, l, 0)}</b>
            <span className="texte-doux petit">{t('motivation.points')}</span>
          </div>
        </div>
        <div className="barre"><i style={{ width: `${niv.part * 100}%`, background: niv.suivant?.couleur ?? niv.actuel.couleur }} /></div>
        <p className="texte-doux petit">
          {niv.suivant ? t('motivation.reste_niveau', { n: formatNombre(niv.reste, l, 0), niveau: t(`motivation.n_${niv.suivant.id}`) }) : t('motivation.niveau_max')}
          {' · '}{t('motivation.points_mois', { n: formatNombre(p.points_mois, l, 0) })}
        </p>
      </Carte>

      <Carte titre={t('motivation.semaine')} action={<button type="button" className="lien-carte" onClick={() => setEdition(!edition)}>{edition ? t('common.annuler') : t('common.modifier')}</button>}>
        {edition ? (
          <EditionObjectifs p={p} onFini={async () => { await charger(); setEdition(false); }} />
        ) : (
          <div className="objectifs-semaine">
            {objectifsSemaine(p).map(([cle, fait, cible]) => (
              <div key={cle} className={`objectif-semaine ${fait >= cible ? 'atteint' : ''}`}>
                <div className="nutriment-tete">
                  <span>{t(`motivation.o_${cle}`)}</span>
                  <b>{formatNombre(fait, l, 0)} <small>/ {formatNombre(cible, l, 0)}{cle === 'cardio_min' ? ' min' : ''}</small>{fait >= cible ? ' ✓' : ''}</b>
                </div>
                <div className="barre"><i style={{ width: `${Math.min(100, (fait / cible) * 100)}%` }} /></div>
              </div>
            ))}
            {p.objectifs.coach ? <p className="texte-doux petit">{t('messages.objectifs_coach', { prenom: p.objectifs.coach })}</p> : null}
          </div>
        )}
      </Carte>

      <div className="series-tuiles">
        <div className="tuile">
          <span className="tuile-icone" aria-hidden="true">🔥</span>
          <b>{p.stats.semaines_actuelle ?? 0}</b>
          <span>{t('motivation.semaines_affilee', { count: Number(p.stats.semaines_actuelle ?? 0) })}</span>
          <small className="texte-doux">{t('motivation.record_serie', { n: p.stats.semaines_max ?? 0 })}</small>
        </div>
        <div className="tuile">
          <span className="tuile-icone" aria-hidden="true">🥗</span>
          <b>{p.stats.nutrition_jours_actuelle ?? 0}</b>
          <span>{t('motivation.jours_affilee', { count: Number(p.stats.nutrition_jours_actuelle ?? 0) })}</span>
          <small className="texte-doux">{t('motivation.record_serie', { n: p.stats.nutrition_jours_max ?? 0 })}</small>
        </div>
      </div>

      <Carte titre={t('motivation.defi_mois')} className={defi.reussi ? 'carte-accent' : ''}>
        <div className="abo-formule">{t('motivation.defi_texte', { n: defi.cible })}</div>
        <div className="barre"><i style={{ width: `${defi.part * 100}%` }} /></div>
        <p className="texte-doux petit">{defi.reussi ? t('motivation.defi_reussi') : t('motivation.defi_progres', { fait: defi.fait, cible: defi.cible })}</p>
      </Carte>

      <CarteDefis />

      <Carte titre={t('motivation.badges')} action={<span className="texte-doux petit">{obtenus} / {badges.length}</span>}>
        <div className="grille-badges">
          {badges.map(b => (
            <button key={b.id} type="button" className={`badge ${b.obtenu ? 'badge-obtenu' : ''}`} onClick={() => setChoisi(b.id)} aria-label={t(`motivation.b_${b.id}`)}>
              <span className="badge-icone" aria-hidden="true">{iconeBadge(b.id)}</span>
              <span className="badge-nom">{t(`motivation.b_${b.id}`)}</span>
              {!b.obtenu ? <span className="badge-barre"><i style={{ width: `${b.part * 100}%` }} /></span> : null}
            </button>
          ))}
        </div>
        {detail ? (
          <div className="badge-detail" role="status">
            <span className="badge-icone" aria-hidden="true">{iconeBadge(detail.id)}</span>
            <div>
              <b>{t(`motivation.b_${detail.id}`)}</b>
              <p className="texte-doux petit">{t(`motivation.m_${detail.metrique}`, { count: detail.seuil, n: formatNombre(detail.seuil, l) })} · +{detail.points} {t('motivation.points')}</p>
              <p className="petit">
                {detail.obtenu
                  ? t('motivation.obtenu_le', { date: formatDate(detail.obtenu.obtenu_le, l) })
                  : t('motivation.progression', { fait: formatNombre(Math.min(detail.valeur, detail.seuil), l), seuil: formatNombre(detail.seuil, l) })}
              </p>
            </div>
          </div>
        ) : <p className="texte-doux petit">{t('motivation.toucher_badge')}</p>}
      </Carte>

      <Carte titre={t('motivation.classement')}>
        <p className="texte-doux">{p.classement ? t('motivation.classement_actif') : t('motivation.classement_texte')}</p>
        <Link className={`btn ${p.classement ? 'btn-secondaire' : 'btn-principal'}`} to="/motivation/classement">
          <span>{p.classement ? t('motivation.voir_classement') : t('motivation.decouvrir_classement')}</span>
        </Link>
      </Carte>

      <Carte titre={t('motivation.gagner_points')}>
        <ul className="points">
          <li>{t('motivation.pts_seance')}</li>
          <li>{t('motivation.pts_record')}</li>
          <li>{t('motivation.pts_activite')}</li>
          <li>{t('motivation.pts_repas')}</li>
          <li>{t('motivation.pts_pesee')}</li>
          <li>{t('motivation.pts_badge')}</li>
        </ul>
      </Carte>
    </Ecran>
  );
}

type Cle = 'seances' | 'cardio_min' | 'jours_nutrition' | 'jours_eau';
const BORNES: Record<Cle, [number, number]> = { seances: [1, 14], cardio_min: [10, 2000], jours_nutrition: [1, 7], jours_eau: [1, 7] };

export function EditionObjectifs({ p, onFini, sauver }: { p: Progression; onFini: () => Promise<void>; sauver?: (o: Partial<Record<Cle, number | null>>) => Promise<void> }) {
  const { t } = useTranslation();
  const [v, setV] = useState<Record<Cle, string>>({
    seances: String(p.objectifs.seances), cardio_min: String(p.objectifs.cardio_min),
    jours_nutrition: String(p.objectifs.jours_nutrition), jours_eau: String(p.objectifs.jours_eau)
  });
  const [erreurs, setErreurs] = useState<Partial<Record<Cle, string>>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [charge, setCharge] = useState(false);

  async function enregistrer(auto: boolean) {
    const err: Partial<Record<Cle, string>> = {};
    const o: Partial<Record<Cle, number | null>> = {};
    for (const k of Object.keys(BORNES) as Cle[]) {
      const n = auto ? null : lireNombre(v[k]);
      const [min, max] = BORNES[k];
      if (n !== null && (isNaN(n) || n < min || n > max)) err[k] = t('progres.erreur_mesure', { min, max });
      o[k] = n === null || isNaN(n) ? null : Math.round(n);
    }
    setErreurs(err);
    if (Object.keys(err).length) return;
    setCharge(true);
    try {
      await (sauver ?? majObjectifsSemaine)(o);
      await onFini();
    } catch (e) {
      setMessage(estErreurReseau(e) ? t('common.erreur_reseau') : t('common.erreur'));
      setCharge(false);
    }
  }

  return (
    <div className="pile">
      <div className="grille-champs grille-2">
        {(Object.keys(BORNES) as Cle[]).map(k => (
          <Champ key={k} label={t(`motivation.o_${k}`)} inputMode="numeric" suffixe={k === 'cardio_min' ? 'min' : undefined}
            value={v[k]} onChange={e => setV({ ...v, [k]: e.target.value })} erreur={erreurs[k]} />
        ))}
      </div>
      <p className="texte-doux petit">{t('motivation.objectifs_aide')}</p>
      {message ? <Message ton="erreur">{message}</Message> : null}
      <Bouton chargement={charge} onClick={() => enregistrer(false)}>{t('common.enregistrer')}</Bouton>
      {p.objectifs.personnalises ? <Bouton variante="lien" onClick={() => enregistrer(true)}>{t('nutrition.revenir_auto')}</Bouton> : null}
    </div>
  );
}
