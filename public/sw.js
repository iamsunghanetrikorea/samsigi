// 삼식이家 — 오프라인 지원 서비스 워커
const CACHE = 'samsigi-v2';
const CORE = ['./', './index.html', './manifest.webmanifest', './favicon-32.png', './icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE);
    // 빌드된 JS/CSS(해시 파일명)도 설치 시점에 미리 저장
    try {
      const html = await (await fetch('./index.html', { cache: 'no-store' })).text();
      const assets = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1]);
      if (assets.length) await cache.addAll(assets);
    } catch (e) { /* 오프라인 설치 시 무시 */ }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    // 사진 인식 모델(transformers-cache)은 앱을 고쳐도 다시 받지 않도록 남겨 둠
    await Promise.all(keys.filter((k) => k !== CACHE && k !== 'transformers-cache').map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 지도·식당 검색 등 외부 요청은 그대로 통과

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        const cache = await caches.open(CACHE);
        cache.put('./index.html', res.clone());
        return res;
      } catch (e) {
        return (await caches.match('./index.html')) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    const res = await fetch(req);
    if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
    return res;
  })());
});
