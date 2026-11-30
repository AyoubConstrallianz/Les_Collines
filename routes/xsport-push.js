// ════════════════════════════════════════════════════════════════
// XSPORT — notifications sur le téléphone, rappels du jour, suppression du compte par l'adhérent
//   Variables Vercel : XSPORT_VAPID_PUBLIC, XSPORT_VAPID_PRIVATE (notifications), CRON_SECRET (rappel quotidien),
//   SUPABASE_SERVICE_KEY (déjà présente).
//   Les notifications ne contiennent jamais de données de santé ni le texte des messages (visible sur l'écran
//   verrouillé) : prénom de l'expéditeur, titre et début d'une annonce, ou rappel général.
// ════════════════════════════════════════════════════════════════
const express = require('express');
const webpush = require('web-push');
const router  = express.Router();

const SUPABASE_URL      = process.env.SUPABASE_URL      || 'https://darwktarjsaameqianyi.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_ltLpJObbU2HXbbZbwA4dgg_sGFg5BAc';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

router.use(express.json({ limit: '10kb' }));

class Erreur extends Error { constructor(code, message) { super(message); this.code = code; } }
const gerer = fn => async (req, res) => {
  try { res.json(await fn(req, res)); }
  catch (e) {
    const code = e instanceof Erreur && e.code >= 400 && e.code < 600 ? e.code : 500;
    if (code >= 500) console.error('[xsport-push]', e);
    res.status(code).json({ error: e.message || 'Erreur inconnue' });
  }
};

// ── Supabase avec la clé secrète ──
function entetesService() {
  const cle = process.env.SUPABASE_SERVICE_KEY || '';
  if (!cle) throw new Erreur(503, 'SUPABASE_SERVICE_KEY absente.');
  const h = { apikey: cle, 'Content-Type': 'application/json' };
  if (!cle.startsWith('sb_')) h.Authorization = 'Bearer ' + cle;
  return h;
}
async function sb(chemin, { method = 'GET', body, headers = {} } = {}) {
  const r = await fetch(SUPABASE_URL + chemin, { method, headers: { ...entetesService(), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const txt = await r.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
  if (!r.ok) throw new Erreur(r.status, String((data && (data.message || data.msg || data.error)) || txt || r.statusText).slice(0, 300));
  return data;
}

// Utilisateur connecté (jeton de l'application)
async function utilisateur(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) throw new Erreur(401, 'Non connecté.');
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token } });
  if (!r.ok) throw new Erreur(401, 'Session expirée, reconnectez-vous.');
  return { user: await r.json(), token };
}
async function estSuperAdmin(token) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_my_role`, { method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: '{}' });
  return r.ok && (await r.json()) === 'super_admin';
}

// ── Textes des notifications (FR / AR / EN) ──
const UNITES = {
  fr: { seances: 'séance(s)', jours_actifs: "jour(s) d'entraînement", cardio_min: 'min de cardio', activites: 'activité(s)', jours_nutrition: 'jour(s) de repas notés', volume_kg: 'kg' },
  // arabe : [singulier, pluriel de 3 à 10]
  ar: { seances: ['حصة', 'حصص'], jours_actifs: ['يوم تدريب', 'أيام تدريب'], cardio_min: ['دقيقة كارديو', 'دقائق كارديو'], activites: ['نشاط', 'أنشطة'], jours_nutrition: ['يوم وجبات مسجلة', 'أيام وجبات مسجلة'], volume_kg: ['كغ', 'كغ'] },
  en: { seances: 'workout(s)', jours_actifs: 'training day(s)', cardio_min: 'min of cardio', activites: 'activity(ies)', jours_nutrition: 'day(s) of logged meals', volume_kg: 'kg' }
};
const TEXTES = {
  fr: {
    annonce: t => `Les Collines · ${t}`,
    message: 'vous a envoyé un message.',
    inactivite: n => ({ title: "On s'y remet ?", body: `Pas de séance depuis ${n} jours. Une petite séance aujourd'hui ?` }),
    defi: (titre, reste) => ({ title: `Défi « ${titre} »`, body: `Plus que 2 jours ! Encore ${reste} pour le réussir.` }),
    pesee: { title: 'Pesée de la semaine', body: 'Notez votre poids pour suivre votre progression.' }
  },
  ar: {
    annonce: t => `Les Collines · ${t}`,
    message: 'أرسل لك رسالة.',
    inactivite: n => ({ title: 'نعود إلى التمرين؟', body: `لا حصة منذ ${n} أيام. ما رأيك في حصة قصيرة اليوم؟` }),
    defi: (titre, reste) => ({ title: `تحدي «${titre}»`, body: `بقي يومان فقط! بقي ${reste} للنجاح فيه.` }),
    pesee: { title: 'وزن الأسبوع', body: 'سجّل وزنك لمتابعة تقدّمك.' }
  },
  en: {
    annonce: t => `Les Collines · ${t}`,
    message: 'sent you a message.',
    inactivite: n => ({ title: 'Back at it?', body: `No workout for ${n} days. How about a short one today?` }),
    defi: (titre, reste) => ({ title: `Challenge “${titre}”`, body: `Only 2 days left! ${reste} more to complete it.` }),
    pesee: { title: 'Weekly weigh-in', body: 'Log your weight to track your progress.' }
  }
};
const langueDe = l => (TEXTES[l] ? l : 'fr');
const court = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const base = role => (role === 'coach' ? '/xsport/coach' : '/xsport');

