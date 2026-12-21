export type Langue = 'fr' | 'ar' | 'en';
export type StatutCompte = 'invite' | 'actif' | 'suspendu';
export type StatutAbonnement = 'actif' | 'grace' | 'expire' | 'aucun' | 'suspendu';
export type Objectif = 'perte_poids' | 'prise_masse' | 'force' | 'endurance' | 'raffermir' | 'maintien' | 'condition';
export type Niveau = 'debutant' | 'intermediaire' | 'avance';

export const OBJECTIFS: Objectif[] = ['perte_poids', 'prise_masse', 'force', 'endurance', 'raffermir', 'maintien', 'condition'];
export const NIVEAUX: Niveau[] = ['debutant', 'intermediaire', 'avance'];

export interface Abonnement {
  type: string | null;
  debut: string | null;
  fin: string | null;
  jours_restants: number | null;
  statut: StatutAbonnement;
  /** Jours d'accès aux portes après la fin (réglage Accès & Portes, script 79) ; absent avant le script 79 = 5 */
  grace_jours?: number;
  historique: { type: string; debut: string; fin: string | null }[];
}

export interface Profil {
  photo_path: string | null;
  telephone: string | null;
  date_naissance: string | null;
  sexe: 'F' | 'H' | null;
  taille_cm: number | null;
  poids_initial: number | null;
  poids_actuel: number | null;
  poids_cible: number | null;
  objectif: Objectif | null;
  niveau: Niveau | null;
  updated_at: string;
}

export interface Moi {
  admin: boolean;
  compte: null | {
    statut: StatutCompte;
    langue: Langue;
    role?: 'adherent' | 'coach';
    email?: string;
    consentement_le?: string | null;
    active_le?: string | null;
    /** Adhérent : son coach peut voir ses données (sauf photos) */
    partage_coach?: boolean;
  };
  /** Compte coach : sa fiche employé et ses disciplines */
  coach?: { prenom: string; nom: string; sports: string[] };
  client?: {
    prenom: string;
    nom: string;
    numero_adherent: number | null;
    telephone: string | null;
    date_naissance: string | null;
    sexe: string | null;
    date_inscription: string | null;
    sports: unknown;
  };
  profil?: Profil | null;
  abonnement?: Abonnement;
}

export interface LigneAdmin {
  client_id: string;
  numero: number | null;
  prenom: string;
  nom: string;
  telephone: string | null;
  email_fiche: string | null;
  statut_client: string | null;
  abo_fin: string | null;
  xs_statut: StatutCompte | null;
  xs_email: string | null;
  xs_langue: Langue | null;
  invite_le: string | null;
  active_le: string | null;
}
