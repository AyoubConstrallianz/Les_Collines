import { useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Programme } from '../../lib/donnees';
import { coachSauverProgramme, oublier, useDonneesAdherent, useFicheAdherent } from '../../coach/donnees';
import { contenuDepuisModele, MODELE_PAR_ID } from '../../exercices/modeles';
import { Editeur } from '../Programme';
import { Coche, Ecran } from '../../components/ui';

/** Le coach prépare ou modifie un programme pour un adhérent */
export default function CoachProgramme() {
  const { t } = useTranslation();
  const { id = '', pid = '' } = useParams();
  const { donnees: fiche } = useFicheAdherent(id);
  const { donnees: programmes } = useDonneesAdherent<Programme>('xs_programmes', id, { ordre: 'updated_at', max: 30 });
  const [activer, setActiver] = useState(true);
  const retour = `/coach/adherent/${id}?onglet=programmes`;

  const extra = (
    <Coche coche={activer} onChange={setActiver}>{t('coach.faire_suivre', { prenom: fiche?.prenom || '' })}</Coche>
  );
  const sauver = (pId: string | null, nom: string, contenu: Parameters<typeof coachSauverProgramme>[3]) =>
    coachSauverProgramme(id, pId, nom, contenu, activer);
  const fini = () => oublier(`xs_programmes:${id}`);

  if (pid === 'nouveau') {
    return <Editeur initial={{ jours: [{ nom: t('entrainement.jour_n', { n: 1 }), exos: [] }] }} nomInitial="" sauver={sauver} apres={() => retour} onFini={fini} extra={extra} />;
  }
  if (pid.startsWith('modele-')) {
    const m = MODELE_PAR_ID[pid.slice(7)];
    if (!m) return <Navigate to={retour} replace />;
    return <Editeur initial={contenuDepuisModele(m, cle => t(`modeles.${cle}`))} nomInitial={t(`modeles.${m.id}_nom`)} sauver={sauver} apres={() => retour} onFini={fini} extra={extra} />;
  }
  if (!programmes) return <Ecran retour><p className="texte-doux">{t('common.chargement')}</p></Ecran>;
  const p = programmes.find(x => x.id === pid);
  if (!p) return <Navigate to={retour} replace />;
  return <Editeur initial={p.contenu} nomInitial={p.nom} programme={p} sauver={sauver} apres={() => retour} onFini={fini} extra={extra} />;
}
