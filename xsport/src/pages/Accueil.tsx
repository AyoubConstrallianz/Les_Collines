import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { usePesees } from '../lib/donnees';
import {
  categorieImc, debutPeriode, depuis, imc, num, positionImc, progressionObjectif, resumePoids, signe, trierParDate, type CategorieImc
} from '../lib/progres';
import { formatDate, formatNombre, listeSports, profilComplet } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { Avatar } from '../components/Avatar';
import { CarteAbonnement } from '../components/CarteAbonnement';
import { Courbe } from '../components/Courbe';
import { Carte, Ecran, Pastille, type Ton } from '../components/ui';
import { BoutonReglages } from '../components/BoutonReglages';
import { CarteSeanceEnCours } from '../components/SeanceEnCours';
import { CarteEntrainement } from '../components/CarteEntrainement';
import { CarteNutrition } from '../components/CarteNutrition';
import { CarteMotivation } from '../components/Motivation';
import { BoutonMessages, CarteMesCoachs } from '../components/Messagerie';
import { CarteConseils } from '../components/Conseils';

const TON_IMC: Record<CategorieImc, Ton> = { maigreur: 'attention', normal: 'ok', surpoids: 'attention', obesite: 'alerte' };

const RACCOURCIS = [
  { to: '/entrainement/exercices', cle: 'accueil.r_exercices', icone: <path d="M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12" /> },
  { to: '/progres?ajouter=1', cle: 'accueil.r_peser', icone: <><path d="M5 20h14l-2-12H7z" /><path d="M9 8a3 3 0 0 1 6 0M12 12v3" /></> },
  { to: '/progres/mensurations', cle: 'accueil.r_mensurations', icone: <><path d="M3 9h18v6H3z" /><path d="M7 9v3M11 9v3M15 9v3M19 9v3" /></> },
  { to: '/entrainement/cardio', cle: 'accueil.r_cardio', icone: <path d="M3 12h4l2-5 4 10 2-5h6" /> },
  { to: '/progres/photos', cle: 'accueil.r_photos', icone: <><rect x="3" y="6" width="18" height="14" rx="2.5" /><circle cx="12" cy="13" r="3.5" /><path d="M8 6l1.5-2h5L16 6" /></> }
];

