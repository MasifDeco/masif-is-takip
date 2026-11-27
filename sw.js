// MASİF İş Takip – çevrimdışı açılış için uygulama dosyalarını önbelleğe alır.
// Veriler (Supabase) önbelleğe alınmaz; her zaman canlı sunucudan gelir.
const SURUM = 'masif-v1.0.0';
const DOSYALAR = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/hesap.js', 'js/config.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const CDN = ['cdn.jsdelivr.net', 'cdn.sheetjs.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SURUM).then(c => c.addAll(DOSYALAR)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== SURUM).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) {
    // Önce ağ: güncellemeler hemen gelsin; ağ yoksa önbellek
    e.respondWith(fetch(e.request).then(r => { const k = r.clone(); caches.open(SURUM).then(c => c.put(e.request, k)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
  } else if (CDN.includes(u.hostname)) {
    // Kütüphaneler sürüm numaralı: önce önbellek
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { const k = res.clone(); caches.open(SURUM).then(c => c.put(e.request, k)); return res; })));
  }
});
