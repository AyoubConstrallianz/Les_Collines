import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ALIMENTS } from '../nutrition/aliments';
import { chercherAliments, nomAliment, pourQuantite, recents, repasDeLHeure } from '../nutrition/calculs';
import { ajouterRepas, basculerAlimentFavori, useAlimentsFavoris, useAlimentsPerso, useJournal } from '../nutrition/donnees';
import { useNomRepas, useObjectifs } from '../nutrition/hooks';
import { CATEGORIES, REPAS, type Categorie, type Repas, type Valeurs } from '../nutrition/types';
import { aujourdhuiIso } from '../lib/progres';
import { estErreurReseau } from '../lib/donnees';
import { formatNombre, lireNombre, plusJours } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { Bouton, Ecran, Message, Segment } from '../components/ui';

/** Aliment proposé (base, plat marocain ou aliment personnel) */
interface Choix { cle: string; nom: string; v: Valeurs; u: [string, number][]; source: 'c' | 'r' | 'p'; aliment?: string; perso_id?: string; cat?: Categorie }

type Onglet = 'recents' | 'favoris' | 'tous' | 'perso';

export default function AjouterAliment() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const auj = aujourdhuiIso();
  const date = params.get('d') && params.get('d')! <= auj ? params.get('d')! : auj;
  const { ramadan } = useObjectifs();
  const nomRepas = useNomRepas(ramadan);
  const repasParam = params.get('repas') as Repas | null;
  const [repas, setRepas] = useState<Repas>(repasParam && REPAS.includes(repasParam) ? repasParam : repasDeLHeure(new Date().getHours(), ramadan));
  const { donnees: journal } = useJournal(plusJours(auj, -30));
  const { donnees: perso } = useAlimentsPerso();
  const { donnees: favorisListe, charger: chargerFavoris } = useAlimentsFavoris();
  const favoris = useMemo(() => new Set(favorisListe || []), [favorisListe]);
  const [recherche, setRecherche] = useState('');
  const [onglet, setOnglet] = useState<Onglet | null>(null);
  const [cat, setCat] = useState<Categorie | ''>('');
  const [choisi, setChoisi] = useState<Choix | null>(null);

  const base: Choix[] = useMemo(() => ALIMENTS.map(a => ({ cle: a.id, nom: nomAliment(a, l), v: a.v, u: a.u, source: a.s, aliment: a.id, cat: a.c })), [l]);
  const persoChoix: Choix[] = useMemo(() => (perso || []).map(p => ({
    cle: `perso:${p.id}`, nom: p.nom, v: [p.kcal, p.proteines, p.glucides, p.lipides, p.fibres] as Valeurs,
    u: p.portion_g ? [['portion', p.portion_g] as [string, number]] : [], source: 'p' as const, perso_id: p.id
  })), [perso]);
  const parCle = useMemo(() => new Map([...base, ...persoChoix].map(c => [c.cle, c])), [base, persoChoix]);
  const recentsCles = useMemo(() => recents(journal || []), [journal]);

  // Onglet par défaut : récents s'il y en a
  const ongletActif: Onglet = onglet ?? (recentsCles.length ? 'recents' : 'tous');

  const liste: Choix[] = useMemo(() => {
    if (recherche.trim()) {
      const ids = new Set(chercherAliments(ALIMENTS, recherche).map(a => a.id));
      const q = recherche.trim().toLowerCase();
      return [...chercherAliments(ALIMENTS, recherche).map(a => parCle.get(a.id)!).filter(Boolean),
        ...persoChoix.filter(p => p.nom.toLowerCase().includes(q) && !ids.has(p.cle))];
    }
    if (ongletActif === 'recents') return recentsCles.map(c => parCle.get(c)).filter((c): c is Choix => !!c);
    if (ongletActif === 'favoris') return base.filter(c => favoris.has(c.cle));
    if (ongletActif === 'perso') return persoChoix;
    return cat ? base.filter(c => c.cat === cat) : base;
  }, [recherche, ongletActif, recentsCles, parCle, base, favoris, persoChoix, cat]);

  return (
    <Ecran retour titre={t('nutrition.ajouter_titre')}>
      <Segment<Repas> label={t('nutrition.repas')} valeur={repas} onChange={setRepas}
        options={REPAS.map(r => ({ valeur: r, texte: nomRepas(r) }))} />
      <input className="recherche" type="search" value={recherche} onChange={e => setRecherche(e.target.value)}
        placeholder={t('nutrition.chercher')} aria-label={t('nutrition.chercher')} autoFocus />
      {!recherche.trim() ? (
        <div className="puces" role="group" aria-label={t('nutrition.listes')}>
          {(['recents', 'favoris', 'tous', 'perso'] as Onglet[]).map(o => (
            <button key={o} type="button" aria-pressed={ongletActif === o} onClick={() => { setOnglet(o); setCat(''); }}>{t(`nutrition.o_${o}`)}</button>
          ))}
        </div>
      ) : null}
      {!recherche.trim() && ongletActif === 'tous' ? (
        <div className="puces" role="group" aria-label={t('nutrition.categorie')}>
          {CATEGORIES.map(c => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(cat === c ? '' : c)}>{t(`nutrition.c_${c}`)}</button>
          ))}
        </div>
      ) : null}

      <div className="liste-exo">
        {liste.map(c => (
          <button key={c.cle} type="button" className="exo-ligne" onClick={() => setChoisi(c)}>
            <span className={`exo-pastille ${c.source === 'r' ? 'g-abdos' : c.source === 'p' ? 'g-bras' : 'g-jambes'}`} aria-hidden="true" />
            <span className="exo-texte">
              <b>{c.nom}{favoris.has(c.cle) ? <span className="etoile"> ★</span> : null}</b>
              <small>
                {c.u[0] ? `${t(`nutrition.u_${c.u[0][0]}`)} (${formatNombre(c.u[0][1], l, 0)} ${t('nutrition.g')}) · ${formatNombre(pourQuantite(c.v, c.u[0][1]).kcal, l, 0)} ${t('nutrition.kcal')}` : `100 ${t('nutrition.g')} · ${formatNombre(c.v[0], l, 0)} ${t('nutrition.kcal')}`}
              </small>
            </span>
          </button>
        ))}
        {!liste.length ? (
          <p className="texte-doux liste-vide">
            {ongletActif === 'recents' ? t('nutrition.aucun_recent') : ongletActif === 'favoris' ? t('nutrition.aucun_favori') : ongletActif === 'perso' ? t('nutrition.aucun_perso') : t('nutrition.aucun_resultat')}
          </p>
        ) : null}
      </div>

      <Link className="btn btn-secondaire" to="/nutrition/aliment"><span>+ {t('nutrition.creer_aliment')}</span></Link>

      {choisi ? (
        <Quantite choix={choisi} repas={repas} date={date} favori={favoris.has(choisi.cle)} nomRepas={nomRepas(repas)}
          onFavori={async () => { await basculerAlimentFavori(choisi.cle); await chargerFavoris(); }}
          onFermer={() => setChoisi(null)}
          onAjoute={() => navigate(date === auj ? '/nutrition' : `/nutrition?d=${date}`, { replace: true })} />
      ) : null}
    </Ecran>
  );
}

