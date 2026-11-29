import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { sauverAlimentPerso, supprimerAlimentPerso, useAlimentsPerso } from '../nutrition/donnees';
import type { AlimentPerso as TAliment } from '../nutrition/types';
import { estErreurReseau } from '../lib/donnees';
import { lireNombre } from '../lib/utils';
import { Bouton, Carte, Champ, Ecran, Message } from '../components/ui';

type Saisie = Record<'nom' | 'kcal' | 'proteines' | 'glucides' | 'lipides' | 'fibres' | 'portion_g', string>;
const CHAMPS = ['kcal', 'proteines', 'glucides', 'lipides', 'fibres'] as const;

/** Créer ou modifier un aliment personnel (valeurs pour 100 g, lues sur l'étiquette) */
export default function AlimentPerso() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { donnees, charger } = useAlimentsPerso();
  const existant = donnees?.find(a => a.id === params.get('id'));
  if (params.get('id') && !donnees) return <Ecran retour><p className="texte-doux">{t('common.chargement')}</p></Ecran>;
  return <Formulaire key={existant?.id ?? 'nouveau'} existant={existant} onFini={async () => { await charger(); navigate(-1); }} />;
}

function Formulaire({ existant, onFini }: { existant?: TAliment; onFini: () => Promise<void> }) {
  const { t } = useTranslation();
  const s = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v));
  const [saisie, setSaisie] = useState<Saisie>({
    nom: existant?.nom ?? '', kcal: s(existant?.kcal), proteines: s(existant?.proteines), glucides: s(existant?.glucides),
    lipides: s(existant?.lipides), fibres: s(existant?.fibres), portion_g: s(existant?.portion_g)
  });
  const [erreurs, setErreurs] = useState<Partial<Record<keyof Saisie, string>>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [charge, setCharge] = useState(false);
  const [confirmer, setConfirmer] = useState(false);
  const maj = (k: keyof Saisie) => (e: { target: { value: string } }) => setSaisie({ ...saisie, [k]: e.target.value });

  async function enregistrer(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const err: Partial<Record<keyof Saisie, string>> = {};
    if (!saisie.nom.trim()) err.nom = t('nutrition.erreur_nom');
    const v: Record<string, number> = {};
    for (const k of CHAMPS) {
      const n = lireNombre(saisie[k]);
      const max = k === 'kcal' ? 950 : 100;
      if (k === 'kcal' && n === null) err.kcal = t('nutrition.erreur_kcal');
      else if (n !== null && (isNaN(n) || n < 0 || n > max)) err[k] = t('nutrition.erreur_valeur', { max });
      v[k] = n === null || isNaN(n) ? 0 : n;
    }
    const portion = lireNombre(saisie.portion_g);
    if (portion !== null && (isNaN(portion) || portion < 1 || portion > 3000)) err.portion_g = t('nutrition.erreur_quantite');
    if (!err.kcal && v.proteines + v.glucides + v.lipides + v.fibres > 100) err.glucides = t('nutrition.erreur_total');
    setErreurs(err);
    if (Object.keys(err).length) return;
    setCharge(true);
    try {
      await sauverAlimentPerso({ id: existant?.id, nom: saisie.nom.trim().slice(0, 80), kcal: v.kcal, proteines: v.proteines, glucides: v.glucides, lipides: v.lipides, fibres: v.fibres, portion_g: portion });
      await onFini();
    } catch (er) {
      setMessage(estErreurReseau(er) ? t('common.erreur_reseau') : t('common.erreur'));
      setCharge(false);
    }
  }

  async function supprimer() {
    if (!existant) return;
    setCharge(true);
    try {
      await supprimerAlimentPerso(existant.id);
      await onFini();
    } catch (er) {
      setMessage(estErreurReseau(er) ? t('common.erreur_reseau') : t('common.erreur'));
      setCharge(false);
    }
  }

  return (
    <Ecran retour titre={existant ? t('nutrition.modifier_aliment') : t('nutrition.creer_aliment')}>
      <p className="texte-doux">{t('nutrition.perso_aide')}</p>
      <form className="pile" onSubmit={enregistrer} noValidate>
        <Champ label={t('nutrition.nom_aliment')} value={saisie.nom} maxLength={80} onChange={maj('nom')} erreur={erreurs.nom} placeholder={t('nutrition.nom_exemple')} />
        <Carte titre={t('nutrition.pour_100g')}>
          <div className="grille-champs grille-mesures">
            <Champ label={t('nutrition.calories')} inputMode="decimal" suffixe="kcal" value={saisie.kcal} onChange={maj('kcal')} erreur={erreurs.kcal} />
            <Champ label={t('nutrition.proteines')} inputMode="decimal" suffixe="g" value={saisie.proteines} onChange={maj('proteines')} erreur={erreurs.proteines} />
            <Champ label={t('nutrition.glucides')} inputMode="decimal" suffixe="g" value={saisie.glucides} onChange={maj('glucides')} erreur={erreurs.glucides} />
            <Champ label={t('nutrition.lipides')} inputMode="decimal" suffixe="g" value={saisie.lipides} onChange={maj('lipides')} erreur={erreurs.lipides} />
            <Champ label={t('nutrition.fibres')} inputMode="decimal" suffixe="g" value={saisie.fibres} onChange={maj('fibres')} erreur={erreurs.fibres} />
          </div>
        </Carte>
        <Champ label={t('nutrition.portion_habituelle')} inputMode="decimal" suffixe="g" value={saisie.portion_g} onChange={maj('portion_g')} erreur={erreurs.portion_g} aide={t('nutrition.portion_aide')} />
        {message ? <Message ton="erreur">{message}</Message> : null}
        <Bouton type="submit" chargement={charge}>{t('common.enregistrer')}</Bouton>
      </form>
      {existant ? (
        confirmer ? (
          <div className="confirmer">
            <span>{t('nutrition.confirmer_suppr_aliment')}</span>
            <div className="rangee-boutons">
              <Bouton variante="secondaire" onClick={() => setConfirmer(false)}>{t('common.annuler')}</Bouton>
              <Bouton variante="danger" chargement={charge} onClick={supprimer}>{t('progres.confirmer_suppr')}</Bouton>
            </div>
          </div>
        ) : (
          <Bouton variante="lien" onClick={() => setConfirmer(true)}>{t('nutrition.supprimer_aliment')}</Bouton>
        )
      ) : null}
    </Ecran>
  );
}
