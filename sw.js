// Keeps a copy on the device so everything except weather works with no internet
var FILES = ['./', 'index.html', 'style.css', 'app.js', 'lite.js', 'english.js', 'jokes.js', 'web-native.js', 'offline.js', 'manifest.json', 'icon.png', 'icon-192.png'];
self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(caches.open('saathi').then(function (c) { return c.addAll(FILES); })); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) {
    if (r.ok) { var k = r.clone(); caches.open('saathi').then(function (c) { c.put(e.request, k); }); }
    return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
});
