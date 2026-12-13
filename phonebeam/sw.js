// PhoneBeam service worker: offline app shell + receiving files from the phone's share sheet.
const SHELL = 'phonebeam-v1';
const ASSETS = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js', 'https://unpkg.com/qrcode-generator@1.4.4/qrcode.js', 'https://unpkg.com/jsqr@1.4.0/dist/jsQR.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => Promise.all(ASSETS.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('phonebeam-v') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Android share sheet → POST ./share: stash the files locally, then open the app
  if (e.request.method === 'POST' && url.pathname.endsWith('/share')) {
    e.respondWith((async () => {
      const form = await e.request.formData();
      const c = await caches.open('phonebeam-share');
      let i = 0;
      for (const f of form.getAll('files')) {
        if (!(f instanceof File)) continue;
        await c.put(new Request(`./__share/${Date.now()}-${i++}`), new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name) } }));
      }
      const text = [form.get('title'), form.get('text'), form.get('url')].filter(Boolean).join('\n');
      if (text) await c.put(new Request('./__share/text'), new Response(text));
      return Response.redirect('./?shared=1', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET') return;
  // the page: network first (always fresh), cache when offline
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(SHELL).then(c => c.put('./', copy)); return r; })
      .catch(() => caches.match('./')));
    return;
  }
  // pinned CDN libraries and icons: cache first
  if (ASSETS.some(a => url.href === new URL(a, self.registration.scope).href)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
  }
});
