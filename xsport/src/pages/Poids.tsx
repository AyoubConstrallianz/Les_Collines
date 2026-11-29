import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { enregistrerPesee, estErreurReseau, supprimerPesee, usePesees } from '../lib/donnees';
import {
  aujourdhuiIso, debutPeriode, depuis, progressionObjectif, resumePoids, signe, trierParDate, type Periode
} from '../lib/progres';
import { formatDate, formatNombre, lireNombre } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { Courbe } from '../components/Courbe';
import { OngletsProgres, SupprimerLigne } from '../components/OngletsProgres';
import { BoutonReglages } from '../components/BoutonReglages';
import { Bouton, Carte, Champ, Ecran, Message, Segment } from '../components/ui';

const PAR_PAGE = 15;

export default function Poids() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { moi, definirMoi } = useSession();
  const { donnees, erreur, charger } = usePesees();
  const [params] = useSearchParams();
  const [poids, setPoids] = useState('');
  const [date, setDate] = useState(aujourdhuiIso());
  const [erreurPoids, setErreurPoids] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ton: 'succes' | 'erreur'; texte: string } | null>(null);
  const [charge, setCharge] = useState(false);
  const [periode, setPeriode] = useState<Periode>('3m');
  const [nb, setNb] = useState(PAR_PAGE);
  const champ = useRef<HTMLDivElement>(null);

  const p = moi?.profil;
  const pesees = useMemo(() => trierParDate(donnees || []), [donnees]);
  const resume = resumePoids(pesees, p?.poids_initial);
  const points = depuis(pesees, debutPeriode(periode)).map(x => ({ date: x.date, valeur: x.poids }));
  const progression = progressionObjectif(resume.depart, resume.actuel, p?.poids_cible);
  const kg = t('profil.unite_kg');
  const f = (n: number) => formatNombre(n, l);

  async function ajouter(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const v = lireNombre(poids);
    if (v === null || isNaN(v) || v < 25 || v > 350) return setErreurPoids(t('profil.erreur_poids'));
    if (!date || date > aujourdhuiIso()) return setMessage({ ton: 'erreur', texte: t('progres.erreur_date') });
    setErreurPoids(null);
    setCharge(true);
    try {
      definirMoi(await enregistrerPesee(date, v));
      await charger();
      setPoids('');
      setDate(aujourdhuiIso());
      setMessage({ ton: 'succes', texte: t('progres.pesee_ok') });
    } catch (err) {
      setMessage({ ton: 'erreur', texte: estErreurReseau(err) ? t('common.erreur_reseau') : t('common.erreur') });
    } finally {
      setCharge(false);
    }
  }

  async function supprimer(id: number) {
    setMessage(null);
    try {
      definirMoi(await supprimerPesee(id));
      await charger();
    } catch (err) {
      setMessage({ ton: 'erreur', texte: estErreurReseau(err) ? t('common.erreur_reseau') : t('common.erreur') });
    }
  }

  function corriger(dateP: string, valeur: number) {
    setDate(dateP);
    setPoids(String(valeur).replace('.', l === 'en' ? '.' : ','));
    champ.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    champ.current?.querySelector('input')?.focus();
  }

  const recents = [...pesees].reverse();

  return (
    <Ecran titre={t('progres.titre')} actions={<BoutonReglages />}>
      <OngletsProgres />

      <Carte titre={t('progres.ajouter_pesee')}>
        <form className="pile" onSubmit={ajouter} noValidate>
          <div className="grille-champs grille-2" ref={champ}>
            <Champ label={t('progres.poids_du_jour')} inputMode="decimal" suffixe={kg} value={poids} autoFocus={params.get('ajouter') === '1'}
              onChange={e => setPoids(e.target.value)} erreur={erreurPoids} placeholder={resume.actuel ? f(resume.actuel) : ''} />
            <Champ label={t('progres.date')} type="date" value={date} max={aujourdhuiIso()} onChange={e => setDate(e.target.value)} />
          </div>
          {message ? <Message ton={message.ton}>{message.texte}</Message> : null}
          <Bouton type="submit" chargement={charge}>{t('common.enregistrer')}</Bouton>
          <p className="texte-doux petit">{t('progres.conseil_pesee')}</p>
        </form>
      </Carte>

      {erreur && !donnees ? (
        <Message ton="erreur">{estErreurReseau(erreur) ? t('common.erreur_reseau') : t('common.erreur')}</Message>
      ) : null}

      {pesees.length ? (
        <>
          <Carte titre={t('progres.evolution')}>
            <div className="chiffres">
              <div><span>{t('progres.depart')}</span><b>{resume.depart !== null ? `${f(resume.depart)} ${kg}` : '—'}</b></div>
              <div><span>{t('progres.actuel')}</span><b>{resume.actuel !== null ? `${f(resume.actuel)} ${kg}` : '—'}</b></div>
              <div>
                <span>{t('progres.variation')}</span>
                <b className={resume.variation ? 'accent' : ''}><bdi dir="ltr">{resume.variation !== null ? `${signe(resume.variation, f)} ${kg}` : '—'}</bdi></b>
              </div>
            </div>
            {progression !== null && p?.poids_cible ? (
              <div className="pile-serree">
                <div className="abo-pied">
                  <span>{t('progres.objectif_vers', { cible: f(p.poids_cible) })}</span>
                  <b>{Math.round(progression * 100)} %</b>
                </div>
                <div className="barre" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progression * 100)}>
                  <i style={{ width: `${Math.round(progression * 100)}%` }} />
                </div>
              </div>
            ) : null}
            <Segment<Periode> label={t('progres.periode')} valeur={periode} onChange={setPeriode} options={[
              { valeur: '1m', texte: t('progres.p_1m') },
              { valeur: '3m', texte: t('progres.p_3m') },
              { valeur: '1a', texte: t('progres.p_1a') },
              { valeur: 'tout', texte: t('progres.p_tout') }
            ]} />
            {points.length ? (
              <Courbe points={points} cible={p?.poids_cible} unite={kg} libelle={t('progres.courbe_poids')} />
            ) : (
              <p className="texte-doux">{t('progres.rien_periode')}</p>
            )}
          </Carte>

          <Carte titre={t('progres.historique')}>
            <ul className="liste-mesures">
              {recents.slice(0, nb).map((x, i) => {
                const precedent = recents[i + 1];
                const ecart = precedent ? Math.round((x.poids - precedent.poids) * 10) / 10 : null;
                return (
                  <li key={x.id}>
                    <button type="button" className="ligne-mesure" onClick={() => corriger(x.date, x.poids)} title={t('progres.corriger')}>
                      <span className="ligne-date">{formatDate(x.date, l, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
                      <b>{f(x.poids)} {kg}</b>
                      {ecart !== null ? <bdi dir="ltr" className={`ecart ${ecart < 0 ? 'ecart-baisse' : ecart > 0 ? 'ecart-hausse' : ''}`}>{signe(ecart, f)}</bdi> : <span className="ecart" />}
                    </button>
                    <SupprimerLigne libelle={t('progres.supprimer')} onConfirmer={() => supprimer(x.id)} />
                  </li>
                );
              })}
            </ul>
            {recents.length > nb ? (
              <Bouton variante="secondaire" className="btn-petit" onClick={() => setNb(nb + PAR_PAGE)}>{t('progres.voir_plus')}</Bouton>
            ) : null}
            <p className="texte-doux petit">{t('progres.astuce_corriger')}</p>
          </Carte>
        </>
      ) : donnees ? (
        <Carte className="carte-discrete">
          <p className="texte-doux">{t('progres.vide_poids')}</p>
        </Carte>
      ) : null}
    </Ecran>
  );
}
