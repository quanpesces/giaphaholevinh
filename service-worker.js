/* Họ Lê Vinh: offline cache + Firebase Cloud Messaging background notifications.
   Deploy on HTTPS. Keep this file at the website root. */
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: 'AIzaSyArvFPuetuy-yqA0pvpL3_YcEsj_J67KTQ',
  authDomain: 'giaphaholevinh.firebaseapp.com',
  projectId: 'giaphaholevinh',
  storageBucket: 'giaphaholevinh.firebasestorage.app',
  messagingSenderId: '670633628182',
  appId: '1:670633628182:web:1505851bd7ac3b89949b37',
  measurementId: 'G-7KV4EX3W3E'
};

try {
  firebase.initializeApp(firebaseConfig);
  const messaging = firebase.messaging();
  messaging.onBackgroundMessage((payload) => {
    const title = (payload.notification && payload.notification.title) || 'Họ Lê Vinh';
    const options = {
      body: (payload.notification && payload.notification.body) || 'Bạn có thông báo mới.',
      icon: './icon-192.png',
      data: payload.data || { url: './' },
      tag: (payload.data && payload.data.notificationId) || undefined
    };
    self.registration.showNotification(title, options);
  });
} catch (e) {
  // FCM cần được cấu hình VAPID và đúng môi trường web; cache offline vẫn tiếp tục hoạt động.
}

const CACHE_NAME = 'ho-le-vinh-offline-fcm-v2';
const CORE = ['./', './index.html', './manifest.webmanifest'];
const CDN_HOSTS = ['cdn.tailwindcss.com','cdn.jsdelivr.net','www.gstatic.com','fonts.googleapis.com','fonts.gstatic.com'];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(CORE.map(async url => { try { await cache.add(url); } catch (_) {} }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('ho-le-vinh-offline-') && k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try { const res = await fetch(req); if (res && res.ok) cache.put(req, res.clone()); return res; }
      catch (_) { return (await cache.match(req)) || (await cache.match('./index.html')) || new Response('Hãy mở webapp khi có mạng một lần để lưu vào máy.', {status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}}); }
    })());
    return;
  }
  if (url.origin === self.location.origin || CDN_HOSTS.includes(url.hostname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME); const cached = await cache.match(req);
      if (cached) { fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) cache.put(req, r.clone()); }).catch(()=>{}); return cached; }
      try { const r = await fetch(req); if (r && (r.ok || r.type === 'opaque')) cache.put(req, r.clone()); return r; }
      catch (_) { return new Response('', {status:503,statusText:'Offline'}); }
    })());
  }
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil((async () => {
    const all = await clients.matchAll({type:'window', includeUncontrolled:true});
    for (const client of all) { if ('focus' in client) { await client.focus(); if ('navigate' in client) await client.navigate(target); return; } }
    if (clients.openWindow) await clients.openWindow(target);
  })());
});
