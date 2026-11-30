// ════════════════════════════════════════════════════════════════
// XSPORT — API serveur (invitations des adhérents et des coachs, mot de passe oublié, portail admin)
//   Les actions sur les comptes utilisent la clé secrète Supabase (jamais envoyée au navigateur).
//   Les actions du portail sont réservées au super_admin : son jeton est vérifié à chaque appel.
//   Variables Vercel utilisées : SUPABASE_SERVICE_KEY, GMAIL_USER, GMAIL_APP_PASSWORD
//   (déjà présentes pour les portes et les reçus) ; XSPORT_URL facultative.
// ════════════════════════════════════════════════════════════════
const express    = require('express');
const nodemailer = require('nodemailer');
const router     = express.Router();

const SUPABASE_URL      = process.env.SUPABASE_URL      || 'https://darwktarjsaameqianyi.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_ltLpJObbU2HXbbZbwA4dgg_sGFg5BAc';
const XSPORT_URL        = (process.env.XSPORT_URL || 'https://www.lescollinesfitness.com/xsport').replace(/\/+$/, '');

const UUID  = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const LANGUES = ['fr', 'ar', 'en'];

router.use(express.json({ limit: '20kb' }));

class Erreur extends Error { constructor(code, message) { super(message); this.code = code; } }

