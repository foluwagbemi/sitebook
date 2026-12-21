// Network first, saved copy when there is no signal.
const C = 'sitebook-1';
const FILES = ['/', 'styles.css', ...['core','data','auth','projects','reports','materials-docs','client-settings','boot'].map(n => `js/${n}.js`)];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request)));
});
