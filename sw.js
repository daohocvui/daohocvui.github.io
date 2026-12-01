// Service worker: lưu sẵn app trên iPad để chơi được cả khi không có mạng.
// Mỗi lần đóng gói (build-web.ps1), VERSION được thay bằng mã mới để iPad tự cập nhật.
const VERSION = '20261201-2250-34427884f2';
const CACHE = 'dao-hoc-vui-' + VERSION;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('dao-hoc-vui-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Mở trang: lấy bản mới từ mạng nếu được (chờ tối đa 3 giây), không có mạng thì dùng bản đã lưu.
// File khác: dùng bản đã lưu ngay, đồng thời cập nhật ngầm.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const net = await Promise.race([
          fetch(req),
          new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 3000))
        ]);
        if (net && net.ok && new URL(req.url).pathname.endsWith('/')) cache.put('./', net.clone());
        return net;
      } catch {
        return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./')) || (await cache.match('index.html'));
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    const update = fetch(req).then(res => { if (res.ok && FILES.some(f => req.url.endsWith(f.replace('./', '')))) cache.put(req, res.clone()); return res; }).catch(() => null);
    return hit || (await update) || new Response('', { status: 504 });
  })());
});