/** Choix de la quantité (fenêtre du bas) */
function Quantite({ choix, repas, date, favori, nomRepas, onFavori, onFermer, onAjoute }: {
  choix: Choix; repas: Repas; date: string; favori: boolean; nomRepas: string;
  onFavori: () => Promise<void>; onFermer: () => void; onAjoute: () => void;
}) {
  const { t } = useTranslation();
  const l = langueActuelle();
  const portions = choix.u;
  const [portion, setPortion] = useState<string>(portions[0]?.[0] ?? 'g');
  const [nb, setNb] = useState(1);
  const [grammes, setGrammes] = useState(String(portions[0]?.[1] ?? 100));
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') onFermer(); };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [onFermer]);

  const gPortion = portions.find(p => p[0] === portion)?.[1];
  const g = portion === 'g' ? lireNombre(grammes) ?? 0 : (gPortion ?? 0) * nb;
  const valide = !isNaN(g) && g >= 0.5 && g <= 3000;
  const val = pourQuantite(choix.v, valide ? g : 0);

  async function ajouter() {
    if (!valide) return setErreur(t('nutrition.erreur_quantite'));
    setErreur(null);
    setEnvoi(true);
    try {
      await ajouterRepas([{
        date, repas, aliment: choix.aliment ?? null, perso_id: choix.perso_id ?? null, nom: choix.nom, quantite_g: Math.round(g * 10) / 10,
        portion: portion === 'g' ? null : portion, nb: portion === 'g' ? null : nb, ...val
      }]);
      onAjoute();
    } catch (e) {
      setErreur(estErreurReseau(e) ? t('common.erreur_reseau') : t('common.erreur'));
      setEnvoi(false);
    }
  }

  return (
    <div className="feuille-fond" onClick={onFermer}>
      <div className="feuille" role="dialog" aria-modal="true" aria-label={choix.nom} onClick={e => e.stopPropagation()}>
        <div className="feuille-tete">
          <div>
            <h2 className="feuille-titre">{choix.nom}</h2>
            <small className="texte-doux">
              {choix.source === 'r' ? t('nutrition.src_recette') : choix.source === 'p' ? t('nutrition.src_perso') : t('nutrition.src_ciqual')}
              {' · '}{t('nutrition.pour_100', { kcal: formatNombre(choix.v[0], l, 0) })}
            </small>
          </div>
          {choix.source !== 'p' ? (
            <button type="button" className={`icone-btn ${favori ? 'icone-btn-actif' : ''}`} onClick={onFavori} aria-pressed={favori}
              aria-label={favori ? t('entrainement.retirer_favori') : t('entrainement.ajouter_favori')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" /></svg>
            </button>
          ) : null}
        </div>

        <div className="puces" role="group" aria-label={t('nutrition.portion')}>
          {portions.map(([k, gr]) => (
            <button key={k} type="button" aria-pressed={portion === k} onClick={() => setPortion(k)}>{t(`nutrition.u_${k}`)} · {formatNombre(gr, l, 0)} {t('nutrition.g')}</button>
          ))}
          <button type="button" aria-pressed={portion === 'g'} onClick={() => setPortion('g')}>{t('nutrition.en_grammes')}</button>
        </div>

        {portion === 'g' ? (
          <div className="champ">
            <div className="champ-boite">
              <input inputMode="decimal" value={grammes} onChange={e => setGrammes(e.target.value)} aria-label={t('nutrition.en_grammes')} autoFocus />
              <span className="champ-suffixe">{t('nutrition.g')}</span>
            </div>
          </div>
        ) : (
          <div className="compteur">
            <button type="button" className="mini-btn" onClick={() => setNb(Math.max(0.5, nb - 0.5))} aria-label="−">−</button>
            <b>{formatNombre(nb, l)}</b>
            <button type="button" className="mini-btn" onClick={() => setNb(Math.min(50, nb + 0.5))} aria-label="+">+</button>
            <span className="texte-doux">× {t(`nutrition.u_${portion}`)} = {formatNombre(g, l, 0)} {t('nutrition.g')}</span>
          </div>
        )}

        <div className="chiffres chiffres-4">
          <div><span>{t('nutrition.kcal')}</span><b>{formatNombre(val.kcal, l, 0)}</b></div>
          <div><span>{t('nutrition.p_court')}</span><b>{formatNombre(val.proteines, l)} {t('nutrition.g')}</b></div>
          <div><span>{t('nutrition.g_court')}</span><b>{formatNombre(val.glucides, l)} {t('nutrition.g')}</b></div>
          <div><span>{t('nutrition.l_court')}</span><b>{formatNombre(val.lipides, l)} {t('nutrition.g')}</b></div>
        </div>
        {erreur ? <Message ton="erreur">{erreur}</Message> : null}
        <Bouton chargement={envoi} onClick={ajouter}>{t('nutrition.ajouter_a', { repas: nomRepas })}</Bouton>
      </div>
    </div>
  );
}
