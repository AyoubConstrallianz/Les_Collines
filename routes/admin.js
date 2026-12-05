const express = require('express');
const router  = express.Router();
const fs      = require('fs');
const path    = require('path');
const multer  = require('multer');
const bcrypt  = require('bcryptjs');
const crypto  = require('crypto');
const auth    = require('../middleware/auth');
const siteCfg = require('../lib/site-config');

const MEMBERS_PATH  = path.join(__dirname, '../data/members.json');
const CONTENT_PATH  = path.join(__dirname, '../data/content.json');
const UPLOADS_DIR   = path.join(__dirname, '../public/uploads');

// ── Helpers ──
// Réglages du site : rangés dans Supabase (fichiers en lecture seule sur Vercel) — voir lib/site-config.js
const { getSite, saveSite } = siteCfg;
const getMembers  = () => JSON.parse(fs.readFileSync(MEMBERS_PATH, 'utf8'));
const saveMembers = d  => fs.writeFileSync(MEMBERS_PATH, JSON.stringify(d, null, 2), 'utf8');
const getContent  = () => JSON.parse(fs.readFileSync(CONTENT_PATH, 'utf8'));
const saveContent = d  => fs.writeFileSync(CONTENT_PATH, JSON.stringify(d, null, 2), 'utf8');
const newId       = () => crypto.randomUUID();

// ── Multer: logo ──
// Gardé en mémoire puis rangé dans Supabase (le disque de Vercel est en lecture seule)
const uploadLogo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024 },
  fileFilter: (req, file, cb) => file.mimetype.startsWith('image/') ? cb(null, true) : cb(new Error('Image uniquement'))
});

// ── Multer: vidéo ──
const videoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(UPLOADS_DIR, 'videos');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname.replace(/\s+/g, '_'))
});
const uploadVideo = multer({
  storage: videoStorage,
  limits: { fileSize: 2 * 1024 * 1024 * 1024 }, // 2GB
  fileFilter: (req, file, cb) => file.mimetype.startsWith('video/') ? cb(null, true) : cb(new Error('Vidéo uniquement'))
});

// ── Multer: programme ──
const progStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(UPLOADS_DIR, 'programmes');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname.replace(/\s+/g, '_'))
});
const uploadProg = multer({
  storage: progStorage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/jpeg','image/png'];
    allowed.includes(file.mimetype) ? cb(null, true) : cb(new Error('Format non supporté'));
  }
});

// ── YouTube helper ──
function getYouTubeId(url) {
  if (!url) return null;
  const regex = /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

// ════════════════════════════════════════════════
// AUTH
// ════════════════════════════════════════════════
router.get('/', (req, res) => {
  if (req.session.admin) return res.redirect('/admin/dashboard');
  res.redirect('/admin/login');
});

router.get('/login', (req, res) => {
  if (req.session.admin) return res.redirect('/admin/dashboard');
  res.render('admin/login', { error: null });
});

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (username === process.env.ADMIN_USER && password === process.env.ADMIN_PASS) {
    req.session.admin = true;
    return res.redirect('/admin/dashboard');
  }
  res.render('admin/login', { error: 'Identifiant ou mot de passe incorrect.' });
});

router.get('/logout', (req, res) => {
  req.session = null;
  res.redirect('/admin/login');
});

// ════════════════════════════════════════════════
// DASHBOARD (site settings)
// ════════════════════════════════════════════════
// Erreur d'enregistrement : retour au tableau de bord avec un message (au lieu de « Internal Server Error »)
const enregistrer = (succes, action) => async (req, res) => {
  try { await action(req); res.redirect('/admin/dashboard?success=' + succes); }
  catch (e) { console.error('Admin site :', e.message); res.redirect('/admin/dashboard?error=' + encodeURIComponent(e.message.slice(0, 160))); }
};

router.get('/dashboard', auth, async (req, res) => {
  res.render('admin/dashboard', { site: await getSite(), success: req.query.success || null, error: req.query.error || null });
});

router.post('/update-contact', auth, enregistrer('contact', async req => {
  const site = await getSite();
  site.phones  = [req.body.phone1, req.body.phone2].map(p => (p || '').trim()).filter(Boolean);
  site.email   = (req.body.email || '').trim()   || site.email;
  site.address = (req.body.address || '').trim() || site.address;
  await saveSite(site);
}));

router.post('/update-social', auth, enregistrer('social', async req => {
  const site = await getSite();
  site.social = { instagram: (req.body.instagram || '').trim(), snapchat: (req.body.snapchat || '').trim(), tiktok: (req.body.tiktok || '').trim() };
  await saveSite(site);
}));

router.post('/update-logo', auth, (req, res, next) => uploadLogo.single('logo')(req, res, err => {
  if (err) return res.redirect('/admin/dashboard?error=' + encodeURIComponent(err.code === 'LIMIT_FILE_SIZE' ? 'Logo trop lourd : 1 Mo maximum.' : err.message));
  next();
}), enregistrer('logo', async req => { if (req.file) await siteCfg.saveLogo(req.file); }));

router.post('/remove-logo', auth, enregistrer('logo', async () => { await siteCfg.removeLogo(); }));

