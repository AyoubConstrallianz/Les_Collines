/* XSPORT — réception des notifications (chargé par le service worker généré, voir vite.config.ts → workbox.importScripts) */
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  var options = {
    body: d.body || '',
    icon: '/xsport/icons/icon-192.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    lang: d.lang || 'fr',
    dir: d.dir || 'auto',
    data: { url: d.url || '/xsport/' }
  };
  e.waitUntil(self.registration.showNotification(d.title || 'XSPORT', options));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var chemin = (e.notification.data && e.notification.data.url) || '/xsport/';
  // Uniquement une page de XSPORT
  if (chemin.indexOf('/xsport') !== 0) chemin = '/xsport/';
  var url = new URL(chemin, self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (fenetres) {
    for (var i = 0; i < fenetres.length; i++) {
      var f = fenetres[i];
      if (f.url.indexOf(self.location.origin + '/xsport') === 0 && 'focus' in f) {
        return f.focus().then(function (g) { return g && 'navigate' in g ? g.navigate(url) : g; });
      }
    }
    return self.clients.openWindow(url);
  }));
});
