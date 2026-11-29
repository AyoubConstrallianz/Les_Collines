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

const tables: Record<string, unknown[]> = {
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
    select: () => chaine, order: () => chaine, limit: () => chaine, eq: () => chaine, in: () => chaine, gte: () => chaine,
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
    return { data: nom.includes('photo') ? null : moi, error: null };
  },
  from: (table: string) => requete(table),
  storage: {
    from: () => ({
      createSignedUrl: async (chemin: string) => ({ data: { signedUrl: image(chemin) } }),
      upload: async () => ({ error: null }),
      remove: async () => ({ error: null })
    })
  }
};
