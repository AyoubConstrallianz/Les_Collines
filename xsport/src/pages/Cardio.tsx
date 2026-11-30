import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/session';
import { aujourdhuiIso, num } from '../lib/progres';
import { lundi } from '../lib/entrainement';
import { estErreurReseau } from '../lib/donnees';
import { formatDate, formatNombre, lireNombre, plusJours } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { ACTIVITES, ACTIVITE_PAR_ID, allure, caloriesActivite, vitessePlausible, type FamilleActivite, type Intensite } from '../motivation/activites';
import { ajouterActivite, supprimerActivite, useActivites } from '../motivation/donnees';
import { OngletsEntrainement } from '../components/Exercices';
import { SupprimerLigne } from '../components/OngletsProgres';
import { BoutonReglages } from '../components/BoutonReglages';
import { Bouton, Carte, Champ, Ecran, Message, Segment } from '../components/ui';

/** Activités cardio, cours collectifs et sport dehors, avec calories estimées */
export default function Cardio() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const { moi } = useSession();
  const poids = num(moi?.profil?.poids_actuel);
  const auj = aujourdhuiIso();
  const { donnees, erreur, charger } = useActivites(plusJours(auj, -60));
  const [famille, setFamille] = useState<FamilleActivite>('salle');
  const [type, setType] = useState('tapis_course');
  const [duree, setDuree] = useState('30');
  const [distance, setDistance] = useState('');
  const [intensite, setIntensite] = useState<Intensite>('moyenne');
  const [date, setDate] = useState(auj);
  const [message, setMessage] = useState<{ ton: 'succes' | 'erreur'; texte: string } | null>(null);
  const [charge, setCharge] = useState(false);

  const act = ACTIVITE_PAR_ID[type];
  const minutes = lireNombre(duree);
  const km = act?.distance ? lireNombre(distance) : null;
  const kcal = minutes && !isNaN(minutes) ? caloriesActivite(type, intensite, minutes, poids) : 0;
  const rythme = minutes && km && !isNaN(km) ? allure(type, minutes, km) : null;

  const debutSemaine = useMemo(() => {
    const d = lundi(new Date());
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);
  const semaine = (donnees || []).filter(a => a.date >= debutSemaine);
  const totalMin = semaine.reduce((s, a) => s + a.duree_min, 0);
  const totalKcal = semaine.reduce((s, a) => s + a.kcal, 0);
  const totalKm = semaine.reduce((s, a) => s + (a.distance_km || 0), 0);

  function choisirFamille(f: FamilleActivite) {
    setFamille(f);
    setType(ACTIVITES.find(a => a.famille === f)!.id);
  }

  async function enregistrer() {
    setMessage(null);
    if (minutes === null || isNaN(minutes) || minutes < 1 || minutes > 600) return setMessage({ ton: 'erreur', texte: t('motivation.erreur_duree') });
    if (km !== null && (isNaN(km) || km < 0 || km > 300)) return setMessage({ ton: 'erreur', texte: t('motivation.erreur_distance') });
    if (!vitessePlausible(type, minutes, km)) return setMessage({ ton: 'erreur', texte: t('motivation.erreur_vitesse') });
    if (!date || date > auj) return setMessage({ ton: 'erreur', texte: t('progres.erreur_date') });
    setCharge(true);
    try {
      await ajouterActivite({ date, type, duree_min: Math.round(minutes), distance_km: km, intensite, kcal });
      await charger();
      setDistance('');
      setMessage({ ton: 'succes', texte: t('motivation.activite_ok', { kcal: formatNombre(kcal, l, 0) }) });
    } catch (e) {
      setMessage({ ton: 'erreur', texte: estErreurReseau(e) ? t('common.erreur_reseau') : t('common.erreur') });
    } finally {
      setCharge(false);
    }
  }

  async function supprimer(id: number) {
    try {
      await supprimerActivite(id);
      await charger();
    } catch (e) {
      setMessage({ ton: 'erreur', texte: estErreurReseau(e) ? t('common.erreur_reseau') : t('common.erreur') });
    }
  }

  return (
    <Ecran titre={t('entrainement.titre')} actions={<BoutonReglages />}>
      <OngletsEntrainement />

      <Carte titre={t('motivation.nouvelle_activite')}>
        <Segment<FamilleActivite> label={t('motivation.famille')} valeur={famille} onChange={choisirFamille}
          options={(['salle', 'cours', 'dehors'] as FamilleActivite[]).map(f => ({ valeur: f, texte: t(`motivation.f_${f}`) }))} />
        <div className="grille-activites" role="group" aria-label={t('motivation.activite')}>
          {ACTIVITES.filter(a => a.famille === famille).map(a => (
            <button key={a.id} type="button" aria-pressed={type === a.id} onClick={() => setType(a.id)}>
              <span aria-hidden="true">{a.icone}</span>{t(`motivation.a_${a.id}`)}
            </button>
          ))}
        </div>
        <div className="grille-champs grille-2">
          <Champ label={t('motivation.duree')} inputMode="numeric" suffixe="min" value={duree} onChange={e => setDuree(e.target.value)} />
          {act?.distance ? (
            <Champ label={t('motivation.distance')} inputMode="decimal" suffixe="km" value={distance} onChange={e => setDistance(e.target.value)} placeholder={t('motivation.facultatif')} />
          ) : (
            <Champ label={t('progres.date')} type="date" value={date} max={auj} onChange={e => setDate(e.target.value)} />
          )}
        </div>
        {act?.distance ? <Champ label={t('progres.date')} type="date" value={date} max={auj} onChange={e => setDate(e.target.value)} /> : null}
        <Segment<Intensite> label={t('motivation.intensite')} valeur={intensite} onChange={setIntensite}
          options={(['facile', 'moyenne', 'intense'] as Intensite[]).map(i => ({ valeur: i, texte: t(`motivation.i_${i}`) }))} />
        <p className="texte-doux petit">{t(`motivation.i_${intensite}_aide`)}</p>
        <div className="estimation">
          <div><span>{t('motivation.calories_estimees')}</span><b>{formatNombre(kcal, l, 0)} {t('nutrition.kcal')}</b></div>
          {rythme ? (
            <div>
              <span>{rythme.type === 'allure' ? t('motivation.allure') : t('motivation.vitesse')}</span>
              <b>{rythme.type === 'allure'
                ? `${Math.floor(Math.round(rythme.valeur * 60) / 60)}:${String(Math.round(rythme.valeur * 60) % 60).padStart(2, '0')} /km`
                : `${formatNombre(rythme.valeur, l)} km/h`}</b>
            </div>
          ) : null}
        </div>
        {message ? <Message ton={message.ton}>{message.texte}</Message> : null}
        <Bouton chargement={charge} onClick={enregistrer}>{t('common.enregistrer')}</Bouton>
        {!poids ? <p className="texte-doux petit">{t('motivation.sans_poids')}</p> : null}
      </Carte>

      <Carte titre={t('motivation.cette_semaine')}>
        <div className="chiffres">
          <div><span>{t('motivation.minutes')}</span><b>{totalMin}</b></div>
          <div><span>{t('nutrition.kcal')}</span><b>{formatNombre(totalKcal, l, 0)}</b></div>
          <div><span>km</span><b>{formatNombre(totalKm, l)}</b></div>
        </div>
        <p className="texte-doux petit">{t('motivation.oms')}</p>
      </Carte>

      {erreur && !donnees ? <Message ton="erreur">{estErreurReseau(erreur) ? t('common.erreur_reseau') : t('common.erreur')}</Message> : null}

      <Carte titre={t('motivation.mes_activites')}>
        {donnees?.length ? (
          <ul className="liste-mesures">
            {donnees.map(a => (
              <li key={a.id}>
                <div className="ligne-mesure ligne-mesure-detail">
                  <span className="ligne-date"><b>{ACTIVITE_PAR_ID[a.type]?.icone} {t(`motivation.a_${a.type}`, { defaultValue: a.type })}</b></span>
                  <span className="texte-doux petit">
                    {formatDate(a.date, l, { weekday: 'short', day: 'numeric', month: 'short' })} · {a.duree_min} min
                    {a.distance_km ? ` · ${formatNombre(a.distance_km, l)} km` : ''} · {formatNombre(a.kcal, l, 0)} {t('nutrition.kcal')} · {t(`motivation.i_${a.intensite}`)}
                  </span>
                </div>
                <SupprimerLigne libelle={t('progres.supprimer')} onConfirmer={() => supprimer(a.id)} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="texte-doux">{donnees ? t('motivation.aucune_activite') : t('common.chargement')}</p>
        )}
      </Carte>
      <p className="texte-doux petit">{t('motivation.source_met')}</p>
    </Ecran>
  );
}
