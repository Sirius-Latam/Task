// Minimal offline cache for the prototype (network-first).
const C = 'taskone-proto-v2';
const ASSETS = ['./', './index.html', './css/tokens.css', './css/components.css', './css/app.css', './js/app.js', './js/store.js', './js/ui.js', './js/i18n.js', './js/locales/en.js', './js/locales/es.js', './js/gateway.js', './js/billing.js', './js/account.js', './js/adminpanel.js', './icon.svg', './manifest.webmanifest'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => { if (e.request.method !== 'GET') return; e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(C).then((c) => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request))); });
