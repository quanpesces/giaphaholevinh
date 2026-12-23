/* HỌ LÊ VINH - cache website để có thể mở lại khi offline.
   Không chứa khóa bí mật và không gửi/xóa dữ liệu Firebase. */
const CACHE_VERSION = 'ho-le-vinh-cache-v1';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    for (const url of APP_SHELL) {
      try {
        const response = await fetch(url, { cache: 'reload' });
        if (response.ok) await cache.put(url, response);
      } catch (_) {
        // Nếu một mục chưa tồn tại, vẫn cài worker để tiếp tục cache runtime.
      }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('ho-le-vinh-cache-') && key !== CACHE_VERSION)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Không can thiệp vào các yêu cầu ghi dữ liệu hoặc API Firebase.
  // GET Firebase/CDN được thử mạng trước; nếu đã từng tải thành công thì dùng bản cache khi offline.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_VERSION);
    try {
      const response = await fetch(request);
      if (response && (response.ok || response.type === 'opaque')) {
        try { await cache.put(request, response.clone()); } catch (_) {}
      }
      return response;
    } catch (error) {
      const cached = await cache.match(request, { ignoreSearch: false });
      if (cached) return cached;

      if (request.mode === 'navigate') {
        const localIndex = await cache.match('./index.html') || await cache.match('./');
        if (localIndex) return localIndex;
      }
      return new Response('Bạn đang offline và nội dung này chưa được lưu trên thiết bị. Hãy kết nối mạng rồi mở lại website một lần.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
