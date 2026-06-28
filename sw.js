/* ==========================================================================
   sw.js — Offline-first service worker
   Precaches the app shell on install; serves cache-first with network fallback.
   NOTE: service workers require http(s)/localhost. If the app is opened via
   file:// (double-clicking index.html), registration is skipped by the
   browser and the app still works — it simply relies on the browser's normal
   disk cache instead of this worker. For guaranteed offline use, serve the
   folder with a simple local web server.
   ========================================================================== */

var CACHE_NAME = 'angkringan-hore-v13';

var APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './logo.png',
  './assets/login-bg.jpg',
  './css/style.css',
  './css/dashboard.css',
  './css/omset.css',
  './css/parking.css',
  './css/tips.css',
  './css/rekap.css',
  './css/akun.css',
  './js/app.js',
  './js/auth.js',
  './js/db.js',
  './js/dashboard.js',
  './js/omset.js',
  './js/parking.js',
  './js/tips.js',
  './js/rekap.js',
  './js/akun.js',
  './js/cashiers.js',
  './js/chart.js',
  './js/pdf.js',
  './js/utils.js'
];

var CDN_ASSETS = [
  'https://cdn.jsdelivr.net/npm/chart.js@4.5.0/dist/chart.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      // App shell must succeed; CDN assets are best-effort (may be offline on first install).
      return cache.addAll(APP_SHELL).then(function () {
        return Promise.all(
          CDN_ASSETS.map(function (url) {
            return cache.add(url).catch(function () { /* ignore, will cache on first successful fetch */ });
          })
        );
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) { return key !== CACHE_NAME; })
            .map(function (key) { return caches.delete(key); })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then(function (cached) {
      if (cached) return cached;

      return fetch(event.request).then(function (response) {
        // Cache successful same-origin or CDN GET responses for future offline use.
        if (response && response.status === 200) {
          var clone = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(event.request, clone);
          });
        }
        return response;
      }).catch(function () {
        // Offline and not cached — nothing more we can do for this resource.
        return cached;
      });
    })
  );
});
