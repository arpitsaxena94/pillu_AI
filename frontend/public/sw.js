const VERSION = 'pillu-shell-v2';
const SHELL = [ '/', '/index.html', '/manifest.webmanifest', '/pillu-icon.svg', '/pillu-192.png', '/pillu-512.png', '/pillu-avatar.png' ];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(SHELL);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('pillu-shell-') && k !== VERSION).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(VERSION);
        cache.put('/index.html', fresh.clone());
        return fresh;
      } catch {
        return (await caches.match('/index.html')) || new Response('Pillu AI is offline. Please reconnect to the internet.', {status: 503, headers: {'Content-Type':'text/plain; charset=utf-8'}});
      }
    })());
    return;
  }
  if (/\.(?:js|css|png|svg|webmanifest|woff2?)$/i.test(url.pathname)) {
    event.respondWith((async () => {
      const cached = await caches.match(req);
      const network = fetch(req).then(res => {
        if (res.ok) caches.open(VERSION).then(c => c.put(req, res.clone()));
        return res;
      }).catch(() => cached);
      return cached || await network;
    })());
  }
});
self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { body: event.data ? event.data.text() : 'You have a new reminder.' }; }
  const title = payload.title || 'Pillu AI 🐾';
  const body = payload.body || payload.message || 'You have a new update.';
  const options = { body, icon:'/pillu-192.png', badge:'/pillu-192.png', tag:payload.tag||'pillu-push', renotify:true,
    data:{url:payload.url||'/',voiceMessage:payload.voiceMessage||body} };
  event.waitUntil((async()=>{
    await self.registration.showNotification(title, options);
    const clients = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of clients) client.postMessage({type:'PILLU_PUSH',title,body,voiceMessage:options.data.voiceMessage});
  })());
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target=(event.notification.data&&event.notification.data.url)||'/';
  event.waitUntil((async()=>{
    const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of list){if('focus'in client){await client.focus();client.postMessage({type:'PILLU_NOTIFICATION_OPENED',voiceMessage:event.notification.data?.voiceMessage||event.notification.body});return;}}
    await self.clients.openWindow(target);
  })());
});
