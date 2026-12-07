/* Offline-Speicher: Beim ersten Aufruf werden alle Dateien gespeichert, damit die Übungen
 * auch bei schwachem Schul-WLAN funktionieren. Strategie: zuerst das Netz (mit Zeitlimit),
 * sonst die gespeicherte Fassung – Textänderungen kommen so sofort an.
 * Nach größeren Änderungen VERSION erhöhen ('v2', 'v3' …). */
'use strict';
var VERSION = 'v10';
// eigener Name: Die Parkinson-App liegt auf derselben Domain und hat eigene Speicher.
var CACHE = 'kb1-sterben-' + VERSION;
var ZEITLIMIT_MS = 4000;
var DATEIEN = ['./', 'index.html', 'inhalte.js', 'einstellungen.js', 'anmeldung.js', 'app.js', 'wortgitter.js', 'style.css',
  'tb2ab1x.html', 'tb2ab1y.html', 'tb2ab1z.html', 'fabel.jpg'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(DATEIEN.map(function (d) { return new Request(d, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (namen) {
    return Promise.all(namen.filter(function (n) { return n.indexOf('kb1-sterben-') === 0 && n !== CACHE; })
      .map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(new Promise(function (fertig) {
    var erledigt = false;
    function ausCache() {
      return caches.open(CACHE).then(function (c) { return c.match(req, { ignoreSearch: true }); });
    }
    var timer = setTimeout(function () {
      ausCache().then(function (r) { if (r && !erledigt) { erledigt = true; fertig(r); } });
    }, ZEITLIMIT_MS);
    fetch(req, { cache: 'no-cache' }).then(function (antwort) {
      if (antwort && antwort.ok && antwort.type === 'basic') {
        var kopie = antwort.clone();
        caches.open(CACHE).then(function (c) { return c.put(req, kopie); });
      }
      clearTimeout(timer);
      if (!erledigt) { erledigt = true; fertig(antwort); }
    }).catch(function () {
      clearTimeout(timer);
      ausCache().then(function (r) {
        if (!erledigt) { erledigt = true; fertig(r || new Response('Offline', { status: 503 })); }
      });
    });
  }));
});