/** Contenu d'un rappel du jour (préparé par xs_rappels_du_jour) */
function contenuRappel(r) {
  const l = langueDe(r.langue);
  const T = TEXTES[l];
  if (r.type === 'inactivite') return { ...T.inactivite(r.jours), url: '/xsport/entrainement', tag: 'rappel-inactivite' };
  if (r.type === 'pesee') return { ...T.pesee, url: '/xsport/progres?ajouter=1', tag: 'rappel-pesee' };
  if (r.type === 'defi') {
    const reste = Math.max(0, Math.ceil(Number(r.cible) - Number(r.valeur)));
    const u = UNITES[l][r.metrique] || '';
    const unite = Array.isArray(u) ? u[reste >= 3 && reste <= 10 ? 1 : 0] : u;
    return { ...T.defi(court(r.titre, 60), `${reste} ${unite}`.trim()), url: `/xsport/motivation/defis/${r.defi_id}`, tag: `rappel-defi-${r.defi_id}` };
  }
  return null;
}

// ── Envoi ──
function configurer() {
  const pub = process.env.XSPORT_VAPID_PUBLIC, priv = process.env.XSPORT_VAPID_PRIVATE;
  if (!pub || !priv) throw new Erreur(503, 'Notifications non configurées (XSPORT_VAPID_PUBLIC / XSPORT_VAPID_PRIVATE).');
  webpush.setVapidDetails('https://www.lescollinesfitness.com/xsport', pub, priv);
}

/** Envoie à tous les téléphones de ces comptes ; supprime les abonnements expirés. Renvoie le nombre d'envois réussis. */
async function envoyer(abonnements, contenuPour) {
  let reussis = 0;
  for (let i = 0; i < abonnements.length; i += 25) {
    const lot = abonnements.slice(i, i + 25);
    const res = await Promise.allSettled(lot.map(a => {
      const c = contenuPour(a);
      if (!c) return Promise.resolve(null);
      return webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } },
        JSON.stringify({ ...c, lang: a.langue, dir: a.langue === 'ar' ? 'rtl' : 'ltr' }), { TTL: 86400, urgency: c.urgent ? 'high' : 'normal' });
    }));
    const expires = [];
    res.forEach((r, k) => {
      if (r.status === 'fulfilled' && r.value) reussis++;
      if (r.status === 'rejected' && [404, 410].includes(r.reason && r.reason.statusCode)) expires.push(lot[k].id);
    });
    if (expires.length) await sb(`/rest/v1/xs_push_abonnements?id=in.(${expires.join(',')})`, { method: 'DELETE' }).catch(() => {});
  }
  return reussis;
}

/** Abonnements des comptes actifs (avec langue, rôle et préférences) */
async function abonnementsDe(userIds) {
  const filtre = userIds ? `&user_id=in.(${userIds.filter(u => UUID.test(u)).join(',')})` : '';
  if (userIds && !userIds.length) return [];
  const [abos, comptes] = await Promise.all([
    sb(`/rest/v1/xs_push_abonnements?select=id,user_id,endpoint,p256dh,auth${filtre}`),
    sb(`/rest/v1/xs_comptes?select=user_id,langue,role,notifs,statut&statut=eq.actif${filtre}`)
  ]);
  const parId = new Map((comptes || []).map(c => [c.user_id, c]));
  return (abos || []).filter(a => parId.has(a.user_id)).map(a => ({ ...a, ...parId.get(a.user_id) }));
}
const accepte = (a, type) => !a.notifs || a.notifs[type] !== false;

// ════════════════════════════════════════════════════════════════
// Routes
// ════════════════════════════════════════════════════════════════

// Clé publique (nécessaire au téléphone pour s'abonner)
router.get('/push/cle', (req, res) => {
  const cle = process.env.XSPORT_VAPID_PUBLIC || '';
  if (!cle) return res.status(503).json({ error: 'Notifications non configurées.' });
  res.set('Cache-Control', 'public, max-age=3600').json({ cle });
});

