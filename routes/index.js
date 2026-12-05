const express = require('express');
const router  = express.Router();
const { getSite, lireLogo, getPlanning, getGalerie } = require('../lib/site-config');

router.get('/', async (req, res, next) => {
  try {
    const [site, planning] = await Promise.all([getSite(), getPlanning()]);
    res.render('index', { site, planning, galerie: getGalerie() });
  } catch (e) { next(e); }
});

// Logo envoyé depuis /admin (rangé dans Supabase)
router.get('/site-logo', async (req, res) => {
  try {
    const logo = await lireLogo();
    if (!logo) return res.redirect('/images/logo.png');
    res.set({ 'Content-Type': logo.type, 'Cache-Control': 'public, max-age=86400' }).send(logo.buffer);
  } catch (_) { res.redirect('/images/logo.png'); }
});

// ── Sitemap XML ──
router.get('/sitemap.xml', (req, res) => {
  const domain = 'https://lescollinesfitness.com';
  const today = new Date().toISOString().split('T')[0];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${domain}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${domain}/#sports</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${domain}/#pourquoi</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>
  <url>
    <loc>${domain}/#contact</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${domain}/#faq</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${domain}/membre/login</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.4</priority>
  </url>
</urlset>`;
  res.set('Content-Type', 'application/xml');
  res.send(xml);
});

module.exports = router;