// ── Appels Supabase avec la clé secrète ──
function entetesService() {
  const cle = process.env.SUPABASE_SERVICE_KEY || '';
  if (!cle) throw new Erreur(503, 'SUPABASE_SERVICE_KEY absente (Vercel → Settings → Environment Variables).');
  const h = { apikey: cle, 'Content-Type': 'application/json' };
  if (!cle.startsWith('sb_')) h.Authorization = 'Bearer ' + cle;   // ancienne clé JWT
  return h;
}
async function sb(chemin, { method = 'GET', body, headers = {} } = {}) {
  const r = await fetch(SUPABASE_URL + chemin, {
    method, headers: { ...entetesService(), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const txt = await r.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
  if (!r.ok) {
    const msg = (data && (data.msg || data.message || data.error_description || data.error)) || txt || r.statusText;
    const e = new Erreur(r.status, String(msg).slice(0, 300));
    e.supabase = data;
    throw e;
  }
  return data;
}

// ── Vérifie que l'appelant est un super_admin actif ──
async function verifierAdmin(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) throw new Erreur(401, 'Non connecté.');
  const h = { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  const [ru, rr] = await Promise.all([
    fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: h }),
    fetch(`${SUPABASE_URL}/rest/v1/rpc/get_my_role`, { method: 'POST', headers: h, body: '{}' })
  ]);
  if (ru.status === 401 || rr.status === 401) throw new Erreur(401, 'Session expirée, reconnectez-vous.');
  const user = ru.ok ? await ru.json() : null;
  const role = rr.ok ? await rr.json() : null;
  if (!user || role !== 'super_admin') throw new Erreur(403, 'Réservé au super administrateur.');
  return user;
}

// ── Lien personnel : jeton de récupération Supabase, vérifié par l'application ──
async function creerLien(compte, type) {
  const r = await sb('/auth/v1/admin/generate_link', { method: 'POST', body: { type: 'recovery', email: compte.email } });
  const jeton = r.hashed_token || (r.properties && r.properties.hashed_token);
  if (!jeton) throw new Erreur(502, "Supabase n'a pas renvoyé de lien.");
  const p = new URLSearchParams({ t: jeton, type });
  if (compte.prenom) p.set('n', compte.prenom);
  if (compte.coach) p.set('r', 'coach');
  return `${XSPORT_URL}/activer?${p.toString()}`;
}

// ── E-mails (français + arabe) ──
const echap = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function contenuEmail({ prenom, lien, type }) {
  const invite = type === 'invite' || type === 'invite_coach';
  const fr = type === 'invite_coach'
    ? { objet: 'Votre espace coach XSPORT est prêt', intro: "La salle Les Collines vous ouvre votre espace coach XSPORT : suivez les séances et les progrès de vos adhérents, préparez leurs programmes et échangez avec eux.", bouton: 'Créer mon mot de passe' }
    : invite
    ? { objet: 'Votre accès XSPORT est prêt', intro: "La salle Les Collines vous ouvre l'accès à XSPORT, votre application de suivi : séances, nutrition, poids et progrès.", bouton: 'Créer mon mot de passe' }
    : { objet: 'Nouveau mot de passe XSPORT', intro: 'Vous avez demandé à changer votre mot de passe XSPORT.', bouton: 'Choisir un nouveau mot de passe' };
  const ar = type === 'invite_coach'
    ? { objet: 'فضاء المدرب في XSPORT جاهز', intro: 'تفتح لك قاعة Les Collines فضاء المدرب في XSPORT: تابع حصص منخرطيك وتقدّمهم، وأعدّ برامجهم وتواصل معهم.', bouton: 'إنشاء كلمة المرور' }
    : invite
    ? { objet: 'حسابك في XSPORT جاهز', intro: 'تفتح لك قاعة Les Collines حسابك في XSPORT، تطبيقك لمتابعة الحصص والتغذية والوزن والتقدّم.', bouton: 'إنشاء كلمة المرور' }
    : { objet: 'كلمة مرور جديدة لـ XSPORT', intro: 'طلبت تغيير كلمة المرور الخاصة بحسابك في XSPORT.', bouton: 'اختيار كلمة مرور جديدة' };
  const p = echap(prenom || '');
  const bouton = (txt) => `<a href="${echap(lien)}" style="display:inline-block;background:#D9E519;color:#0B0C0A;text-decoration:none;font-weight:800;font-family:Arial,sans-serif;font-size:15px;letter-spacing:.06em;text-transform:uppercase;padding:15px 26px;border-radius:12px">${txt}</a>`;
  const html = `<!doctype html><html><body style="margin:0;background:#F2F3EC;font-family:Arial,Helvetica,sans-serif;color:#1A1C16">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2F3EC;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-radius:16px;overflow:hidden">
<tr><td align="center" style="background:#0B0C0A;padding:28px 20px">
  <div style="font-family:'Arial Black',Arial,sans-serif;font-weight:900;font-size:34px;letter-spacing:.02em;color:#FFFFFF"><span style="color:#D9E519">X</span>SPORT</div>
  <div style="font-size:11px;letter-spacing:.22em;color:#FFFFFF;margin-top:6px">by lesCollines <span style="color:#D9E519;font-weight:700">FITNESS</span></div>
</td></tr>
<tr><td style="padding:26px 24px 8px;font-size:15px;line-height:1.55">
  <p style="margin:0 0 12px">Bonjour ${p},</p>
  <p style="margin:0 0 20px">${fr.intro}</p>
  <p style="margin:0 0 16px">${bouton(fr.bouton)}</p>
  <p style="margin:0 0 6px;font-size:12.5px;color:#61675A">Ce lien est personnel et ne fonctionne qu'une fois. S'il ne marche plus, demandez un nouvel envoi à l'accueil de la salle.</p>
</td></tr>
<tr><td dir="rtl" style="padding:18px 24px 24px;font-size:15px;line-height:1.7;border-top:1px solid #E4E6DC;font-family:Tahoma,Arial,sans-serif;text-align:right">
  <p style="margin:0 0 12px">مرحبًا ${p}،</p>
  <p style="margin:0 0 20px">${ar.intro}</p>
  <p style="margin:0 0 16px">${bouton(ar.bouton)}</p>
  <p style="margin:0;font-size:12.5px;color:#61675A">هذا الرابط شخصي ولا يعمل إلا مرة واحدة.</p>
</td></tr>
<tr><td style="background:#F4F5EF;padding:14px 24px;font-size:12px;color:#61675A;border-top:1px solid #E4E6DC">
  Les Collines des Sports · Résidence Les Collines, Sidi Maarouf, Casablanca · 06 61 09 27 66
</td></tr>
</table></td></tr></table></body></html>`;
  const text = `Bonjour ${prenom || ''},\n\n${fr.intro}\n${fr.bouton} : ${lien}\n\nCe lien est personnel et ne fonctionne qu'une fois.\n\n`
             + `مرحبًا ${prenom || ''}،\n${ar.intro}\n${ar.bouton}: ${lien}\n\n`
             + `Les Collines des Sports · Sidi Maarouf, Casablanca · 06 61 09 27 66`;
  return { objet: `${fr.objet} · ${ar.objet}`, html, text };
}

async function envoyerEmail(to, contenu) {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    throw new Erreur(503, "L'envoi d'e-mails n'est pas configuré (GMAIL_USER / GMAIL_APP_PASSWORD).");
  }
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD }
  });
  await transporter.sendMail({
    from: `"Xsport by lesCollines Fitness" <${process.env.GMAIL_USER}>`,
    to, subject: contenu.objet, html: contenu.html, text: contenu.text
  });
}