// Nouveau message : prévient le destinataire (appelé par l'application juste après l'envoi)
router.post('/push/message', gerer(async req => {
  const { user } = await utilisateur(req);
  const id = Number((req.body || {}).id);
  if (!Number.isInteger(id) || id <= 0) throw new Erreur(400, 'Message invalide.');
  const [m] = await sb(`/rest/v1/xs_messages?id=eq.${id}&select=id,adherent,coach,auteur,texte,created_at,notifie_le`);
  if (!m || m.auteur !== user.id) throw new Erreur(404, 'Message introuvable.');
  if (m.notifie_le || Date.now() - new Date(m.created_at).getTime() > 10 * 60000) return { ok: true, envoyes: 0 };
  await sb(`/rest/v1/xs_messages?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { notifie_le: new Date().toISOString() } });
  configurer();
  const destinataire = m.auteur === m.adherent ? m.coach : m.adherent;
  const [auteur] = await sb(`/rest/v1/xs_comptes?user_id=eq.${m.auteur}&select=client_id,employe_id`);
  let prenom = 'XSPORT';
  if (auteur && auteur.client_id) prenom = ((await sb(`/rest/v1/clients?id=eq.${auteur.client_id}&select=prenom`))[0] || {}).prenom || prenom;
  else if (auteur && auteur.employe_id) prenom = ((await sb(`/rest/v1/employes?id=eq.${auteur.employe_id}&select=prenom`))[0] || {}).prenom || prenom;
  const abos = (await abonnementsDe([destinataire])).filter(a => accepte(a, 'messages'));
  const envoyes = await envoyer(abos, a => ({ title: prenom, body: `${prenom} ${TEXTES[langueDe(a.langue)].message}`, url: `${base(a.role)}/messages/${m.auteur}`, tag: `msg-${m.auteur}`, urgent: true }));
  return { ok: true, envoyes };
}));

// Nouvelle annonce : prévient tous les comptes (super_admin)
router.post('/push/annonce', gerer(async req => {
  const { token } = await utilisateur(req);
  if (!(await estSuperAdmin(token))) throw new Erreur(403, 'Réservé au super administrateur.');
  const id = Number((req.body || {}).id);
  if (!Number.isInteger(id) || id <= 0) throw new Erreur(400, 'Annonce invalide.');
  const [a] = await sb(`/rest/v1/xs_annonces?id=eq.${id}&select=id,titre,texte,notifie_le`);
  if (!a) throw new Erreur(404, 'Annonce introuvable.');
  if (a.notifie_le) return { ok: true, envoyes: 0 };
  await sb(`/rest/v1/xs_annonces?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { notifie_le: new Date().toISOString() } });
  configurer();
  const abos = (await abonnementsDe(null)).filter(x => accepte(x, 'annonces'));
  const envoyes = await envoyer(abos, x => ({ title: TEXTES[langueDe(x.langue)].annonce(court(a.titre, 60)), body: court(a.texte, 160), url: `${base(x.role)}/messages/annonces`, tag: `annonce-${a.id}` }));
  return { ok: true, envoyes, telephones: abos.length };
}));

// Rappels du jour : appelé une fois par jour par Vercel (vercel.json → crons), avec CRON_SECRET
router.get('/cron/rappels', gerer(async req => {
  const secret = process.env.CRON_SECRET || '';
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) throw new Erreur(401, 'Non autorisé.');
  configurer();
  const rappels = (await sb('/rest/v1/rpc/xs_rappels_du_jour', { method: 'POST', body: {} })) || [];
  const parUser = new Map();
  for (const r of rappels) parUser.set(r.user_id, [...(parUser.get(r.user_id) || []), r]);
  const abos = await abonnementsDe([...parUser.keys()]);
  // Un téléphone reçoit un message par rappel
  const envois = abos.flatMap(a => (parUser.get(a.user_id) || []).map(r => ({ ...a, rappel: r })));
  const envoyes = await envoyer(envois, a => contenuRappel({ ...a.rappel, langue: a.langue }));
  return { ok: true, rappels: rappels.length, envoyes };
}));

// Suppression du compte XSPORT par l'adhérent (mot de passe redemandé). La fiche client n'est pas touchée.
const essais = new Map();
router.post('/compte/supprimer', gerer(async req => {
  const { user } = await utilisateur(req);
  const n = (essais.get(user.id) || []).filter(t => Date.now() - t < 15 * 60000);
  if (n.length >= 5) throw new Erreur(429, 'Trop d’essais, réessayez dans 15 minutes.');
  essais.set(user.id, [...n, Date.now()]);
  const [compte] = await sb(`/rest/v1/xs_comptes?user_id=eq.${user.id}&select=user_id,role`);
  if (!compte) throw new Erreur(404, 'Compte XSPORT introuvable.');
  if (compte.role !== 'adherent') throw new Erreur(403, 'Un compte coach est supprimé par l’administration de la salle.');
  const mdp = String((req.body || {}).mot_de_passe || '');
  const v = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: user.email, password: mdp })
  });
  if (!v.ok) throw new Erreur(403, 'Mot de passe incorrect.');
  // Photos (profil et progression) puis compte : xs_comptes et toutes les données XSPORT suivent (ON DELETE CASCADE)
  const fichiers = await sb('/storage/v1/object/list/xsport', { method: 'POST', body: { prefix: user.id + '/', limit: 1000 } }).catch(() => []);
  const chemins = (Array.isArray(fichiers) ? fichiers : []).filter(f => f && f.name).map(f => `${user.id}/${f.name}`);
  if (chemins.length) await sb('/storage/v1/object/xsport', { method: 'DELETE', body: { prefixes: chemins } }).catch(e => console.error('[xsport-push] photos', e.message));
  await sb(`/auth/v1/admin/users/${user.id}`, { method: 'DELETE' });
  essais.delete(user.id);
  return { ok: true };
}));

module.exports = router;
module.exports._interne = { contenuRappel, court, TEXTES };
