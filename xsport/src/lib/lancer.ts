// Démarrer une séance : récupère « la dernière fois » de chaque exercice puis prépare la séance en cours.
import { PAR_ID } from '../exercices/catalogue';
import type { ExoProgramme } from '../exercices/modeles';
import { chargerHistorique } from './donnees';
import { historiqueParExercice, type Historique } from './entrainement';
import { demarrer, exoDepuisProgramme, exoLibre, nouvelleSeance } from './seance';

const mesure = (ex: string) => PAR_ID[ex]?.mesure ?? 'charge';

/** Historique des exercices ; sans réseau, la séance démarre quand même (sans pré-remplissage) */
export async function historiques(ids: string[]): Promise<Record<string, Historique>> {
  try {
    return historiqueParExercice(await chargerHistorique(ids), mesure);
  } catch {
    return {};
  }
}

export async function lancerSeance(uid: string, nom: string, exos: ExoProgramme[], programmeId: string | null, jour: number | null) {
  const h = await historiques(exos.map(x => x.ex));
  demarrer(nouvelleSeance(uid, nom, exos.map(x => exoDepuisProgramme(x, h[x.ex])), programmeId, jour));
}

export async function lancerSeanceLibre(uid: string, nom: string) {
  demarrer(nouvelleSeance(uid, nom, []));
}

export async function exoAjoute(ex: string) {
  const h = await historiques([ex]);
  return exoLibre(ex, h[ex]);
}
