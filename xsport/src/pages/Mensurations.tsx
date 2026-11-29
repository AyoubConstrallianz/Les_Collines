import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { enregistrerMensurations, estErreurReseau, supprimerMensuration, useMensurations } from '../lib/donnees';
import {
  aujourdhuiIso, comparer, dernieresValeurs, MESURES, num, serie, signe, trierParDate, type Mensuration, type Mesure
} from '../lib/progres';
import { formatDate, formatNombre, lireNombre } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { Courbe } from '../components/Courbe';
import { OngletsProgres, SupprimerLigne } from '../components/OngletsProgres';
import { BoutonReglages } from '../components/BoutonReglages';
import { Bouton, Carte, Champ, Choix, Ecran, Message } from '../components/ui';

type Saisie = Record<Mesure, string>;
const VIDE = Object.fromEntries(MESURES.map(m => [m, ''])) as Saisie;
const limites = (m: Mesure) => (m === 'masse_grasse' ? [3, 70] : [10, 250]);

export default function Mensurations() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { donnees, erreur, charger } = useMensurations();
  const [saisie, setSaisie] = useState<Saisie>(VIDE);
  const [date, setDate] = useState(aujourdhuiIso());
  const [erreurs, setErreurs] = useState<Partial<Record<Mesure, string>>>({});
  const [message, setMessage] = useState<{ ton: 'succes' | 'erreur'; texte: string } | null>(null);
  const [charge, setCharge] = useState(false);
  const [mesureCourbe, setMesureCourbe] = useState<Mesure | ''>('');
  const [idAvant, setIdAvant] = useState<number | null>(null);
  const [idApres, setIdApres] = useState<number | null>(null);
  const formulaire = useRef<HTMLFormElement>(null);

  const liste = useMemo(() => trierParDate(donnees || []), [donnees]);
  const dernieres = dernieresValeurs(liste);
  const unite = (m: Mesure) => (m === 'masse_grasse' ? '%' : t('profil.unite_cm'));
  const f = (n: number) => formatNombre(n, l);
  const mesuresPrises = MESURES.filter(m => dernieres[m]);
  const choixCourbe: Mesure | null = mesureCourbe && dernieres[mesureCourbe] ? mesureCourbe : mesuresPrises[0] ?? null;
  const avant = liste.find(m => m.id === idAvant) ?? liste[0];
  const apres = liste.find(m => m.id === idApres) ?? liste[liste.length - 1];
  const ecarts = liste.length >= 2 && avant && apres && avant.id !== apres.id ? comparer(avant, apres) : [];

  async function enregistrer(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const err: Partial<Record<Mesure, string>> = {};
    const valeurs: Partial<Record<Mesure, number | null>> = {};
    for (const m of MESURES) {
      const v = lireNombre(saisie[m]);
      const [min, max] = limites(m);
      if (v !== null && (isNaN(v) || v < min || v > max)) err[m] = t('progres.erreur_mesure', { min, max });
      valeurs[m] = v === null || isNaN(v) ? null : v;
    }
    setErreurs(err);
    if (Object.keys(err).length) return;
    if (!Object.values(valeurs).some(v => v !== null)) return setMessage({ ton: 'erreur', texte: t('progres.erreur_vide') });
    if (!date || date > aujourdhuiIso()) return setMessage({ ton: 'erreur', texte: t('progres.erreur_date') });
    setCharge(true);
    try {
      await enregistrerMensurations(date, valeurs);
      await charger();
      setSaisie(VIDE);
      setDate(aujourdhuiIso());
      setIdAvant(null);
      setIdApres(null);
      setMessage({ ton: 'succes', texte: t('progres.mensurations_ok') });
    } catch (er) {
      setMessage({ ton: 'erreur', texte: estErreurReseau(er) ? t('common.erreur_reseau') : t('common.erreur') });
    } finally {
      setCharge(false);
    }
  }

  function corriger(m: Mensuration) {
    setDate(m.date);
    setSaisie(Object.fromEntries(MESURES.map(k => {
      const v = num(m[k]);
      return [k, v === null ? '' : String(v).replace('.', l === 'en' ? '.' : ',')];
    })) as Saisie);
    setErreurs({});
    setMessage(null);
    formulaire.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function supprimer(id: number) {
    setMessage(null);
    try {
      await supprimerMensuration(id);
      setIdAvant(null);
      setIdApres(null);
      await charger();
    } catch (er) {
      setMessage({ ton: 'erreur', texte: estErreurReseau(er) ? t('common.erreur_reseau') : t('common.erreur') });
    }
  }

  const optionsDates = liste.map(m => ({ valeur: String(m.id), texte: formatDate(m.date, l) }));

  return (
    <Ecran titre={t('progres.titre')} actions={<BoutonReglages />}>
      <OngletsProgres />

      {mesuresPrises.length ? (
        <Carte titre={t('progres.dernieres_mesures')}>
          <dl className="valeurs valeurs-3">
            {mesuresPrises.map(m => (
              <div key={m}>
                <dt>{t(`progres.m_${m}`)}</dt>
                <dd>{f(dernieres[m]!.valeur)} {unite(m)}</dd>
              </div>
            ))}
          </dl>
        </Carte>
      ) : null}

      <Carte titre={t('progres.ajouter_mensurations')}>
        <form className="pile" onSubmit={enregistrer} noValidate ref={formulaire}>
          <Champ label={t('progres.date')} type="date" value={date} max={aujourdhuiIso()} onChange={e => setDate(e.target.value)} />
          <div className="grille-champs grille-mesures">
            {MESURES.map(m => (
              <Champ key={m} label={t(`progres.m_${m}`)} inputMode="decimal" suffixe={unite(m)} value={saisie[m]}
                onChange={e => setSaisie({ ...saisie, [m]: e.target.value })} erreur={erreurs[m]}
                placeholder={dernieres[m] ? f(dernieres[m]!.valeur) : ''} />
            ))}
          </div>
          {message ? <Message ton={message.ton}>{message.texte}</Message> : null}
          <Bouton type="submit" chargement={charge}>{t('common.enregistrer')}</Bouton>
          <p className="texte-doux petit">{t('progres.conseil_mesure')}</p>
        </form>
      </Carte>

      {erreur && !donnees ? (
        <Message ton="erreur">{estErreurReseau(erreur) ? t('common.erreur_reseau') : t('common.erreur')}</Message>
      ) : null}

      {choixCourbe ? (
        <Carte titre={t('progres.evolution')}>
          <Choix label={t('progres.mesure')} value={choixCourbe} onChange={e => setMesureCourbe(e.target.value as Mesure)}
            options={mesuresPrises.map(m => ({ valeur: m, texte: t(`progres.m_${m}`) }))} />
          <Courbe points={serie(liste, choixCourbe)} unite={unite(choixCourbe)} libelle={t(`progres.m_${choixCourbe}`)} />
        </Carte>
      ) : null}

      {liste.length >= 2 ? (
        <Carte titre={t('progres.comparer')}>
          <div className="grille-champs grille-2">
            <Choix label={t('progres.du')} value={String(avant.id)} onChange={e => setIdAvant(Number(e.target.value))} options={optionsDates} />
            <Choix label={t('progres.au')} value={String(apres.id)} onChange={e => setIdApres(Number(e.target.value))} options={optionsDates} />
          </div>
          {ecarts.length ? (
            <table className="tableau-ecarts">
              <thead>
                <tr><th>{t('progres.mesure')}</th><th>{formatDate(avant.date, l, { day: 'numeric', month: 'short' })}</th><th>{formatDate(apres.date, l, { day: 'numeric', month: 'short' })}</th><th>{t('progres.ecart')}</th></tr>
              </thead>
              <tbody>
                {ecarts.map(e => (
                  <tr key={e.mesure}>
                    <td>{t(`progres.m_${e.mesure}`)}</td>
                    <td>{f(e.avant)}</td>
                    <td>{f(e.apres)}</td>
                    <td><bdi dir="ltr" className={`ecart ${e.ecart < 0 ? 'ecart-baisse' : e.ecart > 0 ? 'ecart-hausse' : ''}`}>{signe(e.ecart, f)} {unite(e.mesure)}</bdi></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="texte-doux">{avant.id === apres.id ? t('progres.meme_date') : t('progres.rien_commun')}</p>
          )}
        </Carte>
      ) : null}

      {liste.length ? (
        <Carte titre={t('progres.historique')}>
          <ul className="liste-mesures">
            {[...liste].reverse().map(m => (
              <li key={m.id}>
                <button type="button" className="ligne-mesure ligne-mesure-detail" onClick={() => corriger(m)} title={t('progres.corriger')}>
                  <span className="ligne-date">{formatDate(m.date, l, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  <span className="texte-doux petit">
                    {MESURES.filter(k => num(m[k]) !== null).map(k => `${t(`progres.m_${k}`)} ${f(num(m[k])!)}`).join(' · ')}
                  </span>
                </button>
                <SupprimerLigne libelle={t('progres.supprimer')} onConfirmer={() => supprimer(m.id)} />
              </li>
            ))}
          </ul>
          <p className="texte-doux petit">{t('progres.astuce_corriger')}</p>
        </Carte>
      ) : donnees ? (
        <Carte className="carte-discrete"><p className="texte-doux">{t('progres.vide_mensurations')}</p></Carte>
      ) : null}
    </Ecran>
  );
}