// ── Lectures ──
async function lireClient(clientId) {
  const r = await sb(`/rest/v1/clients?id=eq.${clientId}&select=id,prenom,nom,numero_adherent,statut,email`);
  return r && r[0];
}
async function lireCompte(clientId) {
  const r = await sb(`/rest/v1/xs_comptes?client_id=eq.${clientId}&select=*`);
  return r && r[0];
}
async function lireEmploye(employeId) {
  const r = await sb(`/rest/v1/employes?id=eq.${employeId}&select=id,prenom,nom,poste,actif`);
  return r && r[0];
}
// Compte visé par une action du portail : adhérent (client_id) ou coach (employe_id), avec son prénom
async function compteVise(req) {
  const corps = req.body || {};
  if (corps.employe_id !== undefined) {
    const id = String(corps.employe_id || '');
    if (!UUID.test(id)) throw new Erreur(400, 'Coach invalide.');
    const r = await sb(`/rest/v1/xs_comptes?employe_id=eq.${id}&select=*`);
    const compte = r && r[0];
    if (!compte) throw new Erreur(404, "Ce coach n'a pas d'accès XSPORT.");
    const e = await lireEmploye(id);
    return { compte, prenom: e && e.prenom };
  }
  const compte = await lireCompte(clientIdDe(req));
  if (!compte) throw new Erreur(404, "Ce client n'a pas d'accès XSPORT.");
  const client = await lireClient(compte.client_id);
  return { compte, prenom: client && client.prenom };
}
async function prenomDe(compte) {
  if (compte.employe_id) { const e = await lireEmploye(compte.employe_id); return e && e.prenom; }
  if (compte.client_id) { const c = await lireClient(compte.client_id); return c && c.prenom; }
  return '';
}

// Envoie le lien ; si l'e-mail échoue, le compte reste créé et le portail peut renvoyer.
async function envoyerLien(compte, prenom, type) {
  const lien = await creerLien({ email: compte.email, prenom, coach: type === 'invite_coach' }, type === 'invite_coach' ? 'invite' : type);
  try {
    await envoyerEmail(compte.email, contenuEmail({ prenom, lien, type }));
    return { email_envoye: true };
  } catch (e) {
    console.error('[xsport] e-mail', e.message);
    return { email_envoye: false, erreur_email: e.message };
  }
}

const gerer = fn => async (req, res) => {
  try { res.json(await fn(req, res)); }
  catch (e) {
    const code = e instanceof Erreur && e.code >= 400 && e.code < 600 ? e.code : 500;
    if (code >= 500) console.error('[xsport]', e);
    res.status(code).json({ error: e.message || 'Erreur inconnue' });
  }
};

