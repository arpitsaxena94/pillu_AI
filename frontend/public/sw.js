self.addEventListener('install', event => { self.skipWaiting(); });
self.addEventListener('activate', event => { event.waitUntil(self.clients.claim()); });
self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { body: event.data ? event.data.text() : 'You have a new reminder.' }; }
  const title = payload.title || 'Pillu AI 🐾';
  const body = payload.body || payload.message || 'You have a new update.';
  const options = { body, icon:'/pillu-icon.svg', badge:'/pillu-icon.svg', tag:payload.tag||'pillu-push', renotify:true,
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
