const CACHE_NAME = 'lions-handbook-v22';
const ASSETS = [
  '/lions-handbook/',
  '/lions-handbook/index.html',
  '/lions-handbook/manifest.json',
  '/lions-handbook/photo/lions_emblem.svg',
  '/lions-handbook/photo/lions_emblem_gold.webp',
  '/lions-handbook/fonts/Paperlogy-4Regular.woff2',
  '/lions-handbook/fonts/Paperlogy-5Medium.woff2',
  '/lions-handbook/fonts/Paperlogy-7Bold.woff2',
  '/lions-handbook/fonts/Paperlogy-8ExtraBold.woff2',
  '/lions-handbook/fonts/material-symbols-lions.woff2',
  '/lions-handbook/data/handbook.bin'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  // 영상·노래는 부분 요청(Range)으로 재생되므로 캐시를 거치지 않는다
  if (/\.(mp4|mp3)$/.test(event.request.url)) return;
  // Firebase 등 다른 사이트 요청은 건드리지 않는다
  if (new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        if (!response || response.status !== 200 || response.type !== 'basic') return response;
        const clone = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        return response;
      }).catch(() => caches.match('/lions-handbook/index.html'));
    })
  );
});
