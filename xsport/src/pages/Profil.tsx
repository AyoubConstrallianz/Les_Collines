import { useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/session';
import { ageDepuis, compresserImage, formatDate, formatNombre, lireNombre, normSexe } from '../lib/utils';
import { NIVEAUX, OBJECTIFS, type Moi, type Profil as TProfil } from '../lib/types';
import { langueActuelle } from '../i18n';
import { Avatar } from '../components/Avatar';
import { BoutonReglages } from '../components/BoutonReglages';
import { CartePartageCoach } from '../components/Messagerie';
import { Bouton, Carte, Champ, Choix, Ecran, Message } from '../components/ui';

type Saisie = Record<'telephone' | 'date_naissance' | 'sexe' | 'taille_cm' | 'poids_initial' | 'poids_actuel' | 'poids_cible' | 'objectif' | 'niveau', string>;

function saisieInitiale(moi: Moi): Saisie {
  const p = moi.profil || ({} as Partial<TProfil>);
  const c = moi.client;
  const n = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v));
  return {
    telephone: p.telephone ?? c?.telephone ?? '',
    date_naissance: p.date_naissance ?? c?.date_naissance ?? '',
    sexe: p.sexe ?? normSexe(c?.sexe) ?? '',
    taille_cm: n(p.taille_cm),
    poids_initial: n(p.poids_initial),
    poids_actuel: n(p.poids_actuel),
    poids_cible: n(p.poids_cible),
    objectif: p.objectif ?? '',
    niveau: p.niveau ?? ''
  };
}

