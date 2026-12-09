/* Faria's birthday app — Service Worker (faria-v32)
   • পেজ (index.html): আগে সার্ভার থেকে, না পারলে ক্যাশ থেকে → আপডেট আসে + অফলাইনেও চলে
   • আইকন/ফন্ট/অন্য ফাইল: ক্যাশ থেকে সাথে সাথে, আড়ালে নতুন কপি এনে রাখে */
const V = 'faria-v32';
const PAGE = new URL('index.html', self.registration.scope).href;
const CORE = ['index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    /* ফাইল ধরে ধরে: একটা না পেলেও বাকিগুলো ক্যাশ হয় (আগের addAll ছিল সব-নয়-তো-কিছুই-না) */
    await Promise.allSettled(CORE.map(u => c.add(new Request(u, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    /* শুধু নিজের (faria-) পুরোনো ক্যাশ মোছে — একই github.io-র অন্য প্রজেক্টের ক্যাশে হাত দেয় না */
    for (const k of await caches.keys()) if (k.startsWith('faria-') && k !== V) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function page(r) {
  const c = await caches.open(V);
  let x;
  try { x = await fetch(r, { cache: 'no-cache' }); }          /* সার্ভারকে জিজ্ঞেস করে — ব্রাউজারের পুরোনো কপি নয় */
  catch (_) { try { x = await fetch(r); } catch (__) {} }
  if (x && x.ok) { c.put(PAGE, x.clone()); return x; }        /* শুধু ঠিক রেসপন্সই ক্যাশে বসে (404/500 নয়) */
  if (x && x.type === 'opaqueredirect') return x;
  return (await c.match(PAGE)) || x || Response.error();      /* অফলাইন বা সার্ভার এরর → ক্যাশের কপি */
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (r.cache === 'no-store' || u.searchParams.has('__chk')) return;   /* আপডেট-চেক: সরাসরি নেট */
  if (r.mode === 'navigate') { e.respondWith(page(r)); return; }
  if (u.origin === location.origin || /(^|\.)(fonts\.googleapis|fonts\.gstatic)\.com$/.test(u.hostname)) {
    e.respondWith((async () => {
      const c = await caches.open(V), hit = await c.match(r);
      const net = fetch(r)
        .then(x => { if (x && (x.status === 200 || x.type === 'opaque')) c.put(r, x.clone()); return x; })
        .catch(() => hit || Response.error());
      if (hit) e.waitUntil(net);
      return hit || net;
    })());
  }
});
