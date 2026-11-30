import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/session';
import { usePesees, useProgrammes, useSeances } from '../lib/donnees';
import { prochainJour } from '../lib/entrainement';
import { aujourdhuiIso } from '../lib/progres';
import { formatNombre, plusJours } from '../lib/utils';
import { langueActuelle } from '../i18n';
import { useEau, useJournal } from '../nutrition/donnees';
import { useObjectifs } from '../nutrition/hooks';
import { useProgression } from '../motivation/donnees';
import { nomExercice, useTextes } from '../exercices/catalogue';
import { conseils, type DonneesConseils } from '../assistant/conseils';
import { Carte } from './ui';

const ICONES = { bravo: '🎉', conseil: '💡', rappel: '⏰' } as const;

/** Accueil : les conseils de l'assistant (3 au plus) et le lien vers l'aide */
export function CarteConseils() {
  const { t } = useTranslation();
  const l = langueActuelle();
  const textes = useTextes(l);
  const { moi, session } = useSession();
  const auj = aujourdhuiIso();
  const { donnees: seances } = useSeances();
  const { donnees: pesees } = usePesees();
  const { donnees: programmes } = useProgrammes();
  const { donnees: progression } = useProgression();
  const { donnees: repas } = useJournal(plusJours(auj, -6));
  const { donnees: eau } = useEau(plusJours(auj, -6));
  const { objectifs } = useObjectifs();
  const [series, setSeries] = useState<DonneesConseils['series'] | null>(null);

  useEffect(() => {
    if (!session) return;
    let actif = true;
    supabase.from('xs_series').select('exercice,date,record').gte('date', plusJours(auj, -30)).limit(3000)
      .then(({ data }) => actif && setSeries((data || []) as DonneesConseils['series']), () => actif && setSeries([]));
    return () => {
      actif = false;
    };
  }, [session, auj]);

  const liste = useMemo(() => {
    if (!seances || !pesees || !series) return null;
    const actif = programmes?.find(p => p.actif) ?? null;
    const i = actif ? prochainJour(actif.id, actif.contenu.jours.length, seances) : -1;
    return conseils({
      aujourdhui: new Date(),
      seances,
      series,
      pesees,
      objectif: moi?.profil?.objectif ?? null,
      repas: repas || [],
      objectifProteines: objectifs?.proteines || null,
      eau: eau || {},
      objectifEau: objectifs?.eau_verres || null,
      seancesSemaine: progression ? Number(progression.stats.semaine_seances ?? 0) : null,
      objectifSeances: progression?.objectifs.seances ?? null,
      prochaine: actif && i >= 0 ? { jour: actif.contenu.jours[i].nom, programme: actif.nom, id: actif.id } : null
    });
  }, [seances, pesees, series, programmes, repas, eau, objectifs, progression, moi?.profil?.objectif]);

  if (!liste) return null;
  const params = (p: Record<string, string | number> = {}) => ({
    ...p,
    ...(p.exercice ? { exercice: nomExercice(textes, String(p.exercice)) } : {}),
    ...(p.groupe ? { groupe: t(`exo.g_${p.groupe}`) } : {}),
    ...(p.kg !== undefined ? { kg: formatNombre(Number(p.kg), l) } : {}),
    count: Number(p.n ?? p.reste ?? 0)
  });

  return (
    <Carte titre={t('aide.mes_conseils')} action={<Link className="lien-carte" to="/aide">{t('aide.une_question')}</Link>}>
      {liste.length ? (
        <ul className="conseils">
          {liste.map(c => (
            <li key={c.id} className={`conseil conseil-${c.ton}`}>
              <span aria-hidden="true">{ICONES[c.ton]}</span>
              {c.lien ? <Link to={c.lien}>{t(`aide.${c.cle}`, params(c.params))}</Link> : <span>{t(`aide.${c.cle}`, params(c.params))}</span>}
            </li>
          ))}
        </ul>
      ) : <p className="texte-doux">{t('aide.aucun_conseil')}</p>}
    </Carte>
  );
}
