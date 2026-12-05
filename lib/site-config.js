// Réglages du site public (contact, réseaux, services, sports, logo)
// Sur Vercel, les fichiers du serveur sont en lecture seule : on ne peut plus écrire config/site.json.
// Les réglages modifiés dans /admin sont donc rangés dans Supabase (table parametres) :
//   cle 'site_web'  → JSON des réglages (fusionné par-dessus config/site.json, qui sert de valeurs par défaut)
//   cle 'site_logo' → logo envoyé (data:image/...;base64,...), servi par GET /site-logo
const fs   = require('fs');
const path = require('path');

const DEFAUTS = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/site.json'), 'utf8'));
// Même adresse par défaut que routes/iclock.js et routes/api.js (SUPABASE_URL n'est pas obligatoire sur Vercel)
const URL_SB  = () => (process.env.SUPABASE_URL || 'https://darwktarjsaameqianyi.supabase.co').replace(/\/$/, '');

function entetes() {
  const cle = process.env.SUPABASE_SERVICE_KEY || '';
  if (!cle) throw new Error('SUPABASE_SERVICE_KEY absente (Vercel → Settings → Environment Variables).');
  const h = { apikey: cle, 'Content-Type': 'application/json' };
  if (!cle.startsWith('sb_')) h.Authorization = 'Bearer ' + cle;   // ancienne clé JWT
  return h;
}

async function lireParam(cle) {
  const r = await fetch(`${URL_SB()}/rest/v1/parametres?cle=eq.${encodeURIComponent(cle)}&select=valeur`, { headers: entetes() });
  if (!r.ok) throw new Error(`Lecture ${cle} : ${r.status} ${(await r.text()).slice(0, 200)}`);
  const rows = await r.json();
  return rows[0]?.valeur ?? null;
}

async function ecrireParam(cle, valeur) {
  const r = await fetch(`${URL_SB()}/rest/v1/parametres?on_conflict=cle`, {
    method: 'POST',
    headers: { ...entetes(), Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ cle, valeur, updated_at: new Date().toISOString() })
  });
  if (!r.ok) throw new Error(`Enregistrement ${cle} : ${r.status} ${(await r.text()).slice(0, 200)}`);
}

async function supprimerParam(cle) {
  const r = await fetch(`${URL_SB()}/rest/v1/parametres?cle=eq.${encodeURIComponent(cle)}`, { method: 'DELETE', headers: entetes() });
  if (!r.ok) throw new Error(`Suppression ${cle} : ${r.status} ${(await r.text()).slice(0, 200)}`);
}

// Petit cache (la page d'accueil est très visitée) ; vidé à chaque enregistrement
let cache = null, cacheT = 0;
const CACHE_MS = 60 * 1000;

function completer(s) {
  const site = { ...DEFAUTS, ...s };
  site.social = { ...DEFAUTS.social, ...(s.social || {}) };
  site.sports = { ...DEFAUTS.sports, ...(s.sports || {}) };
  if (!Array.isArray(site.phones) || !site.phones.length) site.phones = DEFAUTS.phones;   // la page d'accueil a besoin d'au moins un numéro
  if (!Array.isArray(site.services)) site.services = DEFAUTS.services;
  return site;
}

async function getSite() {
  if (cache && Date.now() - cacheT < CACHE_MS) return cache;
  let enregistre = {};
  try {
    const v = await lireParam('site_web');
    if (v) enregistre = JSON.parse(v);
  } catch (e) {
    console.warn('Réglages du site : valeurs par défaut utilisées —', e.message);
    if (cache) return cache;
  }
  cache = completer(enregistre); cacheT = Date.now();
  return cache;
}

// Enregistre seulement ce qui diffère des valeurs par défaut n'a pas d'intérêt : on garde tout l'objet modifiable
async function saveSite(site) {
  const { name, tagline, logo, phones, email, address, social, services, sports } = site;
  await ecrireParam('site_web', JSON.stringify({ name, tagline, logo, phones, email, address, social, services, sports }));
  cache = null;
}

async function saveLogo(fichier) {
  const dataUrl = `data:${fichier.mimetype};base64,${fichier.buffer.toString('base64')}`;
  await ecrireParam('site_logo', dataUrl);
  const site = await getSite();
  await saveSite({ ...site, logo: '/site-logo?v=' + Date.now() });
}

async function removeLogo() {
  await supprimerParam('site_logo');
  const site = await getSite();
  await saveSite({ ...site, logo: null });
}

// Logo envoyé depuis /admin : { type, buffer } ou null
async function lireLogo() {
  const v = await lireParam('site_logo');
  const m = /^data:([^;]+);base64,(.*)$/s.exec(v || '');
  return m ? { type: m[1], buffer: Buffer.from(m[2], 'base64') } : null;
}

// Planning public : les séances saisies dans l'application de gestion (sport, jour, heures — rien de personnel)
const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
let cachePl = null, cachePlT = 0;
async function getPlanning() {
  if (cachePl && Date.now() - cachePlT < 5 * 60 * 1000) return cachePl;
  try {
    const r = await fetch(`${URL_SB()}/rest/v1/planning?select=sport,jour,heure_debut,heure_fin&order=heure_debut`, { headers: entetes() });
    if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`);
    const hm = h => String(h || '').slice(0, 5);
    let lignes = (await r.json())
      .map(x => ({ sport: String(x.sport || '').trim(), jour: String(x.jour || '').trim(), debut: hm(x.heure_debut), fin: hm(x.heure_fin) }))
      .filter(x => x.sport && JOURS.includes(x.jour) && x.debut);
    // Horaires propres au site (config/planning-site.json) : remplacent ceux de ces sports, sans toucher aux portes
    const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
    let remplacer = {};
    try { remplacer = require('../config/planning-site.json').remplacer || {}; } catch (_) {}
    const cles = Object.keys(remplacer).map(norm);
    lignes = lignes.filter(x => !cles.includes(norm(x.sport)));
    for (const [sport, seances] of Object.entries(remplacer))
      (seances || []).forEach(x => { if (JOURS.includes(x.jour) && x.debut) lignes.push({ sport, jour: x.jour, debut: x.debut, fin: x.fin || '' }); });
    cachePl = JOURS.map(jour => ({ jour, seances: lignes.filter(x => x.jour === jour).sort((a, b) => a.debut.localeCompare(b.debut)) }));
  } catch (e) {
    console.warn('Planning public indisponible —', e.message);
    if (!cachePl) return JOURS.map(jour => ({ jour, seances: [] }));
    return cachePl;
  }
  cachePlT = Date.now();
  return cachePl;
}

// Photos de la galerie : fichiers déposés dans public/images/galerie (rubrique masquée tant qu'il n'y en a pas)
function getGalerie() {
  try {
    return fs.readdirSync(path.join(__dirname, '../public/images/galerie'))
      .filter(f => /\.(webp|jpe?g|png)$/i.test(f)).sort().map(f => '/images/galerie/' + f);
  } catch (_) { return []; }
}

module.exports = { getSite, saveSite, saveLogo, removeLogo, lireLogo, getPlanning, getGalerie };
