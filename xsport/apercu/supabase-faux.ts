// APERÇU LOCAL UNIQUEMENT (dossier non publié) : faux client Supabase avec des données d'exemple.
const auj = new Date();
const iso = (joursAvant: number) => {
  const d = new Date(auj.getFullYear(), auj.getMonth(), auj.getDate() - joursAvant);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const vide = new URLSearchParams(location.search).has('vide');

const pesees = vide ? [] : Array.from({ length: 22 }, (_, i) => {
  const j = 120 - i * 5.5;
  return { id: i + 1, date: iso(Math.round(j)), poids: Math.round((86.2 - i * 0.27 + Math.sin(i) * 0.5) * 10) / 10 };
});
const mensurations = vide ? [] : [
  { id: 1, date: iso(110), tour_taille: 96, hanches: 104, poitrine: 106, bras: 34, cuisse: 60, mollet: 39, cou: 40, masse_grasse: 24.5 },
  { id: 2, date: iso(60), tour_taille: 93.5, hanches: 102.5, poitrine: 105, bras: 34.5, cuisse: 59, mollet: null, cou: 39.5, masse_grasse: 23 },
  { id: 3, date: iso(4), tour_taille: 90, hanches: 101, poitrine: 104, bras: 35, cuisse: 58, mollet: 38.5, cou: 39, masse_grasse: 21.2 }
];
const photos = vide ? [] : [
  { id: 1, date: iso(110), angle: 'face', path: 'u/progres-a' },
  { id: 2, date: iso(110), angle: 'profil', path: 'u/progres-b' },
  { id: 3, date: iso(4), angle: 'face', path: 'u/progres-c' },
  { id: 4, date: iso(4), angle: 'dos', path: 'u/progres-d' }
];
const dernier = pesees.length ? pesees[pesees.length - 1].poids : null;

const moi = {
  admin: false,
  compte: { statut: 'actif', langue: (navigator.language || 'fr').slice(0, 2), email: 'karim@example.com', consentement_le: iso(120), active_le: iso(120) },
  client: { prenom: 'Karim', nom: 'Benali', numero_adherent: 1342, telephone: '0612345678', date_naissance: '1990-04-12', sexe: 'Homme', date_inscription: '2024-09-02', sports: ['Musculation'] },
  profil: { photo_path: null, telephone: null, date_naissance: '1990-04-12', sexe: 'H', taille_cm: 176, poids_initial: vide ? null : 86.4, poids_actuel: dernier, poids_cible: vide ? null : 78, objectif: 'perte_poids', niveau: 'intermediaire', updated_at: iso(1) },
  abonnement: { type: 'Trimestriel', debut: iso(40), fin: iso(-52), jours_restants: 52, statut: 'actif', historique: [{ type: 'Trimestriel', debut: iso(40), fin: iso(-52) }] }
};

// Entraînement (lot 3) : un programme suivi, quelques séances et leurs séries
const e = (ex: string, series: number, reps: string, repos = 90) => ({ ex, series, reps, repos });
const programmes = vide ? [] : [{
  id: 'p1', nom: 'Full body débutant', modele: 'full_body_debutant', actif: true, updated_at: iso(30),
  contenu: { jours: [
    { nom: 'Séance A', exos: [e('presse_cuisses', 3, '10-12'), e('developpe_couche_halteres', 3, '10-12'), e('tirage_vertical', 3, '10-12'), e('gainage', 3, '30', 45), e('velo', 1, '15', 0)] },
    { nom: 'Séance B', exos: [e('squat_gobelet', 3, '10-12'), e('developpe_incline_machine', 3, '10-12'), e('rowing_haltere', 3, '10-12')] }
  ] }
}];
const heure = (j: number, h: number) => new Date(auj.getFullYear(), auj.getMonth(), auj.getDate() - j, h).toISOString();
const seances = vide ? [] : [
  { id: 's3', programme_id: 'p1', jour: 1, nom: 'Séance B', debut: heure(2, 18), fin: heure(2, 19), duree_s: 3420, volume: 4210, nb_series: 9, ressenti: 4, note: 'Bonne séance' },
  { id: 's2', programme_id: 'p1', jour: 0, nom: 'Séance A', debut: heure(5, 18), fin: heure(5, 19), duree_s: 3180, volume: 5120, nb_series: 13, ressenti: 3, note: null },
  { id: 's1', programme_id: 'p1', jour: 1, nom: 'Séance B', debut: heure(9, 18), fin: heure(9, 19), duree_s: 3300, volume: 3900, nb_series: 9, ressenti: null, note: null }
];
const serie = (seance_id: string, exercice: string, num: number, j: number, kg: number | null, reps: number | null, duree_s: number | null = null) =>
  ({ seance_id, exercice, ordre: 1, num, date: iso(j), record: false, kg, reps, duree_s, distance_km: null });
const series = vide ? [] : [
  serie('s2', 'presse_cuisses', 1, 5, 80, 12), serie('s2', 'presse_cuisses', 2, 5, 90, 10), serie('s2', 'presse_cuisses', 3, 5, 90, 10),
  serie('s2', 'developpe_couche_halteres', 1, 5, 14, 12), serie('s2', 'developpe_couche_halteres', 2, 5, 16, 10), serie('s2', 'developpe_couche_halteres', 3, 5, 16, 9),
  serie('s2', 'tirage_vertical', 1, 5, 45, 12), serie('s2', 'tirage_vertical', 2, 5, 50, 10), serie('s2', 'tirage_vertical', 3, 5, 50, 10),
  serie('s2', 'gainage', 1, 5, null, null, 40), serie('s2', 'gainage', 2, 5, null, null, 35)
];
// ?demo-clic : touche le premier élément de liste (pour voir une fenêtre qui s'ouvre au toucher)
if (new URLSearchParams(location.search).has('demo-clic')) {
  setTimeout(() => (document.querySelector('.exo-ligne') as HTMLElement | null)?.click(), 1500);
}

// ?demo-seance : une séance en cours (2 séries faites, repos en cours) pour voir l'écran de séance
if (new URLSearchParams(location.search).has('demo-seance')) {
  const s = (kg: string, reps: string, fait: boolean, record = false) => ({ kg, reps, duree: '', distance: '', fait, record });
  localStorage.setItem('xs-seance', JSON.stringify({
    id: 'demo', uid: 'u', nom: 'Séance A', programme_id: 'p1', jour: 0, debut: new Date(Date.now() - 23 * 60000).toISOString(),
    reposFin: Date.now() + 75000, reposDuree: 90,
    exos: [
      { ex: 'presse_cuisses', cible: '10-12', repos: 90, series: [s('90', '12', true), s('100', '10', true, true), s('100', '10', false)] },
      { ex: 'developpe_couche_halteres', cible: '10-12', repos: 90, series: [s('16', '10', false), s('16', '10', false), s('16', '10', false)] },
      { ex: 'gainage', cible: '30', repos: 45, series: [{ kg: '', reps: '', duree: '30', distance: '', fait: false }, { kg: '', reps: '', duree: '30', distance: '', fait: false }] },
      { ex: 'velo', cible: '15', repos: 0, series: [{ kg: '', reps: '', duree: '15', distance: '', fait: false }] }
    ]
  }));
}

// Nutrition (lot 4) : journal d'aujourd'hui, d'hier et de la semaine
const ligneRepas = (id: number, j: number, repas: string, aliment: string, nom: string, g: number, portion: string | null, nb: number | null, kcal: number, p: number, gl: number, l: number) =>
  ({ id, date: iso(j), repas, aliment, perso_id: null, nom, quantite_g: g, portion, nb, kcal, proteines: p, glucides: gl, lipides: l, fibres: 1 });
const repas = vide ? [] : [
  ligneRepas(1, 0, 'matin', 'msemen', 'Msemen', 160, 'piece', 2, 578, 10.2, 78, 23.8),
  ligneRepas(2, 0, 'matin', 'the_menthe', 'Thé à la menthe sucré', 300, 'verre', 2, 93, 0, 22.7, 0),
  ligneRepas(3, 0, 'midi', 'tajine_poulet_olives', 'Tajine de poulet aux olives et citron', 350, 'assiette', 1, 656, 58, 5.6, 43.6),
  ligneRepas(4, 0, 'midi', 'khobz', 'Khobz (pain rond marocain)', 95, 'quart', 1, 236, 5.6, 46, 2.5),
  ligneRepas(5, 1, 'soir', 'harira', 'Harira', 300, 'bol', 1, 194, 12.1, 22.4, 5.3),
  ligneRepas(6, 1, 'soir', 'datte', 'Dattes', 24, 'piece', 3, 69, 0.4, 15.5, 0.1),
  ligneRepas(7, 2, 'midi', 'couscous', 'Couscous', 450, 'assiette', 1, 520, 28, 63, 15),
  ligneRepas(8, 3, 'midi', 'riz_blanc', 'Riz blanc cuit', 200, 'assiette', 1, 290, 5.4, 63, 0.6),
  ligneRepas(9, 3, 'soir', 'poulet_filet', 'Blanc de poulet cuit', 130, 'filet', 1, 183, 38, 0, 3.5)
].filter(x => x.date >= iso(6));
const eau = vide ? [] : [{ date: iso(0), verres: 5 }, { date: iso(1), verres: 8 }];

// Motivation (lot 5)
const catalogueBadges = [{"id": "profil_complet", "metrique": "profil_complet", "seuil": 1.0, "points": 10, "ordre": 1}, {"id": "premiere_seance", "metrique": "seances_total", "seuil": 1.0, "points": 10, "ordre": 2}, {"id": "seances_10", "metrique": "seances_total", "seuil": 10.0, "points": 25, "ordre": 3}, {"id": "seances_25", "metrique": "seances_total", "seuil": 25.0, "points": 50, "ordre": 4}, {"id": "seances_50", "metrique": "seances_total", "seuil": 50.0, "points": 100, "ordre": 5}, {"id": "seances_100", "metrique": "seances_total", "seuil": 100.0, "points": 200, "ordre": 6}, {"id": "seances_250", "metrique": "seances_total", "seuil": 250.0, "points": 400, "ordre": 7}, {"id": "premier_programme", "metrique": "programmes_total", "seuil": 1.0, "points": 10, "ordre": 8}, {"id": "premier_record", "metrique": "records_total", "seuil": 1.0, "points": 15, "ordre": 9}, {"id": "records_10", "metrique": "records_total", "seuil": 10.0, "points": 50, "ordre": 10}, {"id": "records_50", "metrique": "records_total", "seuil": 50.0, "points": 150, "ordre": 11}, {"id": "tonne_1", "metrique": "volume_total", "seuil": 1000.0, "points": 15, "ordre": 12}, {"id": "tonnes_10", "metrique": "volume_total", "seuil": 10000.0, "points": 50, "ordre": 13}, {"id": "tonnes_100", "metrique": "volume_total", "seuil": 100000.0, "points": 200, "ordre": 14}, {"id": "semaines_4", "metrique": "semaines_max", "seuil": 4.0, "points": 50, "ordre": 15}, {"id": "semaines_12", "metrique": "semaines_max", "seuil": 12.0, "points": 150, "ordre": 16}, {"id": "semaines_26", "metrique": "semaines_max", "seuil": 26.0, "points": 300, "ordre": 17}, {"id": "mois_12", "metrique": "mois_seances_max", "seuil": 12.0, "points": 75, "ordre": 18}, {"id": "mois_20", "metrique": "mois_seances_max", "seuil": 20.0, "points": 150, "ordre": 19}, {"id": "cardio_5h", "metrique": "cardio_minutes_total", "seuil": 300.0, "points": 25, "ordre": 20}, {"id": "cardio_20h", "metrique": "cardio_minutes_total", "seuil": 1200.0, "points": 75, "ordre": 21}, {"id": "cardio_50h", "metrique": "cardio_minutes_total", "seuil": 3000.0, "points": 200, "ordre": 22}, {"id": "distance_5", "metrique": "distance_max", "seuil": 5.0, "points": 25, "ordre": 23}, {"id": "distance_10", "metrique": "distance_max", "seuil": 10.0, "points": 50, "ordre": 24}, {"id": "distance_21", "metrique": "distance_max", "seuil": 21.1, "points": 150, "ordre": 25}, {"id": "distance_100", "metrique": "distance_totale", "seuil": 100.0, "points": 75, "ordre": 26}, {"id": "touche_a_tout", "metrique": "activites_types", "seuil": 5.0, "points": 25, "ordre": 27}, {"id": "nutrition_7", "metrique": "nutrition_jours_max", "seuil": 7.0, "points": 25, "ordre": 28}, {"id": "nutrition_30", "metrique": "nutrition_jours_max", "seuil": 30.0, "points": 100, "ordre": 29}, {"id": "eau_7", "metrique": "eau_jours_total", "seuil": 7.0, "points": 15, "ordre": 30}, {"id": "eau_30", "metrique": "eau_jours_total", "seuil": 30.0, "points": 50, "ordre": 31}, {"id": "premiere_pesee", "metrique": "pesees_total", "seuil": 1.0, "points": 5, "ordre": 32}, {"id": "pesees_10", "metrique": "pesees_total", "seuil": 10.0, "points": 25, "ordre": 33}, {"id": "premieres_mesures", "metrique": "mensurations_total", "seuil": 1.0, "points": 10, "ordre": 34}, {"id": "premiere_photo", "metrique": "photos_total", "seuil": 1.0, "points": 10, "ordre": 35}, {"id": "objectif_poids", "metrique": "objectif_poids", "seuil": 1.0, "points": 200, "ordre": 36}];
const celebrer = new URLSearchParams(location.search).has('demo-badge');
const progression = {
  stats: { seances_total: 14, records_total: 3, volume_total: 9300, programmes_total: 1, pesees_total: 22, mensurations_total: 3, photos_total: 4,
    activites_total: 6, activites_types: 3, profil_complet: 1, objectif_poids: 0, eau_jours_total: 9, nutrition_jours_total: 12,
    objectif_seances_semaine: 3, cardio_minutes_total: 420, distance_max: 6.2, distance_totale: 31, mois_seances_max: 11,
    semaines_max: 4, semaines_actuelle: 3, nutrition_jours_max: 8, nutrition_jours_actuelle: 4,
    semaine_seances: 2, semaine_cardio_min: 95, semaine_jours_nutrition: 4, semaine_jours_eau: 2, mois_seances: 9 },
  objectifs: { seances: 3, cardio_min: 150, jours_nutrition: 5, jours_eau: 5, personnalises: false },
  badges: ['profil_complet', 'premiere_seance', 'seances_10', 'premier_programme', 'premier_record', 'tonne_1', 'semaines_4', 'cardio_5h', 'distance_5', 'nutrition_7', 'eau_7', 'premiere_pesee', 'pesees_10', 'premieres_mesures', 'premiere_photo']
    .map((id, i) => ({ id, obtenu_le: iso(40 - i * 2) + 'T10:00:00Z', vu: !(celebrer && i >= 13) })),
  points: 640, points_mois: 185, classement: true
};
const classement = [
  { rang: 1, nom: 'Yassine B.', points: 320, seances: 14, moi: false },
  { rang: 2, nom: 'Salma E.', points: 260, seances: 11, moi: false },
  { rang: 3, nom: 'Karim B.', points: 185, seances: 9, moi: true },
  { rang: 4, nom: 'Hamza R.', points: 150, seances: 7, moi: false },
  { rang: 5, nom: 'Imane T.', points: 95, seances: 5, moi: false }
];
const activites = vide ? [] : [
  { id: 1, date: iso(0), type: 'tapis_course', duree_min: 25, distance_km: 4.2, intensite: 'moyenne', kcal: 280, note: null },
  { id: 2, date: iso(2), type: 'boxe', duree_min: 60, distance_km: null, intensite: 'intense', kcal: 1036, note: null },
  { id: 3, date: iso(4), type: 'course', duree_min: 38, distance_km: 6.2, intensite: 'moyenne', kcal: 502, note: null }
];

// Messages et espace coach (lot 6) : ?coach = compte coach, ?admin = portail admin
const modeCoach = new URLSearchParams(location.search).has('coach');
const modeAdmin = new URLSearchParams(location.search).has('admin');
const minutes = (n: number) => new Date(Date.now() - n * 60000).toISOString();
const messages = vide ? [] : [
  { id: 1, adherent: 'u', coach: 'c1', auteur: 'c1', texte: 'Salut Karim ! Bravo pour ta régularité cette semaine 💪', seance_id: null, created_at: minutes(60 * 26), lu_le: minutes(60 * 25) },
  { id: 2, adherent: 'u', coach: 'c1', auteur: 'u', texte: 'Merci coach ! La presse commence à bien monter.', seance_id: null, created_at: minutes(60 * 25), lu_le: minutes(60 * 24) },
  { id: 3, adherent: 'u', coach: 'c1', auteur: 'c1', texte: 'Super séance. Pense à descendre plus bas sur la presse, quitte à baisser un peu la charge.', seance_id: 's2', created_at: minutes(50), lu_le: null },
  { id: 4, adherent: 'u', coach: 'c1', auteur: 'c1', texte: 'Je t’ai préparé un nouveau programme sur 3 jours, regarde dans tes programmes.', seance_id: null, created_at: minutes(12), lu_le: null }
];
const annonces = [
  { id: 2, titre: 'Fermeture exceptionnelle samedi', texte: 'La salle sera fermée samedi de 14 h à 18 h pour l’entretien des machines.\nMerci de votre compréhension !', created_at: minutes(60 * 5) },
  { id: 1, titre: 'Nouveau cours de cross-training', texte: 'Tous les mardis et jeudis à 19 h avec Mehdi.', created_at: minutes(60 * 24 * 6) }
];
const coach = { user_id: 'c1', prenom: 'Mehdi', nom: 'Alaoui', photo_path: null, sports: ['Musculation'], non_lus: 2 };
const adherentsSuivis = [
  { user_id: 'u', prenom: 'Karim', nom: 'Benali', numero: 1342, sports: ['Musculation'], partage: true, photo_path: null, objectif: 'perte_poids', niveau: 'intermediaire', derniere_seance: minutes(60 * 48), seances_semaine: 2, non_lus: 1 },
  { user_id: 'u2', prenom: 'Salma', nom: 'El Idrissi', numero: 1288, sports: ['Musculation', 'Cross-training'], partage: true, photo_path: null, objectif: 'raffermir', niveau: 'debutant', derniere_seance: minutes(60 * 5), seances_semaine: 3, non_lus: 0 },
  { user_id: 'u3', prenom: 'Yassine', nom: 'Bouzid', numero: 1190, sports: ['Musculation'], partage: false, photo_path: null, objectif: null, niveau: null, derniere_seance: null, seances_semaine: null, non_lus: 0 },
  { user_id: 'u4', prenom: 'Imane', nom: 'Tazi', numero: 1401, sports: ['Musculation'], partage: true, photo_path: null, objectif: 'prise_masse', niveau: 'avance', derniere_seance: minutes(60 * 24 * 9), seances_semaine: 0, non_lus: 0 }
];
const conversations = modeCoach
  ? adherentsSuivis.map((a, i) => ({ avec: a.user_id, prenom: a.prenom, nom: a.nom, photo_path: null, actif: true, dernier_texte: i === 0 ? 'Merci coach ! La presse commence à bien monter.' : null, dernier_le: i === 0 ? minutes(60 * 25) : null, dernier_de_moi: false, non_lus: a.non_lus }))
  : [{ avec: 'c1', prenom: 'Mehdi', nom: 'Alaoui', photo_path: null, actif: true, dernier_texte: messages[3]?.texte ?? null, dernier_le: messages[3]?.created_at ?? null, dernier_de_moi: false, non_lus: 2 }];
const coachsAdmin = [
  { employe_id: 'e1', prenom: 'Mehdi', nom: 'Alaoui', poste: 'Coach', actif: true, sports: ['Musculation', 'Cross-training'], adherents: 4, xs_statut: 'actif', xs_email: 'mehdi@example.com', invite_le: minutes(60 * 24 * 3), active_le: minutes(60 * 24 * 2) },
  { employe_id: 'e2', prenom: 'Nadia', nom: 'Berrada', poste: 'Coach', actif: true, sports: ['Zumba', 'Yoga'], adherents: 0, xs_statut: 'invite', xs_email: 'nadia@example.com', invite_le: minutes(60 * 24), active_le: null },
  { employe_id: 'e3', prenom: 'Omar', nom: 'Kettani', poste: 'Coach', actif: true, sports: ['Boxe'], adherents: 0, xs_statut: null, xs_email: null, invite_le: null, active_le: null },
  { employe_id: 'e4', prenom: 'Rachid', nom: 'Amrani', poste: 'Coach', actif: true, sports: [], adherents: 0, xs_statut: null, xs_email: null, invite_le: null, active_le: null }
];
if (modeCoach) {
  Object.assign(moi, { compte: { statut: 'actif', langue: moi.compte.langue, role: 'coach', email: 'mehdi@example.com', consentement_le: iso(3), active_le: iso(3) },
    coach: { prenom: 'Mehdi', nom: 'Alaoui', sports: ['Musculation', 'Cross-training'] }, profil: { photo_path: null } });
  delete (moi as Record<string, unknown>).client;
  delete (moi as Record<string, unknown>).abonnement;
} else {
  Object.assign(moi.compte, { role: 'adherent', partage_coach: true });
}
if (modeAdmin) Object.assign(moi, { admin: true, compte: null });

// Machines, médias et défis (lot 7)
const machines = [
  { id: 'm1', code: 'a1b2c3d4', nom: 'Presse à cuisses 45°', zone: 'Plateau musculation, fond à droite', description: 'Dossier au cran 3.\nPieds à largeur de hanches, au milieu de la plateforme.\nNe verrouillez pas les genoux en haut.', photo_path: null, exercices: ['presse_cuisses', 'mollets_assis'], actif: true },
  { id: 'm2', code: 'e5f6a7b8', nom: 'Poulie haute', zone: 'Plateau musculation', description: null, photo_path: null, exercices: ['tirage_vertical', 'extension_triceps_poulie'], actif: true },
  { id: 'm3', code: 'c9d0e1f2', nom: 'Rameur Concept2', zone: 'Espace cardio', description: 'Réglez la sangle sur le haut du pied.', photo_path: null, exercices: ['rameur'], actif: false }
];
const medias = [{ exercice: 'presse_cuisses', photo_path: null, youtube: 'dQw4w9WgXcQ' }];
const defis = [
  { id: 1, titre: 'Défi de décembre', description: '12 séances avant la fin de l’année : on finit 2026 en forme !', metrique: 'seances', cible: 12, debut: iso(0).slice(0, 8) + '01', fin: iso(0).slice(0, 8) + '28', points: 100, etat: 'en_cours', participe: true, reussi_le: null, valeur: 5, participants: 14 },
  { id: 2, titre: '600 minutes de cardio', description: null, metrique: 'cardio_min', cible: 600, debut: iso(5), fin: iso(-25), points: 80, etat: 'en_cours', participe: false, reussi_le: null, valeur: 95, participants: 6 },
  { id: 3, titre: 'Nutrition en janvier', description: 'Notez vos repas 20 jours en janvier.', metrique: 'jours_nutrition', cible: 20, debut: iso(-32), fin: iso(-62), points: 50, etat: 'a_venir', participe: false, reussi_le: null, valeur: 0, participants: 2 }
];
const classementDefi = [
  { rang: 1, nom: 'Salma E.', valeur: 9, reussi: false, moi: false },
  { rang: 2, nom: 'Yassine B.', valeur: 7, reussi: false, moi: false },
  { rang: 3, nom: 'Karim B.', valeur: 5, reussi: false, moi: true },
  { rang: 4, nom: 'Imane T.', valeur: 2, reussi: false, moi: false }
];
const statsAdmin = {
  adherents_actifs: 42, adherents_invites: 7, coachs_actifs: 3, actifs_7j: 27, seances_7j: 61, seances_30j: 236, activites_7j: 34, repas_7j: 88, messages_7j: 45, scans_30j: 312,
  par_jour: Array.from({ length: 14 }, (_, i) => ({ date: iso(13 - i), seances: [5, 9, 7, 11, 3, 2, 8, 10, 12, 6, 9, 4, 1, 7][i] })),
  machines: [{ nom: 'Presse à cuisses 45°', scans: 88 }, { nom: 'Poulie haute', scans: 64 }, { nom: 'Rameur Concept2', scans: 41 }, { nom: 'Banc développé couché', scans: 19 }],
  defis: [{ titre: 'Défi de décembre', fin: iso(-20), participants: 14, reussis: 2 }]
};

// Aide et réglages (lot 8)
const faq = [
  { id: 1, ordre: 10, actif: true, question_fr: 'Comment enregistrer une séance ?', reponse_fr: 'Entraînement → choisissez un programme → Démarrer. Cochez chaque série, puis « Terminer ».', question_ar: 'كيف أسجل حصة؟', reponse_ar: 'التمارين ← اختر برنامجًا ← ابدأ. أشّر على كل مجموعة ثم «إنهاء».', question_en: null, reponse_en: null },
  { id: 2, ordre: 20, actif: true, question_fr: 'Que voit mon coach ?', reponse_fr: 'Vos séances, programmes, poids, mensurations et repas, jamais vos photos.', question_ar: null, reponse_ar: null, question_en: 'What does my coach see?', reponse_en: 'Your workouts, programs, weight, measurements and meals, never your photos.' },
  { id: 3, ordre: 30, actif: true, question_fr: 'Comment contacter la salle ?', reponse_fr: 'À l’accueil, au 06 61 09 27 66 ou par e-mail.', question_ar: null, reponse_ar: null, question_en: null, reponse_en: null }
];

const tables: Record<string, unknown[]> = {
  xs_faq: faq, xs_comptes: [{ notifs: { pesee: false } }],
  xs_machines: machines, xs_exercices_medias: medias,
  xs_messages: messages, xs_annonces: annonces, xs_profils: [{ ...moi.profil, user_id: 'u' }],
  xs_badges_catalogue: catalogueBadges, xs_activites: activites,
  xs_repas: repas, xs_eau: eau, xs_nutrition_reglages: [], xs_aliments_perso: vide ? [] : [{ id: 'ap1', nom: 'Yaourt protéiné', kcal: 62, proteines: 10, glucides: 4, lipides: 0.5, fibres: 0, portion_g: 160 }],
  xs_aliments_favoris: vide ? [] : [{ aliment: 'harira' }, { aliment: 'banane' }],
  xs_pesees: pesees, xs_mensurations: mensurations, xs_photos: photos,
  xs_programmes: programmes, xs_seances: seances, xs_series: series, xs_favoris: vide ? [] : [{ exercice: 'presse_cuisses' }, { exercice: 'gainage' }]
};
const couleurs: Record<string, string> = { a: '#3a4a2a', b: '#2a3a4a', c: '#4a3a2a', d: '#3a2a4a' };
const image = (chemin: string) => {
  const c = couleurs[chemin.slice(-1)] || '#333';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><rect width="300" height="400" fill="${c}"/><circle cx="150" cy="95" r="42" fill="#ffffff22"/><path d="M80 380 Q85 190 150 170 Q215 190 220 380Z" fill="#ffffff22"/></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
};

const requete = (table: string) => {
  const r = { data: tables[table] || [], error: null };
  const chaine: Record<string, unknown> = {
    select: () => chaine, order: () => chaine, limit: () => chaine, eq: () => chaine, in: () => chaine, gte: () => chaine, or: () => chaine,
    maybeSingle: () => Promise.resolve({ data: (tables[table] || [])[0] ?? null, error: null }),
    then: (ok: (v: unknown) => unknown) => Promise.resolve(r).then(ok)
  };
  return chaine;
};

export const supabase = {
  auth: {
    getSession: async () => ({ data: { session: { user: { id: 'u', email: 'karim@example.com' } } } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signOut: async () => ({})
  },
  rpc: async (nom: string) => {
    if (nom === 'xs_enregistrer_seance') return { data: { id: 'x', records: [{ ex: 'presse_cuisses', type: 'kg', valeur: 100, avant: 90 }] }, error: null };
    if (nom === 'xs_sauver_programme') return { data: 'p1', error: null };
    if (nom === 'xs_basculer_favori') return { data: true, error: null };
    if (nom === 'xs_progression') return { data: progression, error: null };
    if (nom === 'xs_classement') return { data: classement, error: null };
    if (nom === 'xs_scanner_machine') return { data: machines[0], error: null };
    if (nom === 'xs_defis') return { data: vide ? [] : defis, error: null };
    if (nom === 'xs_defi_classement') return { data: classementDefi, error: null };
    if (nom === 'xs_admin_stats') return { data: statsAdmin, error: null };
    if (nom === 'xs_admin_defis') return { data: defis.map(d => ({ ...d, reussis: 1 })), error: null };
    if (nom === 'xs_export') return { data: { genere_le: new Date().toISOString(), pesees, mensurations, seances, series, repas, activites, messages }, error: null };
    if (nom === 'xs_notifs_maj') return { data: { pesee: false }, error: null };
    if (nom.startsWith('xs_push_') || nom.includes('faq')) return { data: null, error: null };
    if (nom === 'xs_notifications') return { data: { messages: vide ? 0 : modeCoach ? 1 : 2, annonces: 1 }, error: null };
    if (nom === 'xs_mes_coachs') return { data: vide ? [] : [coach], error: null };
    if (nom === 'xs_conversations') return { data: vide ? [] : conversations, error: null };
    if (nom === 'xs_coach_adherents') return { data: vide ? [] : adherentsSuivis, error: null };
    if (nom === 'xs_coach_fiche') return { data: { ...adherentsSuivis[0], date_naissance: '1990-04-12', sexe: 'Homme', progression: { ...progression, objectifs: { ...progression.objectifs, coach: 'Mehdi' } } }, error: null };
    if (nom === 'xs_admin_coachs') return { data: coachsAdmin, error: null };
    if (nom === 'xs_admin_liste') return { data: [], error: null };
    if (nom === 'xs_envoyer_message' || nom === 'xs_admin_annonce') return { data: 99, error: null };
    if (nom.startsWith('xs_coach_') || nom.startsWith('xs_messages') || nom.startsWith('xs_annonces') || nom === 'xs_partage_coach' || nom.startsWith('xs_admin_')) return { data: null, error: null };
    return { data: nom.includes('photo') ? null : moi, error: null };
  },
  from: (table: string) => requete(table),
  channel: () => { const c = { on: () => c, subscribe: () => c }; return c; },
  removeChannel: () => undefined,
  storage: {
    from: () => ({
      createSignedUrl: async (chemin: string) => ({ data: { signedUrl: image(chemin) } }),
      upload: async () => ({ error: null }),
      remove: async () => ({ error: null })
    })
  }
};
