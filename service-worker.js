const CACHE_NAME = 'ho-le-vinh-v7';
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

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(ASSETS_TO_CACHE).catch(() => {});
    // Lưu trước các SDK Firebase khi đang có mạng để hỗ trợ mở app offline.
    await Promise.all(FIREBASE_SDKS.map(async (url) => {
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
  const isFirebaseSdk = FIREBASE_SDKS.includes(url.href);
  if (isFirebaseSdk) {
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
        new Response('', { status: 503, statusText: 'Firebase SDK unavailable offline' });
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

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Họ Lê Vinh - Nhắc ngày giỗ',
    body: 'Có thông báo mới từ dòng họ.',
    url: './',
    tag: 'ho-le-vinh-notify'
  };
  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = Object.assign(payload, parsed);
    } catch (e) {
      payload.body = event.data.text() || payload.body;
    }
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: './icon-ho-le-vinh.svg',
      badge: './icon-ho-le-vinh.svg',
      tag: payload.tag || 'ho-le-vinh-notify',
      renotify: true,
      data: { url: payload.url || './' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl).catch(() => {});
          }
          return;
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
