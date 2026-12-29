/* 데이터·ML·AI 합격 아카이브 Service Worker
 * 페이지(index.html)는 network-first — 매일 07:00 업데이트를 즉시 반영하고, 오프라인일 때만 캐시 응답.
 * 아이콘·manifest 정적 자산은 stale-while-revalidate.
 */
const CACHE = 'career-archive-v1';
const SCOPE_PATH = '/career-archive/';
const PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE && k.indexOf('career-archive-') === 0)
            .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf(SCOPE_PATH) !== 0) return;

  const isPage = req.mode === 'navigate' ||
    url.pathname === SCOPE_PATH ||
    url.pathname === SCOPE_PATH + 'index.html';

  if (isPage) {
    // network-first
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE)
              .then((cache) => cache.put(SCOPE_PATH, copy))
              .catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match(req)
            .then((hit) => hit || caches.match(SCOPE_PATH))
            .then((hit) => hit || caches.match('./index.html'))
            .then((hit) => hit || new Response(
              '오프라인 상태이며 저장된 페이지가 없습니다.',
              { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
            ))
        )
    );
    return;
  }

  // 정적 자산: stale-while-revalidate
  event.respondWith(
    caches.match(req).then((cached) => {
      const refresh = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE)
              .then((cache) => cache.put(req, copy))
              .catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || refresh;
    })
  );
});