const clientIdDe = req => {
  const id = String((req.body || {}).client_id || '');
  if (!UUID.test(id)) throw new Erreur(400, 'Client invalide.');
  return id;
};

// ════════════════════════════════════════════════════════════════
// PORTAIL ADMIN
// ════════════════════════════════════════════════════════════════

// Inviter un client existant
router.post('/admin/inviter', gerer(async req => {
  const admin = await verifierAdmin(req);
  const clientId = clientIdDe(req);
  const email = String(req.body.email || '').trim().toLowerCase();
  const langue = LANGUES.includes(req.body.langue) ? req.body.langue : 'fr';
  if (!EMAIL.test(email) || email.length > 200) throw new Erreur(400, 'Adresse e-mail invalide.');

  const client = await lireClient(clientId);
  if (!client) throw new Erreur(404, 'Client introuvable.');
  if (client.statut === 'Suspendu') throw new Erreur(409, 'Ce client est suspendu dans la gestion.');
  if (await lireCompte(clientId)) throw new Erreur(409, 'Ce client a déjà un accès XSPORT (utilisez « Renvoyer »).');

  await creerCompte({ email, role: 'adherent', prenom: client.prenom, nom: client.nom,
    ligne: { client_id: clientId, email, langue, statut: 'invite', invite_le: new Date().toISOString(), invite_par: admin.id } });
  const envoi = await envoyerLien({ email }, client.prenom, 'invite');
  return { ok: true, ...envoi };
}));

// Inviter un coach (fiche employé de la gestion)
router.post('/admin/coach/inviter', gerer(async req => {
  const admin = await verifierAdmin(req);
  const employeId = String((req.body || {}).employe_id || '');
  if (!UUID.test(employeId)) throw new Erreur(400, 'Coach invalide.');
  const email = String(req.body.email || '').trim().toLowerCase();
  const langue = LANGUES.includes(req.body.langue) ? req.body.langue : 'fr';
  if (!EMAIL.test(email) || email.length > 200) throw new Erreur(400, 'Adresse e-mail invalide.');

  const employe = await lireEmploye(employeId);
  if (!employe) throw new Erreur(404, 'Employé introuvable.');
  if (employe.actif === false) throw new Erreur(409, "Cet employé n'est plus en poste.");
  const deja = await sb(`/rest/v1/xs_comptes?employe_id=eq.${employeId}&select=user_id`);
  if (deja && deja[0]) throw new Erreur(409, 'Ce coach a déjà un accès XSPORT (utilisez « Renvoyer »).');

  await creerCompte({ email, role: 'coach', prenom: employe.prenom, nom: employe.nom,
    ligne: { role: 'coach', employe_id: employeId, email, langue, statut: 'invite', invite_le: new Date().toISOString(), invite_par: admin.id } });
  const envoi = await envoyerLien({ email }, employe.prenom, 'invite_coach');
  return { ok: true, ...envoi };
}));

// Compte Supabase + ligne xs_comptes ; jamais de profil de gestion
async function creerCompte({ email, role, prenom, nom, ligne }) {
  let user;
  try {
    user = await sb('/auth/v1/admin/users', {
      method: 'POST',
      body: {
        email, email_confirm: true,
        app_metadata: { xsport_role: role },
        user_metadata: { prenom: prenom || '', nom: nom || '' }
      }
    });
  } catch (e) {
    if (e.code === 422 || /already|registered|exists/i.test(e.message)) {
      throw new Erreur(409, 'Cet e-mail est déjà utilisé par un autre compte (personnel ou adhérent).');
    }
    throw e;
  }
  const userId = user && (user.id || (user.user && user.user.id));
  if (!userId) throw new Erreur(502, "Supabase n'a pas renvoyé le compte créé.");

  // Sécurité : un compte XSPORT ne doit jamais avoir de profil de gestion
  await sb(`/rest/v1/profils?id=eq.${userId}`, { method: 'DELETE' });

  try {
    await sb('/rest/v1/xs_comptes', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { user_id: userId, ...ligne } });
  } catch (e) {
    await sb(`/auth/v1/admin/users/${userId}`, { method: 'DELETE' }).catch(() => {});
    throw e;
  }
  return userId;
}

