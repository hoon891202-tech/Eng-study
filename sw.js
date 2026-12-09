// 오프라인 지원: 앱 코드(html·js·css·json)는 '네트워크 먼저'(온라인이면 항상 최신, 끊기면 저장본),
// 그림·소리는 저장본 먼저 + 백그라운드 갱신. 예전 코드와 새 코드가 섞여 버튼이 안 눌리던 문제(v0.19) 방지
// (업데이트 때 지우는 건 앱 자기 캐시뿐 — 제니 목소리 모델(transformers-cache)·만든 목소리(jenny-local-voice-v1)는 유지)
const CACHE = 'jenny-english-v20';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/data.js', 'js/icons.js', 'js/sync.js', 'js/app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('jenny-english-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // 기기 안에서 만든 제니 목소리 (앱이 Cache Storage에 저장)
  if (url.origin === location.origin && url.pathname.includes('/lv/')) {
    e.respondWith(caches.open('jenny-local-voice-v1').then(c => c.match(e.request)).then(r => r || new Response('', { status: 404 })));
    return;
  }
  const cacheable = url.origin === location.origin || url.host.endsWith('fonts.googleapis.com') || url.host.endsWith('fonts.gstatic.com');
  if (!cacheable) return;
  const code = url.origin === location.origin && (e.request.mode === 'navigate' || /\.(js|css|html|json|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/'));
  if (code) {
    e.respondWith(caches.open(CACHE).then(async (c) => {
      try {
        const r = await fetch(e.request, { cache: 'no-cache' });
        if (r && r.ok) c.put(e.request, r.clone());
        return r;
      } catch (err) { return (await c.match(e.request)) || (await c.match(e.request, { ignoreSearch: true })) || Response.error(); }
    }));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(e.request);
    const net = fetch(e.request).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
