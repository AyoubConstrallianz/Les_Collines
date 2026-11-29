import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { enregistrerReglages, useAlimentsPerso } from '../nutrition/donnees';
import { useObjectifs } from '../nutrition/hooks';
import { estErreurReseau } from '../lib/donnees';
import { formatNombre, lireNombre } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { Bouton, Carte, Champ, Coche, Ecran, Message } from '../components/ui';

type Cle = 'kcal' | 'proteines' | 'glucides' | 'lipides' | 'eau_verres';
const BORNES: Record<Cle, [number, number]> = { kcal: [800, 6000], proteines: [10, 400], glucides: [10, 900], lipides: [10, 300], eau_verres: [1, 30] };

/** Objectifs du jour : estimation expliquée, valeurs personnalisables, mode Ramadan, sources */
export default function ObjectifsNutrition() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { estimes, objectifs, reglages, charger } = useObjectifs();
  const { donnees: perso } = useAlimentsPerso();
  const s = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v));
  const [saisie, setSaisie] = useState<Record<Cle, string> | null>(null);
  const [ramadan, setRamadan] = useState<boolean | null>(null);
  const [erreurs, setErreurs] = useState<Partial<Record<Cle, string>>>({});
  const [message, setMessage] = useState<{ ton: 'succes' | 'erreur'; texte: string } | null>(null);
  const [charge, setCharge] = useState(false);

  const valeurs: Record<Cle, string> = saisie ?? {
    kcal: s(reglages?.kcal), proteines: s(reglages?.proteines), glucides: s(reglages?.glucides), lipides: s(reglages?.lipides), eau_verres: s(reglages?.eau_verres)
  };
  const modeRamadan = ramadan ?? !!reglages?.ramadan;
  const maj = (k: Cle) => (e: { target: { value: string } }) => setSaisie({ ...valeurs, [k]: e.target.value });

  async function enregistrer(auto = false) {
    setMessage(null);
    const err: Partial<Record<Cle, string>> = {};
    const v: Partial<Record<Cle, number | null>> = {};
    for (const k of Object.keys(BORNES) as Cle[]) {
      const n = auto ? null : lireNombre(valeurs[k]);
      const [min, max] = BORNES[k];
      if (n !== null && (isNaN(n) || n < min || n > max)) err[k] = t('progres.erreur_mesure', { min, max });
      v[k] = n === null || isNaN(n) ? null : Math.round(n);
    }
    setErreurs(err);
    if (Object.keys(err).length) return;
    setCharge(true);
    try {
      await enregistrerReglages({ kcal: v.kcal ?? null, proteines: v.proteines ?? null, glucides: v.glucides ?? null, lipides: v.lipides ?? null, eau_verres: v.eau_verres ?? null, ramadan: modeRamadan });
      await charger();
      setSaisie(null);
      setMessage({ ton: 'succes', texte: auto ? t('nutrition.auto_remis') : t('nutrition.objectifs_ok') });
    } catch (e) {
      setMessage({ ton: 'erreur', texte: estErreurReseau(e) ? t('common.erreur_reseau') : t('common.erreur') });
    } finally {
      setCharge(false);
    }
  }

  const ph = (k: Cle) => (estimes ? String(estimes[k]) : '');

  return (
    <Ecran retour titre={t('nutrition.objectifs')}>
      {objectifs ? (
        <Carte titre={t('nutrition.vos_objectifs')}>
          <div className="chiffres chiffres-4">
            <div><span>{t('nutrition.kcal')}</span><b>{formatNombre(objectifs.kcal, l, 0)}</b></div>
            <div><span>{t('nutrition.p_court')}</span><b>{objectifs.proteines} {t('nutrition.g')}</b></div>
            <div><span>{t('nutrition.g_court')}</span><b>{objectifs.glucides} {t('nutrition.g')}</b></div>
            <div><span>{t('nutrition.l_court')}</span><b>{objectifs.lipides} {t('nutrition.g')}</b></div>
          </div>
          <p className="texte-doux petit">{t('nutrition.eau_objectif', { count: objectifs.eau_verres })}</p>
        </Carte>
      ) : null}

      <Carte titre={t('nutrition.comment_calcule')}>
        {estimes ? <p className="texte-doux">{t('nutrition.explication')}</p> : <p className="texte-doux">{t('nutrition.profil_incomplet')}</p>}
        {!estimes ? <Link className="btn btn-principal" to="/profil?modifier=1"><span>{t('accueil.completer_bouton')}</span></Link> : null}
      </Carte>

      <Carte titre={t('nutrition.personnaliser')}>
        <p className="texte-doux petit">{t('nutrition.personnaliser_aide')}</p>
        <div className="grille-champs grille-mesures">
          <Champ label={t('nutrition.calories')} inputMode="numeric" suffixe="kcal" value={valeurs.kcal} placeholder={ph('kcal')} onChange={maj('kcal')} erreur={erreurs.kcal} />
          <Champ label={t('nutrition.proteines')} inputMode="numeric" suffixe="g" value={valeurs.proteines} placeholder={ph('proteines')} onChange={maj('proteines')} erreur={erreurs.proteines} />
          <Champ label={t('nutrition.glucides')} inputMode="numeric" suffixe="g" value={valeurs.glucides} placeholder={ph('glucides')} onChange={maj('glucides')} erreur={erreurs.glucides} />
          <Champ label={t('nutrition.lipides')} inputMode="numeric" suffixe="g" value={valeurs.lipides} placeholder={ph('lipides')} onChange={maj('lipides')} erreur={erreurs.lipides} />
          <Champ label={t('nutrition.eau_verres')} inputMode="numeric" value={valeurs.eau_verres} placeholder={ph('eau_verres')} onChange={maj('eau_verres')} erreur={erreurs.eau_verres} />
        </div>
        <Coche coche={modeRamadan} onChange={setRamadan}>{t('nutrition.mode_ramadan')}</Coche>
        {message ? <Message ton={message.ton}>{message.texte}</Message> : null}
        <Bouton chargement={charge} onClick={() => enregistrer(false)}>{t('common.enregistrer')}</Bouton>
        {reglages && (reglages.kcal || reglages.proteines || reglages.glucides || reglages.lipides || reglages.eau_verres) ? (
          <Bouton variante="lien" onClick={() => enregistrer(true)}>{t('nutrition.revenir_auto')}</Bouton>
        ) : null}
      </Carte>

      <Carte titre={t('nutrition.mes_aliments')} action={<Link className="lien-carte" to="/nutrition/aliment">{t('entrainement.creer')}</Link>}>
        {perso?.length ? (
          <ul className="liste-mesures">
            {perso.map(a => (
              <li key={a.id}>
                <Link className="ligne-mesure ligne-mesure-detail" to={`/nutrition/aliment?id=${a.id}`}>
                  <span className="ligne-date"><b>{a.nom}</b></span>
                  <span className="texte-doux petit">{t('nutrition.pour_100', { kcal: formatNombre(a.kcal, l, 0) })}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="texte-doux">{t('nutrition.aucun_perso')}</p>}
      </Carte>

      <p className="texte-doux petit">{t('nutrition.avertissement')}</p>
      <p className="texte-doux petit">{t('nutrition.source_detail')}</p>
    </Ecran>
  );
}