export default function Accueil() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { moi } = useSession();
  const { donnees } = usePesees();
  const c = moi?.client;
  const p = moi?.profil;
  const pesees = useMemo(() => trierParDate(donnees || []), [donnees]);
  if (!moi || !c || !moi.abonnement) return null;

  const ligne = [
    c.numero_adherent ? t('accueil.adherent', { numero: c.numero_adherent }) : '',
    c.date_inscription ? t('accueil.depuis', { date: formatDate(c.date_inscription, l, { month: 'long', year: 'numeric' }) }) : ''
  ].filter(Boolean).join(' · ');

  const resume = resumePoids(pesees, p?.poids_initial);
  const actuel = resume.actuel ?? num(p?.poids_actuel);
  const cible = num(p?.poids_cible);
  const progression = progressionObjectif(resume.depart, actuel, cible);
  const recents = depuis(pesees, debutPeriode('3m')).map(x => ({ date: x.date, valeur: x.poids }));
  const valeurImc = imc(actuel, num(p?.taille_cm));
  const kg = t('profil.unite_kg');
  const f = (n: number) => formatNombre(n, l);

  return (
    <Ecran actions={<><BoutonMessages /><BoutonReglages /></>}>
      <div className="bonjour">
        <Avatar chemin={p?.photo_path} prenom={c.prenom} nom={c.nom} taille={56} />
        <div className="bonjour-texte">
          <h1 className="titre-l">{t('accueil.bonjour', { prenom: c.prenom })}</h1>
          {ligne ? <p className="texte-doux petit">{ligne}</p> : null}
        </div>
      </div>

      <CarteSeanceEnCours />
      <CarteMesCoachs />
      <CarteConseils />
      <CarteMotivation />
      <CarteEntrainement />
      <CarteNutrition />

      {!profilComplet(p) ? (
        <Carte titre={t('accueil.completer_titre')} className="carte-accent">
          <p className="texte-doux">{t('accueil.completer_texte')}</p>
          <Link className="btn btn-principal" to="/profil?modifier=1"><span>{t('accueil.completer_bouton')}</span></Link>
        </Carte>
      ) : null}

      <Carte titre={t('accueil.poids')} action={<Link className="lien-carte" to="/progres">{t('accueil.voir_tout')}</Link>}>
        {actuel !== null ? (
          <>
            <div className="poids-tete">
              <div className="grand-chiffre">
                <b>{f(actuel)}</b><span>{kg}</span>
              </div>
              {resume.variation !== null && pesees.length > 1 ? (
                <Pastille ton="neutre">
                  <bdi dir="ltr">{signe(resume.variation, f)} {kg}</bdi>
                </Pastille>
              ) : null}
            </div>
            {resume.derniere ? (
              <p className="texte-doux petit">{t('accueil.derniere_pesee', { date: formatDate(resume.derniere, l, { day: 'numeric', month: 'long' }) })}</p>
            ) : null}
            {recents.length > 1 ? <Courbe points={recents} unite={kg} hauteur={84} compacte libelle={t('progres.courbe_poids')} /> : null}
            {progression !== null && cible !== null ? (
              <div className="pile-serree">
                <div className="abo-pied">
                  <span>{t('progres.objectif_vers', { cible: f(cible) })}</span>
                  <b>{Math.round(progression * 100)} %</b>
                </div>
                <div className="barre" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progression * 100)}>
                  <i style={{ width: `${Math.round(progression * 100)}%` }} />
                </div>
              </div>
            ) : null}
            <Link className="btn btn-secondaire btn-petit" to="/progres?ajouter=1"><span>{t('accueil.ajouter_pesee')}</span></Link>
          </>
        ) : (
          <>
            <p className="texte-doux">{t('accueil.premiere_pesee')}</p>
            <Link className="btn btn-principal" to="/progres?ajouter=1"><span>{t('accueil.ajouter_pesee')}</span></Link>
          </>
        )}
      </Carte>

      {valeurImc !== null ? (
        <Carte titre={t('accueil.imc')} action={<Pastille ton={TON_IMC[categorieImc(valeurImc)]}>{t(`accueil.imc_${categorieImc(valeurImc)}`)}</Pastille>}>
          <div className="grand-chiffre"><b>{f(valeurImc)}</b></div>
          <div className="echelle-imc" aria-hidden="true">
            <i className="imc-z1" /><i className="imc-z2" /><i className="imc-z3" /><i className="imc-z4" />
            <span className="imc-repere" style={{ insetInlineStart: `${positionImc(valeurImc) * 100}%` }} />
          </div>
          <div className="echelle-legende" aria-hidden="true">
            <span style={{ insetInlineStart: '14%' }}>{f(18.5)}</span>
            <span style={{ insetInlineStart: '40%' }}>25</span>
            <span style={{ insetInlineStart: '60%' }}>30</span>
          </div>
          <p className="texte-doux petit">{t('accueil.imc_note')}</p>
        </Carte>
      ) : null}

      <CarteAbonnement abo={moi.abonnement} sports={listeSports(c.sports)} lienDetail />

      <nav className="raccourcis" aria-label={t('accueil.raccourcis')}>
        {RACCOURCIS.map(r => (
          <Link key={r.to} to={r.to} className="raccourci">
            <svg viewBox="0 0 24 24" aria-hidden="true">{r.icone}</svg>
            <span>{t(r.cle)}</span>
          </Link>
        ))}
      </nav>

      <Carte titre={t('accueil.bientot_titre')} className="carte-discrete">
        <p className="texte-doux">{t('accueil.bientot_texte')}</p>
      </Carte>
    </Ecran>
  );
}
