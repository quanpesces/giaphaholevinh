// Họ Lê Vinh: offline cache + nhận Web Push FCM khi webapp ở nền.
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
    const data = payload.data || {};
    // Chỉ hiện thông báo quan trọng; ngày giỗ không được dùng để tạo huy hiệu.
    if (data.type === 'death') return;
    const title = (payload.notification && payload.notification.title) || data.title || 'Thông báo quan trọng - Họ Lê Vinh';
    const body = (payload.notification && payload.notification.body) || data.body || data.message || 'Có thông báo quan trọng mới từ dòng họ.';
    self.registration.showNotification(title, {
      body,
      icon: './icon-ho-le-vinh.svg',
      badge: './icon-ho-le-vinh.svg',
      tag: data.notificationId || data.announcementId || 'ho-le-vinh-important',
      renotify: true,
      data: { url: data.url || './', type: data.type || 'affair', announcementId: data.announcementId || '' }
    });
  });
} catch (e) { /* App vẫn mở được kể cả khi Firebase Messaging không sẵn sàng. */ }

const CACHE_NAME = 'ho-le-vinh-v10';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-ho-le-vinh.svg'
];

// Firebase SDK cần có sẵn để app vẫn khởi tạo được khi mất mạng.
const FIREBASE_SDKS = [
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js'
];
// Tailwind chạy từ CDN để tạo phần lớn giao diện; phải lưu cả file này,
// nếu không khi mất mạng các lớp kích thước/bố cục biến mất (ví dụ kính lúp phóng to).
const UI_CDN_ASSETS = [
  'https://cdn.tailwindcss.com'
];
const REMOTE_ASSETS = FIREBASE_SDKS.concat(UI_CDN_ASSETS);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(ASSETS_TO_CACHE).catch(() => {});
    // Lưu trước các SDK Firebase khi đang có mạng để hỗ trợ mở app offline.
    await Promise.all(REMOTE_ASSETS.map(async (url) => {
      try {
        const response = await fetch(url, { mode: 'cors', cache: 'reload' });
        if (response && response.ok) await cache.put(url, response);
      } catch (_) {}
    }));
  })());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const isRemoteAsset = REMOTE_ASSETS.includes(url.href);
  if (isRemoteAsset) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(event.request);
        if (response && response.ok) {
          cache.put(event.request, response.clone()).catch(() => {});
          return response;
        }
      } catch (_) {}
      return (await cache.match(event.request)) ||
        new Response('', { status: 503, statusText: 'Required app script unavailable offline' });
    })());
    return;
  }
  if (url.origin !== self.location.origin) return;
  const isAppDocument = event.request.mode === 'navigate' ||
    url.pathname.endsWith('/index.html') || url.pathname.endsWith('/');
  if (isAppDocument) {
    // Ưu tiên bản mới từ mạng; nếu ngoại tuyến mới dùng bản đã cache.
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) =>
      cached ||
      fetch(event.request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached)
    )
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil((async () => {
    const all = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of all) {
      if ('focus' in client) { await client.focus(); if ('navigate' in client) await client.navigate(target); return; }
    }
    if (clients.openWindow) await clients.openWindow(target);
  })());
});