// Renvoyer le lien (invitation non utilisée, ou mot de passe oublié par l'adhérent)
router.post('/admin/renvoyer', gerer(async req => {
  await verifierAdmin(req);
  const { compte, prenom } = await compteVise(req);
  if (compte.statut === 'suspendu') throw new Erreur(409, "L'accès est suspendu : réactivez-le d'abord.");
  await sb(`/rest/v1/xs_comptes?user_id=eq.${compte.user_id}`, {
    method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { invite_le: new Date().toISOString() }
  });
  const type = compte.statut !== 'invite' ? 'reset' : compte.role === 'coach' ? 'invite_coach' : 'invite';
  const envoi = await envoyerLien(compte, prenom, type);
  return { ok: true, ...envoi };
}));

// Suspendre : plus de connexion possible, les données sont gardées
router.post('/admin/suspendre', gerer(async req => {
  await verifierAdmin(req);
  const { compte } = await compteVise(req);
  await sb(`/auth/v1/admin/users/${compte.user_id}`, { method: 'PUT', body: { ban_duration: '876000h' } });
  await sb(`/rest/v1/xs_comptes?user_id=eq.${compte.user_id}`, {
    method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { statut: 'suspendu' }
  });
  return { ok: true };
}));

// Réactiver
router.post('/admin/reactiver', gerer(async req => {
  await verifierAdmin(req);
  const { compte } = await compteVise(req);
  await sb(`/auth/v1/admin/users/${compte.user_id}`, { method: 'PUT', body: { ban_duration: 'none' } });
  await sb(`/rest/v1/xs_comptes?user_id=eq.${compte.user_id}`, {
    method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { statut: compte.active_le ? 'actif' : 'invite' }
  });
  return { ok: true };
}));

// Supprimer l'accès : compte, profil et photos. La fiche client de la gestion n'est pas touchée.
router.post('/admin/supprimer', gerer(async req => {
  await verifierAdmin(req);
  const { compte } = await compteVise(req);
  const fichiers = await sb('/storage/v1/object/list/xsport', {
    method: 'POST', body: { prefix: compte.user_id + '/', limit: 1000 }
  }).catch(() => []);
  const chemins = (Array.isArray(fichiers) ? fichiers : []).filter(f => f && f.name).map(f => `${compte.user_id}/${f.name}`);
  if (chemins.length) {
    await sb('/storage/v1/object/xsport', { method: 'DELETE', body: { prefixes: chemins } }).catch(e => console.error('[xsport] photos', e.message));
  }
  await sb(`/auth/v1/admin/users/${compte.user_id}`, { method: 'DELETE' });   // supprime aussi xs_comptes et xs_profils
  return { ok: true };
}));

// ════════════════════════════════════════════════════════════════
// ADHÉRENT : mot de passe oublié (réponse identique que l'e-mail existe ou non)
// ════════════════════════════════════════════════════════════════
const _dernierEnvoi = new Map();
router.post('/mot-de-passe-oublie', gerer(async req => {
  const email = String((req.body || {}).email || '').trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 200) throw new Erreur(400, 'Adresse e-mail invalide.');
  const now = Date.now();
  if (now - (_dernierEnvoi.get(email) || 0) < 60000) return { ok: true };
  _dernierEnvoi.set(email, now);

  const comptes = await sb(`/rest/v1/xs_comptes?email=eq.${encodeURIComponent(email)}&statut=eq.actif&select=user_id,email,client_id,employe_id`);
  const compte = comptes && comptes[0];
  if (compte) await envoyerLien(compte, await prenomDe(compte), 'reset');
  return { ok: true };
}));

module.exports = router;
// Pour les tests
module.exports._interne = { contenuEmail, echap };
