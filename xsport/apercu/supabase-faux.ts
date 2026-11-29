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

const tables: Record<string, unknown[]> = { xs_pesees: pesees, xs_mensurations: mensurations, xs_photos: photos };
const couleurs: Record<string, string> = { a: '#3a4a2a', b: '#2a3a4a', c: '#4a3a2a', d: '#3a2a4a' };
const image = (chemin: string) => {
  const c = couleurs[chemin.slice(-1)] || '#333';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><rect width="300" height="400" fill="${c}"/><circle cx="150" cy="95" r="42" fill="#ffffff22"/><path d="M80 380 Q85 190 150 170 Q215 190 220 380Z" fill="#ffffff22"/></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
};

const requete = (table: string) => {
  const r = { data: tables[table] || [], error: null };
  const chaine: Record<string, unknown> = {
    select: () => chaine, order: () => chaine, limit: () => chaine, eq: () => chaine,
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
  rpc: async (nom: string) => (nom === 'xs_moi' || nom.startsWith('xs_') ? { data: nom.includes('photo') ? null : moi, error: null } : { data: null, error: null }),
  from: (table: string) => requete(table),
  storage: {
    from: () => ({
      createSignedUrl: async (chemin: string) => ({ data: { signedUrl: image(chemin) } }),
      upload: async () => ({ error: null }),
      remove: async () => ({ error: null })
    })
  }
};