router.post('/update-services', auth, enregistrer('services', async req => {
  const site = await getSite();
  site.services = (req.body.services || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  await saveSite(site);
}));

router.post('/update-sports', auth, enregistrer('sports', async req => {
  const site = await getSite();
  const parse = v => (v || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  site.sports = { martial: parse(req.body.martial), fitness: parse(req.body.fitness), wellbeing: parse(req.body.wellbeing) };
  await saveSite(site);
}));

// ════════════════════════════════════════════════
// ADHÉRENTS
// ════════════════════════════════════════════════
router.get('/adherents', auth, (req, res) => {
  res.render('admin/adherents', {
    members: getMembers(),
    success: req.query.success || null,
    error:   req.query.error   || null
  });
});

router.post('/adherents/create', auth, async (req, res) => {
  const { name, email, password } = req.body;
  const members = getMembers();

  if (members.find(m => m.email.toLowerCase() === email.toLowerCase())) {
    return res.redirect('/admin/adherents?error=email_exists');
  }

  const hashed = await bcrypt.hash(password, 10);
  members.push({
    id:        newId(),
    name:      name.trim(),
    email:     email.trim().toLowerCase(),
    password:  hashed,
    active:    true,
    createdAt: new Date().toISOString()
  });
  saveMembers(members);
  res.redirect('/admin/adherents?success=created');
});

router.post('/adherents/toggle/:id', auth, (req, res) => {
  const members = getMembers();
  const m = members.find(m => m.id === req.params.id);
  if (m) { m.active = !m.active; saveMembers(members); }
  res.redirect('/admin/adherents?success=toggled');
});

router.post('/adherents/reset-pass/:id', auth, async (req, res) => {
  const { newPassword } = req.body;
  const members = getMembers();
  const m = members.find(m => m.id === req.params.id);
  if (m && newPassword) { m.password = await bcrypt.hash(newPassword, 10); saveMembers(members); }
  res.redirect('/admin/adherents?success=password');
});

router.post('/adherents/delete/:id', auth, (req, res) => {
  const members = getMembers().filter(m => m.id !== req.params.id);
  saveMembers(members);
  res.redirect('/admin/adherents?success=deleted');
});

// ════════════════════════════════════════════════
// CONTENU (vidéos & programmes)
// ════════════════════════════════════════════════
router.get('/contenu', auth, (req, res) => {
  const content = getContent();
  res.render('admin/contenu', {
    videos:    content.filter(c => c.type === 'video'),
    programs:  content.filter(c => c.type === 'programme'),
    success:   req.query.success || null,
    error:     req.query.error   || null
  });
});

// Ajouter une vidéo (URL YouTube OU fichier)
router.post('/contenu/add-video', auth, (req, res, next) => {
  // Si URL YouTube → pas d'upload
  if (req.body && req.body.youtubeUrl) return next('route');
  uploadVideo.single('videoFile')(req, res, next);
}, (req, res) => {
  const content  = getContent();
  const ytId     = getYouTubeId(req.body.youtubeUrl);
  const fileUrl  = req.file ? '/uploads/videos/' + req.file.filename : null;

  if (!ytId && !fileUrl) return res.redirect('/admin/contenu?error=no_source');

  content.push({
    id:          newId(),
    type:        'video',
    title:       (req.body.title || 'Vidéo sans titre').trim(),
    description: (req.body.description || '').trim(),
    category:    (req.body.category || 'Général').trim(),
    youtubeId:   ytId || null,
    file:        fileUrl,
    createdAt:   new Date().toISOString()
  });
  saveContent(content);
  res.redirect('/admin/contenu?success=video');
});

// Route alternative si seulement URL
router.post('/contenu/add-video', auth, (req, res) => {
  const content = getContent();
  const ytId    = getYouTubeId(req.body.youtubeUrl);
  if (!ytId) return res.redirect('/admin/contenu?error=invalid_url');

  content.push({
    id:          newId(),
    type:        'video',
    title:       (req.body.title || 'Vidéo sans titre').trim(),
    description: (req.body.description || '').trim(),
    category:    (req.body.category || 'Général').trim(),
    youtubeId:   ytId,
    file:        null,
    createdAt:   new Date().toISOString()
  });
  saveContent(content);
  res.redirect('/admin/contenu?success=video');
});

// Ajouter un programme
router.post('/contenu/add-programme', auth, uploadProg.single('programFile'), (req, res) => {
  const content = getContent();
  const fileUrl = req.file ? '/uploads/programmes/' + req.file.filename : null;
  if (!fileUrl) return res.redirect('/admin/contenu?error=no_file');

  content.push({
    id:          newId(),
    type:        'programme',
    title:       (req.body.title || 'Programme sans titre').trim(),
    description: (req.body.description || '').trim(),
    category:    (req.body.category || 'Général').trim(),
    file:        fileUrl,
    fileExt:     path.extname(req.file.originalname).toLowerCase(),
    createdAt:   new Date().toISOString()
  });
  saveContent(content);
  res.redirect('/admin/contenu?success=programme');
});

// Supprimer un contenu
router.post('/contenu/delete/:id', auth, (req, res) => {
  const content = getContent();
  const item    = content.find(c => c.id === req.params.id);
  if (item && item.file) {
    const fp = path.join(__dirname, '../public', item.file);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  }
  saveContent(content.filter(c => c.id !== req.params.id));
  res.redirect('/admin/contenu?success=deleted');
});

module.exports = router;