export default function Profil() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { moi, session, definirMoi } = useSession();
  const [params, setParams] = useSearchParams();
  const [edition, setEdition] = useState(params.get('modifier') === '1');
  const [saisie, setSaisie] = useState<Saisie | null>(null);
  const [erreurs, setErreurs] = useState<Partial<Record<keyof Saisie, string>>>({});
  const [message, setMessage] = useState<{ ton: 'succes' | 'erreur'; texte: string } | null>(null);
  const [charge, setCharge] = useState(false);
  const [envoiPhoto, setEnvoiPhoto] = useState(false);
  const fichier = useRef<HTMLInputElement>(null);

  if (!moi || !moi.client) return null;
  const c = moi.client;
  const p = moi.profil;
  const s = saisie ?? saisieInitiale(moi);
  const maj = (k: keyof Saisie) => (e: { target: { value: string } }) => setSaisie({ ...s, [k]: e.target.value });

  const naissance = p?.date_naissance ?? c.date_naissance;
  const age = ageDepuis(naissance);
  const sexe = p?.sexe ?? normSexe(c.sexe);
  const telephone = p?.telephone ?? c.telephone;
  const nr = <span className="texte-doux">{t('common.non_renseigne')}</span>;
  const kg = (v: number | null | undefined) => (v ? `${formatNombre(v, l)} ${t('profil.unite_kg')}` : nr);

  function ouvrirEdition() {
    setSaisie(saisieInitiale(moi!));
    setErreurs({});
    setMessage(null);
    setEdition(true);
  }
  function fermerEdition() {
    setEdition(false);
    setSaisie(null);
    if (params.get('modifier')) setParams({}, { replace: true });
  }

  async function enregistrer(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const err: Partial<Record<keyof Saisie, string>> = {};
    const taille = lireNombre(s.taille_cm);
    if (taille !== null && (isNaN(taille) || taille < 100 || taille > 250)) err.taille_cm = t('profil.erreur_taille');
    const poids: Record<string, number | null> = {};
    for (const k of ['poids_initial', 'poids_actuel', 'poids_cible'] as const) {
      const v = lireNombre(s[k]);
      if (v !== null && (isNaN(v) || v < 25 || v > 350)) err[k] = t('profil.erreur_poids');
      poids[k] = v;
    }
    if (s.telephone.trim().length > 30) err.telephone = t('profil.erreur_tel');
    const a = ageDepuis(s.date_naissance);
    if (s.date_naissance && (a === null || a < 10 || a > 106)) err.date_naissance = t('profil.erreur_naissance');
    setErreurs(err);
    if (Object.keys(err).length) return;

    setCharge(true);
    const { data, error } = await supabase.rpc('xs_maj_profil', {
      p: {
        telephone: s.telephone.trim(),
        date_naissance: s.date_naissance,
        sexe: s.sexe,
        taille_cm: taille,
        poids_initial: poids.poids_initial,
        poids_actuel: poids.poids_actuel,
        poids_cible: poids.poids_cible,
        objectif: s.objectif,
        niveau: s.niveau
      }
    });
    setCharge(false);
    if (error) return setMessage({ ton: 'erreur', texte: /fetch|network/i.test(error.message) ? t('common.erreur_reseau') : t('common.erreur') });
    definirMoi(data as Moi);
    window.dispatchEvent(new Event('xs-progres'));
    fermerEdition();
    setMessage({ ton: 'succes', texte: t('profil.enregistre') });
  }

  async function changerPhoto(f: File | undefined) {
    if (!f || !session) return;
    setMessage(null);
    setEnvoiPhoto(true);
    try {
      const image = await compresserImage(f, 512);
      const chemin = `${session.user.id}/avatar-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from('xsport').upload(chemin, image, { contentType: 'image/jpeg', upsert: false });
      if (error) throw error;
      const ancien = p?.photo_path;
      const { data, error: e2 } = await supabase.rpc('xs_maj_photo', { p_path: chemin });
      if (e2) throw e2;
      definirMoi(data as Moi);
      if (ancien && ancien !== chemin) await supabase.storage.from('xsport').remove([ancien]);
    } catch {
      setMessage({ ton: 'erreur', texte: t('profil.photo_erreur') });
    } finally {
      setEnvoiPhoto(false);
      if (fichier.current) fichier.current.value = '';
    }
  }

  return (
    <Ecran titre={t('profil.titre')} actions={<BoutonReglages />}>
      <div className="identite">
        <Avatar chemin={p?.photo_path} prenom={c.prenom} nom={c.nom} taille={88} />
        <div className="identite-texte">
          <div className="titre-l">{c.prenom} {c.nom}</div>
          {c.numero_adherent ? <div className="texte-doux petit">{t('accueil.adherent', { numero: c.numero_adherent })}</div> : null}
          <input ref={fichier} type="file" accept="image/*" hidden onChange={e => changerPhoto(e.target.files?.[0])} />
          <Bouton variante="secondaire" className="btn-petit" chargement={envoiPhoto} onClick={() => fichier.current?.click()}>
            {envoiPhoto ? t('profil.photo_envoi') : p?.photo_path ? t('profil.photo_changer') : t('profil.photo_ajouter')}
          </Bouton>
        </div>
      </div>

      {message ? <Message ton={message.ton}>{message.texte}</Message> : null}
      <Link className="carte-lien" to="/motivation">
        <span className="carte-lien-texte"><b>🏅 {t('motivation.titre')}</b><small>{t('motivation.profil_lien')}</small></span>
        <span className="lien-carte">›</span>
      </Link>

      {edition ? (
        <form className="pile" onSubmit={enregistrer} noValidate>
          <Carte titre={t('profil.infos_perso')}>
            <div className="grille-champs">
              <Champ label={t('profil.telephone')} type="tel" inputMode="tel" dir="ltr" autoComplete="tel" value={s.telephone} onChange={maj('telephone')} erreur={erreurs.telephone} />
              <Champ label={t('profil.naissance')} type="date" value={s.date_naissance} onChange={maj('date_naissance')} erreur={erreurs.date_naissance} />
              <Choix label={t('profil.sexe')} value={s.sexe} onChange={maj('sexe')} options={[
                { valeur: '', texte: t('profil.choisir') },
                { valeur: 'F', texte: t('profil.sexe_F') },
                { valeur: 'H', texte: t('profil.sexe_H') }
              ]} />
            </div>
          </Carte>
          <Carte titre={t('profil.corps')}>
            <div className="grille-champs">
              <Champ label={t('profil.taille')} inputMode="decimal" suffixe={t('profil.unite_cm')} value={s.taille_cm} onChange={maj('taille_cm')} erreur={erreurs.taille_cm} />
              <Champ label={t('profil.poids_initial')} inputMode="decimal" suffixe={t('profil.unite_kg')} value={s.poids_initial} onChange={maj('poids_initial')} erreur={erreurs.poids_initial} />
              <Champ label={t('profil.poids_actuel')} inputMode="decimal" suffixe={t('profil.unite_kg')} value={s.poids_actuel} onChange={maj('poids_actuel')} erreur={erreurs.poids_actuel} />
              <Champ label={t('profil.poids_cible')} inputMode="decimal" suffixe={t('profil.unite_kg')} value={s.poids_cible} onChange={maj('poids_cible')} erreur={erreurs.poids_cible} />
              <Choix label={t('profil.objectif')} value={s.objectif} onChange={maj('objectif')}
                options={[{ valeur: '', texte: t('profil.choisir') }, ...OBJECTIFS.map(o => ({ valeur: o, texte: t(`profil.obj_${o}`) }))]} />
              <Choix label={t('profil.niveau')} value={s.niveau} onChange={maj('niveau')}
                options={[{ valeur: '', texte: t('profil.choisir') }, ...NIVEAUX.map(n => ({ valeur: n, texte: t(`profil.niv_${n}`) }))]} />
            </div>
          </Carte>
          <div className="rangee-boutons">
            <Bouton type="button" variante="secondaire" onClick={fermerEdition}>{t('common.annuler')}</Bouton>
            <Bouton type="submit" chargement={charge}>{t('common.enregistrer')}</Bouton>
          </div>
        </form>
      ) : (
        <>
          <Carte titre={t('profil.infos_perso')} action={<button type="button" className="lien-carte" onClick={ouvrirEdition}>{t('common.modifier')}</button>}>
            <dl className="valeurs">
              <div><dt>{t('profil.telephone')}</dt><dd dir="ltr">{telephone || nr}</dd></div>
              <div><dt>{t('profil.naissance')}</dt><dd>{naissance ? formatDate(naissance, l) : nr}</dd></div>
              <div><dt>{t('profil.age')}</dt><dd>{age !== null ? t('profil.age_val', { count: age }) : nr}</dd></div>
              <div><dt>{t('profil.sexe')}</dt><dd>{sexe ? t(`profil.sexe_${sexe}`) : nr}</dd></div>
            </dl>
          </Carte>
          <Carte titre={t('profil.corps')} action={<button type="button" className="lien-carte" onClick={ouvrirEdition}>{t('common.modifier')}</button>}>
            <dl className="valeurs">
              <div><dt>{t('profil.taille')}</dt><dd>{p?.taille_cm ? `${formatNombre(p.taille_cm, l)} ${t('profil.unite_cm')}` : nr}</dd></div>
              <div><dt>{t('profil.poids_initial')}</dt><dd>{kg(p?.poids_initial)}</dd></div>
              <div><dt>{t('profil.poids_actuel')}</dt><dd>{kg(p?.poids_actuel)}</dd></div>
              <div><dt>{t('profil.poids_cible')}</dt><dd>{kg(p?.poids_cible)}</dd></div>
              <div><dt>{t('profil.objectif')}</dt><dd className={p?.objectif ? 'accent' : ''}>{p?.objectif ? t(`profil.obj_${p.objectif}`) : nr}</dd></div>
              <div><dt>{t('profil.niveau')}</dt><dd>{p?.niveau ? t(`profil.niv_${p.niveau}`) : nr}</dd></div>
            </dl>
          </Carte>
        </>
      )}

      <CartePartageCoach />

      <Carte titre={t('profil.infos_salle')} action={<Link className="lien-carte" to="/abonnement">{t('abonnement.titre')}</Link>}>
        <dl className="valeurs">
          <div><dt>{t('profil.nom')}</dt><dd>{c.prenom} {c.nom}</dd></div>
          <div><dt>{t('profil.numero')}</dt><dd>{c.numero_adherent ?? nr}</dd></div>
          <div><dt>{t('profil.inscription')}</dt><dd>{c.date_inscription ? formatDate(c.date_inscription, l) : nr}</dd></div>
          <div className="valeur-large"><dt>{t('profil.email')}</dt><dd dir="ltr">{moi.compte?.email || session?.user.email}</dd></div>
        </dl>
        <p className="texte-doux petit">{t('profil.infos_salle_note')}</p>
      </Carte>
    </Ecran>
  );
}
