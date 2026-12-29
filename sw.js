const PREFIX = 'on-line-range-', CACHE = PREFIX + 'v4';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// On an update, clear this app's old copy and refresh the open app so the new version shows by itself.
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => k.startsWith(PREFIX) && k !== CACHE);
  await Promise.all(old.map(k => caches.delete(k)));
  await self.clients.claim();
  if (old.length) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()));
// The page: newest copy when online, saved copy when offline or after 3 seconds of slow signal.
async function page(e) {
  const cache = await caches.open(CACHE);
  const fresh = fetch(e.request.url, { cache: 'no-cache' }).then(async r => {
    if (!r.ok) throw new Error(r.status);
    await cache.put('./', r.clone());
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));
  const saved = () => cache.match('./');
  try { return await Promise.race([fresh, new Promise((_, no) => setTimeout(no, 3000))]); }
  catch (x) { return (await saved()) || fresh; }
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(e.request.mode === 'navigate' ? page(e)
    : caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
